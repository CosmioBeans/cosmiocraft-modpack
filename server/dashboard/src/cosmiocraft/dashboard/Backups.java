package cosmiocraft.dashboard;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPOutputStream;

/**
 * World backups: a .tar.gz of the world, the server's settings and player lists, and EasyAuth's accounts, made while
 * the game keeps running (saving is paused and the world written out first, the way the game's own backup advice
 * goes). They are named world-YYYY-MM-DD-HHMM.tar.gz, with a .sha256 beside each and a label naming the world
 * (NAME.label.json, see {@link WorldLabels}); the world's level.dat and id file come first in the archive. The
 * updater's own backups (one folder per update, with the world in world.tar.gz or world.zip) are listed too; only the
 * updater makes those.
 *
 * <p>A backup of either kind can be marked to keep (cosmiocraft/dashboard/keep.json): the dashboard's pruning by count
 * and the updater's leave it, and count only the others. Other tools that delete backups don't read the marks.
 */
public final class Backups {
    private static final Pattern WORLD = Pattern.compile("world-(\\d{4}-\\d{2}-\\d{2}-\\d{4})\\.tar\\.gz");
    /** A world backup while it is written. */
    private static final Pattern WORLD_PART = Pattern.compile("world-\\d{4}-\\d{2}-\\d{2}-\\d{4}\\.tar\\.gz\\.part");
    /** Room left free beyond a backup's own size, for the game, which keeps running and writing. */
    private static final long SPARE = 256L << 20;
    /** A .part file untouched this long is from a backup that was killed: one at work writes to it all the time. */
    private static final long STALE_PART_MILLIS = 60 * 60 * 1000L;
    private static final long SAVE_ON_WAIT_MS = 1000;
    private static final Pattern UPDATE = Pattern.compile("cosmiocraft-(\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2})");
    private static final DateTimeFormatter WORLD_STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmm");
    private static final DateTimeFormatter UPDATE_STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");
    /** What a world backup holds, besides the world itself, when it's there. */
    private static final List<String> EXTRAS = WorldArchive.SETTINGS;

