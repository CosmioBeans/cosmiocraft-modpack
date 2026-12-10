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
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPOutputStream;

/**
 * World backups: a .tar.gz of the world, the server's settings and player lists, and EasyAuth's accounts, made while
 * the game keeps running (saving is paused and the world written out first, the way the game's own backup advice
 * goes). They are named world-YYYY-MM-DD-HHMM.tar.gz, with a .sha256 beside each. The updater's own backups (one
 * folder per update) are listed too, but only the updater makes and removes those.
 */
public final class Backups {
    private static final Pattern WORLD = Pattern.compile("world-(\\d{4}-\\d{2}-\\d{2}-\\d{4})\\.tar\\.gz");
    private static final Pattern UPDATE = Pattern.compile("cosmiocraft-(\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2})");
    private static final DateTimeFormatter WORLD_STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmm");
    private static final DateTimeFormatter UPDATE_STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");
    /** What a world backup holds, besides the world itself, when it's there. */
    private static final String[] EXTRAS = {"server.properties", "whitelist.json", "ops.json", "banned-players.json",
        "banned-ips.json", "EasyAuth", "config/EasyAuth"};

    public record Backup(String name, String kind, long time, long bytes, Path path) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", name);
            m.put("kind", kind);
            m.put("time", time);
            m.put("bytes", bytes);
            return m;
        }
    }

    private final Config config;
    private final ZoneId zone;
    /** The world's folder name, by server.properties' level-name as it is now. */
    private final Supplier<String> worldName;
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile Problem lastError;

    public Backups(Config config, ZoneId zone, Supplier<String> worldName) {
        this.config = config;
        this.zone = zone;
        this.worldName = worldName;
    }

    public boolean busy() {
        return busy.get();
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
                        out.add(new Backup(p.getFileName().toString(), "world", time, Files.size(p), p));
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
                        out.add(new Backup(p.getFileName().toString(), "update", time, folderSize(p), p));
                    } catch (DateTimeParseException ignored) {
                        // not one of the updater's
                    }
                }
            } catch (IOException ignored) {
                // none, then
            }
        }
        out.sort(Comparator.comparingLong(Backup::time).reversed());
        return out;
    }

    /** A world backup by its file name, or null: only names from the list, so no path can reach anything else. */
    public Backup find(String name) {
        for (Backup b : list()) if (b.kind().equals("world") && b.name().equals(name)) return b;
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
        } finally {
            busy.set(false);
        }
    }

    private Backup makeNow(Rcon.Console console, boolean running) throws IOException {
        Path folder = config.worldBackups;
        Files.createDirectories(folder);
        LocalDateTime now = LocalDateTime.now(zone).withSecond(0).withNano(0);
        String name = "world-" + WORLD_STAMP.format(now) + ".tar.gz";
        Path target = folder.resolve(name);
        if (Files.exists(target)) throw new Problem("backup.exists", "A backup from this minute already exists.");
        Path part = folder.resolve(name + ".part");
        boolean paused = false;
        try {
            if (running) {
                console.run("save-off");
                paused = true;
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
            try (OutputStream file = Files.newOutputStream(part);
                 OutputStream hashed = new java.security.DigestOutputStream(new BufferedOutputStream(file, 1 << 16), sha);
                 GZIPOutputStream gz = new GZIPOutputStream(hashed, 1 << 16);
                 Tar tar = new Tar(gz)) {
                String world = worldName.get();
                Path worldDir = config.server.resolve(world);
                if (!Files.isDirectory(worldDir)) {
                    throw new Problem("backup.noWorld", "No world folder named " + world + ".", "name", world);
                }
                tar.addTree(config.server, worldDir);
                for (String extra : EXTRAS) {
                    Path p = config.server.resolve(extra);
                    if (Files.exists(p, LinkOption.NOFOLLOW_LINKS)) tar.addTree(config.server, p);
                }
            }
            Files.move(part, target, StandardCopyOption.ATOMIC_MOVE);
            Files.writeString(folder.resolve(name + ".sha256"),
                HexFormat.of().formatHex(sha.digest()) + "  " + name + "\n", StandardCharsets.UTF_8);
        } finally {
            Files.deleteIfExists(part);
            if (paused) {
                try {
                    console.run("save-on");
                } catch (IOException ignored) {
                    // the server restarts with saving on anyway
                }
            }
        }
        return new Backup(name, "world", now.atZone(zone).toInstant().toEpochMilli(), Files.size(target), target);
    }

    /** Keeps the newest world backups; never touches anything else in the folder. */
    private void prune() {
        List<Backup> worlds = new ArrayList<>();
        for (Backup b : list()) if (b.kind().equals("world")) worlds.add(b);
        for (int i = config.keepWorldBackups; i < worlds.size(); i++) {
            Path p = worlds.get(i).path();
            try {
                Files.deleteIfExists(p);
                Files.deleteIfExists(p.resolveSibling(p.getFileName() + ".sha256"));
            } catch (IOException ignored) {
                // tried again after the next backup
            }
        }
    }

    private static long folderSize(Path folder) {
        long[] total = {0};
        try {
            Files.walkFileTree(folder, new SimpleFileVisitor<>() {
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

        Tar(OutputStream out) {
            this.out = out;
        }

        void addTree(Path base, Path start) throws IOException {
            Files.walkFileTree(start, new SimpleFileVisitor<>() {
                @Override
                public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attrs) throws IOException {
                    entry(base.relativize(dir).toString().replace('\\', '/') + "/", '5', 0, attrs.lastModifiedTime().toMillis(), null);
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                    if (!attrs.isRegularFile()) return FileVisitResult.CONTINUE;
                    // session.lock is held by the running game; the game makes a new one anyway.
                    if (file.getFileName().toString().equals("session.lock")) return FileVisitResult.CONTINUE;
                    entry(base.relativize(file).toString().replace('\\', '/'), '0', attrs.size(),
                        attrs.lastModifiedTime().toMillis(), file);
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFileFailed(Path file, IOException exc) {
                    return FileVisitResult.CONTINUE;
                }
            });
        }

        private void entry(String name, char type, long size, long modified, Path file) throws IOException {
            byte[] nameBytes = name.getBytes(StandardCharsets.UTF_8);
            if (nameBytes.length > 100) {
                // GNU long name: a ././@LongLink entry holding the name, then the entry itself.
                header("././@LongLink", 'L', nameBytes.length + 1, 0);
                out.write(nameBytes);
                out.write(0);
                pad(nameBytes.length + 1);
            }
            header(name, type, size, modified);
            if (file != null) {
                long written = 0;
                try (InputStream in = Files.newInputStream(file)) {
                    int n;
                    while (written < size && (n = in.read(buffer, 0, (int) Math.min(buffer.length, size - written))) > 0) {
                        out.write(buffer, 0, n);
                        written += n;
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
            byte[] h = new byte[512];
            byte[] n = name.getBytes(StandardCharsets.UTF_8);
            System.arraycopy(n, 0, h, 0, Math.min(n.length, 100));
            octal(h, 100, 8, type == '5' ? 0750 : 0640);
            octal(h, 108, 8, 0);
            octal(h, 116, 8, 0);
            octal(h, 124, 12, size);
            octal(h, 136, 12, Instant.ofEpochMilli(modified).getEpochSecond());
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