    /**
     * A backup. path: the archive (world) or the update's folder (update). world: the archive holding the world, or
     * null for an update backup made without a copy of it.
     */
    public record Backup(String name, String kind, long time, long bytes, Path path, Path world) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", name);
            m.put("kind", kind);
            m.put("time", time);
            m.put("bytes", bytes);
            return m;
        }

        /** The key the label cache knows this backup's world archive by. */
        String key() {
            return kind + "/" + name;
        }
    }

    private final Config config;
    private final ZoneId zone;
    /** The world's folder name, by server.properties' level-name as it is now. */
    private final Supplier<String> worldName;
    /** Gives worlds their id; null in tests that don't label. */
    private final WorldLabels labels;
    private final Path keepFile;
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile Problem lastError;
    /**
     * The size of each update backup's folder with when it was added up, by the folder's name. Adding one up reads
     * every file's size in it, and the list is read at every refresh of a page and for every look at the newest world
     * backup: a size is good for {@link #sizeFreshMs}.
     */
    private final Map<String, long[]> updateSizes = new ConcurrentHashMap<>();
    long sizeFreshMs = 60_000;

    public Backups(Config config, ZoneId zone, Supplier<String> worldName) {
        this(config, zone, worldName, null);
    }

    public Backups(Config config, ZoneId zone, Supplier<String> worldName, WorldLabels labels) {
        this.config = config;
        this.zone = zone;
        this.worldName = worldName;
        this.labels = labels;
        this.keepFile = keepFile(config.data);
    }

    private static Path keepFile(Path data) {
        return data.resolve("keep.json");
    }

    public boolean busy() {
        return busy.get();
    }

    // ---- keep marks ---------------------------------------------------------------------------------------------

    /** The names of the backups marked to keep. */
    public synchronized Set<String> kept() {
        return kept(keepFile);
    }

    /** The names marked to keep in a server's dashboard folder (cosmiocraft/dashboard), for the updater. */
    static Set<String> keptIn(Path data) {
        return kept(keepFile(data));
    }

    private static Set<String> kept(Path keepFile) {
        Set<String> out = new TreeSet<>();
        try {
            for (Object o : Json.array(Json.parse(Files.readString(keepFile, StandardCharsets.UTF_8)))) {
                if (o instanceof String s) out.add(s);
            }
        } catch (IOException | RuntimeException ignored) {
            // none marked
        }
        return out;
    }

    /**
     * Marks a backup to keep, or takes the mark off. Marks of backups that are gone are dropped; those in a folder that
     * isn't there now (a backup disk not mounted) stay.
     */
    public synchronized void keep(String name, boolean keep) throws IOException {
        Set<String> marks = kept();
        if (keep) marks.add(name);
        else marks.remove(name);
        Set<String> present = new TreeSet<>();
        for (Backup b : list()) present.add(b.name());
        marks.removeIf(m -> !present.contains(m)
            && Files.isDirectory(m.startsWith("world-") ? config.worldBackups : config.updateBackups));
        Files.createDirectories(keepFile.getParent());
        Path part = keepFile.resolveSibling("keep.json.part");
        Files.writeString(part, Json.pretty(new ArrayList<>(marks)), StandardCharsets.UTF_8);
        FileReplace.move(part, keepFile);
    }

    /**
     * Deletes a backup: a world backup with its checksum and label, or the whole folder of an update. The caller holds
     * the claim, so that no backup is written and none is restored meanwhile.
     */
    public void delete(Backup b) throws IOException {
        if (b.kind().equals("update")) UpdateBackup.deleteTree(b.path());
        else remove(b.path());
        if (kept().contains(b.name())) keep(b.name(), false);
    }

    /** A world backup's archive, checksum and label. */
    private static void remove(Path archive) throws IOException {
        Files.deleteIfExists(archive);
        Files.deleteIfExists(archive.resolveSibling(archive.getFileName() + ".sha256"));
        Files.deleteIfExists(WorldLabels.labelFile(archive));
    }

    public Problem lastError() {
        return lastError;
    }

    public List<Backup> list() {
        List<Backup> out = new ArrayList<>();
        Path world = config.worldBackups;
        if (Files.isDirectory(world)) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(world, "world-*.tar.gz")) {
                for (Path p : dir) {
                    Matcher m = WORLD.matcher(p.getFileName().toString());
                    if (!m.matches()) continue;
                    try {
                        long time = LocalDateTime.parse(m.group(1), WORLD_STAMP).atZone(zone).toInstant().toEpochMilli();
                        out.add(new Backup(p.getFileName().toString(), "world", time, Files.size(p), p, p));
                    } catch (DateTimeParseException | IOException ignored) {
                        // not one of ours
                    }
                }
            } catch (IOException ignored) {
                // none, then
            }
        }
        Path updates = config.updateBackups;
        if (Files.isDirectory(updates)) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(updates, "cosmiocraft-*")) {
                for (Path p : dir) {
                    Matcher m = UPDATE.matcher(p.getFileName().toString());
                    if (!m.matches() || !Files.isDirectory(p)) continue;
                    try {
                        long time = LocalDateTime.parse(m.group(1), UPDATE_STAMP).atZone(zone).toInstant().toEpochMilli();
                        Path archive = p.resolve("world.tar.gz");
                        if (!Files.isRegularFile(archive)) archive = p.resolve("world.zip");
                        out.add(new Backup(p.getFileName().toString(), "update", time, updateSize(p), p,
                            Files.isRegularFile(archive) ? archive : null));
                    } catch (DateTimeParseException ignored) {
                        // not one of the updater's
                    }
                }
            } catch (IOException ignored) {
                // none, then
            }
        }
        Set<String> present = new HashSet<>();
        for (Backup b : out) present.add(b.name());
        updateSizes.keySet().retainAll(present);
        out.sort(Comparator.comparingLong(Backup::time).reversed());
        return out;
    }

    private long updateSize(Path folder) {
        String name = folder.getFileName().toString();
        long now = System.currentTimeMillis();
        long[] known = updateSizes.get(name);
        if (known != null && now >= known[1] && now - known[1] < sizeFreshMs) return known[0];
        long size = folderSize(folder);
        updateSizes.put(name, new long[] {size, now});
        return size;
    }

    /** A world backup by its file name, or null: only names from the list, so no path can reach anything else. */
    public Backup find(String name) {
        return find("world", name);
    }

    /** A backup of either kind by its name, or null. */
    public Backup find(String kind, String name) {
        for (Backup b : list()) if (b.kind().equals(kind) && b.name().equals(name)) return b;
        return null;
    }

    public Long newestWorldBackup() {
        for (Backup b : list()) if (b.kind().equals("world")) return b.time();
        return null;
    }

    /** When the next scheduled backup is due, or null when they're only made by hand. */
    public Long nextDue(long now) {
        if (config.backupEveryHours == 0) return null;
        Long newest = newestWorldBackup();
        long every = config.backupEveryHours * 3_600_000L;
        if (newest == null) return now;
        return Math.max(now, newest + every);
    }

    /**
     * When the next scheduled backup will be made, for telling the players: null when backups are only made by hand,
     * and while one is due or under way.
     */
    public Long nextAhead(long now) {
        Long due = nextDue(now);
        return due == null || due <= now ? null : due;
    }

    /**
     * Makes a world backup. With the server running, saving is paused and the world written out first, and saving is
     * turned back on whatever happens. Returns the new backup.
     */
    public Backup make(Rcon.Console console, boolean running) throws IOException {
        if (!claim()) throw new Problem("backup.busy", "A backup is already in progress.");
        return makeClaimed(console, running);
    }

    /** Takes the one backup that may run at a time; false when one already runs. */
    public boolean claim() {
        return busy.compareAndSet(false, true);
    }

    /** Lets a claim go that was taken for a restore, a new world or a deletion. */
    public void release() {
        busy.set(false);
    }

    /** Makes a backup after {@link #claim()} succeeded, and lets the claim go when done. */
    public Backup makeClaimed(Rcon.Console console, boolean running) throws IOException {
        try {
            Backup b = makeNow(console, running);
            lastError = null;
            prune();
            return b;
        } catch (IOException e) {
            lastError = Problem.of(e);
            throw lastError;
        } catch (RuntimeException e) {
            // An error nobody foresaw is the backup's error like any other. Left unrecorded, it made the schedule take
            // the backup for never tried and start it again every minute, without a word on the page.
            lastError = Problem.of(new IOException("unexpected error: " + e, e));
            throw lastError;
        } finally {
            busy.set(false);
        }
    }

    /**
     * The backup a restore or a new world makes first, while it holds the claim (which it keeps): of the stopped
     * server's world, marked to keep when asked. A backup from this minute already there means waiting for the next
     * one. Nothing is pruned: the backup about to be restored may be the oldest.
     */
    public Backup makeHeld(boolean keep) throws IOException, InterruptedException {
        LocalDateTime now = LocalDateTime.now(zone).withSecond(0).withNano(0);
        if (Files.exists(config.worldBackups.resolve("world-" + WORLD_STAMP.format(now) + ".tar.gz"))) {
            Thread.sleep(Math.max(0, now.plusMinutes(1).atZone(zone).toInstant().toEpochMilli() - System.currentTimeMillis()) + 500);
        }
        Backup b = makeNow(null, false);
        if (keep) keep(b.name(), true);
        return b;
    }

    /**
     * Makes a backup of the world under this minute's name. The free space is checked first. While the server runs
     * (running, with its console), the game's saving is switched off and a full save confirmed before the world is
     * read, and switched on again whatever happens. The archive is written as a .part file and moved into place once
     * whole, with its checksum and the world's label beside it.
     */
    private Backup makeNow(Rcon.Console console, boolean running) throws IOException {
        Path folder = config.worldBackups;
        Files.createDirectories(folder);
        LocalDateTime now = LocalDateTime.now(zone).withSecond(0).withNano(0);
        String name = "world-" + WORLD_STAMP.format(now) + ".tar.gz";
        Path target = folder.resolve(name);
        if (Files.exists(target)) throw new Problem("backup.exists", "A backup from this minute already exists.");
        // Region files are compressed already, so a backup is about the world's size. Checked before the game's saving
        // is paused: a full disk would otherwise stop the backup part-way.
        long need = folderSize(config.server.resolve(worldName.get())) + SPARE;
        long free = Files.getFileStore(folder).getUsableSpace();
        if (free < need) {
            throw new Problem("backup.noSpace", "Not enough free space for the backup: it needs about " + Commands.size(need)
                + ", and " + Commands.size(free) + " is free.", "need", Commands.size(need), "free", Commands.size(free));
        }
        Path part = folder.resolve(name + ".part");
        WorldLabels.Label label = null;
        boolean paused = false;
        try {
            if (running) {
                // Before the command: an answer that gets lost doesn't mean the game didn't take it.
                paused = true;
                console.run("save-off");
                String saved = console.run("save-all flush");
                if (!saved.toLowerCase().contains("saved")) {
                    throw new Problem("backup.notSaved", "The server did not confirm the save: " + saved.strip(),
                        "detail", saved.strip());
                }
            }
            MessageDigest sha;
            try {
                sha = MessageDigest.getInstance("SHA-256");
            } catch (NoSuchAlgorithmException e) {
                throw new IOException(e);
            }
            FileReplace.createPrivate(part); // it holds server.properties, with the RCON password
            try (OutputStream file = Files.newOutputStream(part);
                 OutputStream hashed = new java.security.DigestOutputStream(new BufferedOutputStream(file, 1 << 16), sha);
                 GZIPOutputStream gz = new GZIPOutputStream(hashed, 1 << 16);
                 Tar tar = new Tar(gz)) {
                String world = worldName.get();
                Path worldDir = config.server.resolve(world);
                if (!Files.isDirectory(worldDir)) {
                    throw new Problem("backup.noWorld", "No world folder named " + world + ".", "name", world);
                }
                // level.dat and the world's id first: whoever reads the backup's label stops after them.
                Path levelFile = worldDir.resolve("level.dat");
                Set<Path> first = new HashSet<>();
                if (Files.isRegularFile(levelFile)) {
                    byte[] levelDat = Files.readAllBytes(levelFile);
                    byte[] idFile = null;
                    Level level = null;
                    try {
                        level = Level.read(levelDat);
                    } catch (IOException e) {
                        // a world whose level.dat can't be read is still backed up, without a label
                    }
                    if (labels != null && level != null) {
                        labels.ensureId(worldDir, level);
                        idFile = Files.readAllBytes(worldDir.resolve(WorldArchive.ID_FILE));
                    }
                    long modified = Files.getLastModifiedTime(levelFile).toMillis();
                    tar.entry(world + "/", '5', 0, Files.getLastModifiedTime(worldDir).toMillis(), null, null);
                    tar.entry(world + "/level.dat", '0', levelDat.length, modified, null, levelDat);
                    first.add(levelFile);
                    if (idFile != null) {
                        tar.entry(world + "/" + WorldArchive.ID_FILE, '0', idFile.length, modified, null, idFile);
                        first.add(worldDir.resolve(WorldArchive.ID_FILE));
                    }
                    if (level != null) label = WorldLabels.Label.of(world, levelDat, idFile, true);
                }
                tar.addTree(config.server, worldDir, first);
                for (String extra : EXTRAS) {
                    Path p = config.server.resolve(extra);
                    if (Files.exists(p, LinkOption.NOFOLLOW_LINKS)) tar.addTree(config.server, p, Set.of());
                }
            }
            Files.move(part, target, StandardCopyOption.ATOMIC_MOVE);
            Files.writeString(folder.resolve(name + ".sha256"),
                HexFormat.of().formatHex(sha.digest()) + "  " + name + "\n", StandardCharsets.UTF_8);
            if (label != null) WorldLabels.write(WorldLabels.labelFile(target), label);
        } finally {
            Files.deleteIfExists(part);
            if (paused) saveOn(console);
        }
        return new Backup(name, "world", now.atZone(zone).toInstant().toEpochMilli(), Files.size(target), target, target);
    }

    /** Turns the game's saving on again, with three tries: left off, the world is saved only when the server stops. */
    private static void saveOn(Rcon.Console console) {
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                console.run("save-on");
                return;
            } catch (IOException e) {
                try {
                    Thread.sleep(SAVE_ON_WAIT_MS);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }
    }

    /**
     * Keeps the newest world backups (KEEP_WORLD_BACKUPS of those not marked to keep) and every marked one, and removes
     * the .part file of a backup that was killed (the dashboard stopped hard, the machine turned off); never touches
     * anything else in the folder. A .part file still written to stays: another server's dashboard may share the
     * folder.
     */
    private void prune() {
        long stale = System.currentTimeMillis() - STALE_PART_MILLIS;
        try (DirectoryStream<Path> s = Files.newDirectoryStream(config.worldBackups)) {
            for (Path p : s) {
                if (WORLD_PART.matcher(p.getFileName().toString()).matches() && Files.isRegularFile(p, LinkOption.NOFOLLOW_LINKS)
                    && Files.getLastModifiedTime(p, LinkOption.NOFOLLOW_LINKS).toMillis() < stale) {
                    Files.deleteIfExists(p);
                }
            }
        } catch (IOException ignored) {
            // tried again after the next backup
        }
        Set<String> marked = kept();
        List<Backup> worlds = new ArrayList<>();
        for (Backup b : list()) if (b.kind().equals("world") && !marked.contains(b.name())) worlds.add(b);
        for (int i = config.keepWorldBackups; i < worlds.size(); i++) {
            try {
                remove(worlds.get(i).path());
            } catch (IOException ignored) {
                // tried again after the next backup
            }
        }
    }

    private static long folderSize(Path folder) {
        long[] total = {0};
        try {
            Files.walkFileTree(Files.isSymbolicLink(folder) ? folder.toRealPath() : folder, new SimpleFileVisitor<>() {
                @Override
                public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) {
                    total[0] += attrs.size();
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFileFailed(Path file, IOException exc) {
                    return FileVisitResult.CONTINUE;
                }
            });
        } catch (IOException ignored) {
            // what was counted
        }
        return total[0];
    }

    /** A tar writer (ustar, with long names in GNU's way), enough for folders of ordinary files. */
    static final class Tar implements AutoCloseable {
        private final OutputStream out;
        private final byte[] buffer = new byte[1 << 16];
        private java.util.function.LongConsumer onBytes = n -> { };

        Tar(OutputStream out) {
            this.out = out;
        }

        /** Hears how many bytes of the files' content are written, as they are (the updater's meter). */
        void onBytes(java.util.function.LongConsumer listener) {
            onBytes = listener;
        }

        /**
         * Adds a folder and everything in it (or one file), leaving out the files in skip (already added). A folder
         * that is a link (a world kept on another disk) is read where it leads, under its own name.
         */
        void addTree(Path base, Path start, Set<Path> skip) throws IOException {
            Path walked = Files.isSymbolicLink(start) ? start.toRealPath() : start;
            boolean[] firstFolder = {!skip.isEmpty()};
            Files.walkFileTree(walked, new SimpleFileVisitor<>() {
                /** Where a file read is in the archive: under start, as the server knows it. */
                private Path named(Path p) {
                    return start.resolve(walked.relativize(p).toString());
                }

                @Override
                public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attrs) throws IOException {
                    // With files added first, the folder itself was added with them.
                    if (firstFolder[0] && dir.equals(walked)) {
                        firstFolder[0] = false;
                        return FileVisitResult.CONTINUE;
                    }
                    entry(base.relativize(named(dir)).toString().replace('\\', '/') + "/", '5', 0, attrs.lastModifiedTime().toMillis(), null, null);
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                    Path name = named(file);
                    if (!attrs.isRegularFile() || skip.contains(name)) return FileVisitResult.CONTINUE;
                    // session.lock is held by the running game; the game makes a new one anyway.
                    if (file.getFileName().toString().equals("session.lock")) return FileVisitResult.CONTINUE;
                    entry(base.relativize(name).toString().replace('\\', '/'), '0', attrs.size(),
                        attrs.lastModifiedTime().toMillis(), file, null);
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFileFailed(Path file, IOException exc) {
                    return FileVisitResult.CONTINUE;
                }
            });
        }

        /** One entry: a folder (type 5), or a file with its content from file or, when file is null, from bytes. */
        void entry(String name, char type, long size, long modified, Path file, byte[] bytes) throws IOException {
            byte[] nameBytes = name.getBytes(StandardCharsets.UTF_8);
            if (nameBytes.length > 100) {
                // GNU long name: a ././@LongLink entry holding the name, then the entry itself.
                header("././@LongLink", 'L', nameBytes.length + 1, 0);
                out.write(nameBytes);
                out.write(0);
                pad(nameBytes.length + 1);
            }
            header(name, type, size, modified);
            if (bytes != null) {
                out.write(bytes);
                pad(bytes.length);
            } else if (file != null) {
                long written = 0;
                try (InputStream in = Files.newInputStream(file)) {
                    int n;
                    while (written < size && (n = in.read(buffer, 0, (int) Math.min(buffer.length, size - written))) > 0) {
                        out.write(buffer, 0, n);
                        written += n;
                        onBytes.accept(n);
                    }
                }
                // A file that shrank while it was read is padded, so the archive stays readable.
                while (written < size) {
                    int n = (int) Math.min(buffer.length, size - written);
                    java.util.Arrays.fill(buffer, 0, n, (byte) 0);
                    out.write(buffer, 0, n);
                    written += n;
                }
                pad(size);
            }
        }

        private void header(String name, char type, long size, long modified) throws IOException {
            // The header's size field holds eleven octal digits.
            if (size >= 1L << 33) throw new IOException(name + " is 8 GiB or larger: too large for the backup's archive.");
            byte[] h = new byte[512];
            byte[] n = name.getBytes(StandardCharsets.UTF_8);
            System.arraycopy(n, 0, h, 0, Math.min(n.length, 100));
            octal(h, 100, 8, type == '5' ? 0750 : 0640);
            octal(h, 108, 8, 0);
            octal(h, 116, 8, 0);
            octal(h, 124, 12, size);
            // A date before 1970 (a file from a machine whose clock was wrong) has no place in the header: 1970 it is.
            octal(h, 136, 12, Math.max(0, Instant.ofEpochMilli(modified).getEpochSecond()));
            java.util.Arrays.fill(h, 148, 156, (byte) ' ');
            h[156] = (byte) type;
            System.arraycopy("ustar\0".getBytes(StandardCharsets.US_ASCII), 0, h, 257, 6);
            h[263] = '0';
            h[264] = '0';
            long sum = 0;
            for (byte b : h) sum += b & 0xff;
            octal(h, 148, 7, sum);
            h[155] = ' ';
            out.write(h);
        }

        private static void octal(byte[] h, int at, int width, long value) {
            String s = Long.toOctalString(value);
            if (s.length() > width - 1) throw new IllegalArgumentException("Too large for a tar header: " + value);
            s = "0".repeat(width - 1 - s.length()) + s;
            byte[] b = s.getBytes(StandardCharsets.US_ASCII);
            System.arraycopy(b, 0, h, at, b.length);
            h[at + width - 1] = 0;
        }

        private void pad(long size) throws IOException {
            int rest = (int) (size % 512);
            if (rest != 0) out.write(new byte[512 - rest]);
        }

        @Override
        public void close() throws IOException {
            out.write(new byte[1024]);
            out.close();
        }
    }
}
