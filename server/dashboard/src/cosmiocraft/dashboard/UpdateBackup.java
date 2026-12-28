package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;
import java.util.regex.Pattern;

/**
 * One update's backup folder, cosmiocraft-YYYY-MM-DD_HH-MM-SS in the updater's BACKUP_DIR: everything the update
 * replaced or took out, a copy of the world, and its manifest. The manifest starts with server=, from= and to=, then
 * has one line per change, written before the change is made (a folder moved into the backup is noted once it is
 * there): added=, moved=, added_file=, moved_file=, mirror=, file=, created= and release=. Putting things back reads
 * it from the end and skips what the update hadn't got to, so an update that stopped part-way is undone too; it ends
 * with rolled_back=. The format is the one update.sh and update.ps1 wrote, and backups from them are undone the same
 * way.
 */
final class UpdateBackup {
    static final Pattern NAME = Pattern.compile("cosmiocraft-\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2}");
    static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");
    /** Names the server until the manifest is begun (see {@link #create}). */
    static final String PART = "manifest.part";
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    final Path dir;
    private final Path manifest;

    UpdateBackup(Path dir) {
        this.dir = dir;
        this.manifest = dir.resolve("manifest");
    }

    /**
     * Makes a new backup folder for this server; {@link #begin} starts its manifest. Until then the folder has
     * manifest.part, which names the server: an update stopped before the manifest (killed while it copies the world)
     * leaves a folder that no rollback picks, and that the next update's prune and the uninstallers can tell as this
     * server's.
     */
    static UpdateBackup create(Path backups, Path server) throws IOException {
        Files.createDirectories(backups);
        LocalDateTime now = LocalDateTime.now();
        Path dir = backups.resolve("cosmiocraft-" + STAMP.format(now));
        while (Files.exists(dir)) {
            now = now.plusSeconds(1);
            dir = backups.resolve("cosmiocraft-" + STAMP.format(now));
        }
        Files.createDirectory(dir);
        Files.writeString(dir.resolve(PART), "server=" + server + "\n", StandardCharsets.UTF_8, StandardOpenOption.CREATE_NEW,
            StandardOpenOption.WRITE);
        return new UpdateBackup(dir);
    }

    /** Starts the manifest: an update of this server from one version to another ("none": an install). */
    void begin(Path server, String from, String to) throws IOException {
        Files.writeString(manifest, "server=" + server + "\nfrom=" + from + "\nto=" + to + "\n", StandardCharsets.UTF_8,
            StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        Files.deleteIfExists(dir.resolve(PART));
    }

    /** Adds a line to the manifest, on disk at once. */
    void note(String kind, String value) throws IOException {
        Files.writeString(manifest, kind + "=" + value + "\n", StandardCharsets.UTF_8, StandardOpenOption.APPEND);
    }

    List<String> lines() throws IOException {
        if (!Files.isRegularFile(manifest)) return List.of();
        return new ConfigEdit.Lines(Files.readString(manifest, StandardCharsets.UTF_8)).lines;
    }

    /** The first value of a manifest field (server, from, to), or null. */
    String field(String name) throws IOException {
        for (String l : lines()) {
            if (l.startsWith(name + "=")) return l.substring(name.length() + 1).strip();
        }
        return null;
    }

    boolean has(String kind, String value) throws IOException {
        return lines().contains(kind + "=" + value);
    }

    boolean rolledBack() throws IOException {
        return lines().stream().anyMatch(l -> l.startsWith("rolled_back="));
    }

    // ---- this server's backups ------------------------------------------------------------------------------------

    /**
     * This server's backups, oldest first: cosmiocraft-<date>_<time> folders whose manifest names this server folder,
     * or names none (backups made by 1.0.0 and 1.0.1). Other servers may share BACKUP_DIR, and the dashboard's world
     * backups live there too: those are left alone.
     */
    static List<UpdateBackup> own(Path backups, Path server) throws IOException {
        List<UpdateBackup> out = new ArrayList<>();
        if (!Files.isDirectory(backups)) return out;
        List<Path> dirs = new ArrayList<>();
        try (DirectoryStream<Path> s = Files.newDirectoryStream(backups)) {
            for (Path p : s) {
                if (NAME.matcher(p.getFileName().toString()).matches() && Files.isRegularFile(p.resolve("manifest"))) dirs.add(p);
            }
        }
        Collections.sort(dirs);
        for (Path p : dirs) {
            UpdateBackup b = new UpdateBackup(p);
            String s = b.field("server");
            if (s == null || s.isEmpty() || samePath(Path.of(trimSeparators(s)), server)) out.add(b);
        }
        return out;
    }

    private static String trimSeparators(String s) {
        String t = s;
        while (t.length() > 1 && (t.endsWith("/") || t.endsWith("\\")) && !t.endsWith(":\\")) t = t.substring(0, t.length() - 1);
        return t;
    }

    static boolean samePath(Path a, Path b) {
        try {
            return a.toAbsolutePath().normalize().equals(b.toAbsolutePath().normalize());
        } catch (RuntimeException e) {
            return false;
        }
    }

    /**
     * This server's backup folders that an update left before it began their manifest (see {@link #create}). Each
     * update of a server holds its lock, so none of these is one at work.
     */
    static List<Path> unfinished(Path backups, Path server) throws IOException {
        List<Path> out = new ArrayList<>();
        if (!Files.isDirectory(backups)) return out;
        try (DirectoryStream<Path> s = Files.newDirectoryStream(backups)) {
            for (Path p : s) {
                if (!NAME.matcher(p.getFileName().toString()).matches() || !Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)
                    || Files.exists(p.resolve("manifest"), LinkOption.NOFOLLOW_LINKS)
                    || !Files.isRegularFile(p.resolve(PART), LinkOption.NOFOLLOW_LINKS)) continue;
                for (String line : new ConfigEdit.Lines(Files.readString(p.resolve(PART), StandardCharsets.UTF_8)).lines) {
                    if (!line.startsWith("server=")) continue;
                    try {
                        if (samePath(Path.of(trimSeparators(line.substring(7))), server)) out.add(p);
                    } catch (RuntimeException e) {
                        // A path this system can't read names another server.
                    }
                    break;
                }
            }
        }
        Collections.sort(out);
        return out;
    }

    /**
     * The backup that undoing the last update uses: the newest one not undone yet, or null. It is used only when it
     * {@link #isOf is of} the release that is in.
     */
    static UpdateBackup undoable(Path backups, Path server) throws IOException {
        UpdateBackup found = null;
        for (UpdateBackup b : own(backups, server)) if (!b.rolledBack()) found = b;
        return found;
    }

    /**
     * Whether this backup is of the update, or the install, that put the installed version in. Putting back an earlier
     * update's files would leave those of the updates after it in place, so such a backup undoes nothing. Earlier
     * updaters kept no backup of an update that changed only the release's own files, and a backup can be removed on
     * the dashboard's World page. A manifest without to=, or a server without a recorded version, counts as a match.
     */
    boolean isOf(String installed) throws IOException {
        String to = field("to");
        return installed == null || installed.isEmpty() || to == null || to.isEmpty() || installed.equals(to);
    }

    /**
     * Keeps the newest {@code keep} of this server's backups, counting {@code current}, which always stays, and every
     * one marked to keep on the dashboard's World page, which doesn't count; removes the ones an update left unfinished.
     */
    static void prune(Path backups, Path server, UpdateBackup current, int keep, Consumer<String> warn) throws IOException {
        for (Path p : unfinished(backups, server)) {
            if (current != null && samePath(p, current.dir)) continue;
            try {
                deleteTree(p);
            } catch (IOException e) {
                warn.accept("couldn't remove the unfinished backup " + p + " (" + e.getMessage() + ")");
            }
        }
        Set<String> marked = Backups.keptIn(server.resolve("cosmiocraft").resolve("dashboard"));
        List<UpdateBackup> others = new ArrayList<>();
        for (UpdateBackup b : own(backups, server)) {
            if (marked.contains(b.dir.getFileName().toString())) continue;
            if (current == null || !samePath(b.dir, current.dir)) others.add(b);
        }
        int extra = others.size() - keep + (current == null ? 0 : 1);
        for (int i = 0; i < extra; i++) {
            try {
                deleteTree(others.get(i).dir);
            } catch (IOException e) {
                warn.accept("couldn't remove the old backup " + others.get(i).dir + " (" + e.getMessage() + ")");
            }
        }
    }

    // ---- putting things back ------------------------------------------------------------------------------------

    /**
     * Puts back what the update changed, newest change first, carrying on past a step that fails (each failure is
     * passed to warn), then the server's cosmiocraft/state as it was, and marks the backup as rolled back.
     */
    void restore(Path server, Consumer<String> warn) throws IOException {
        Path tool = server.resolve("cosmiocraft");
        List<String> lines = new ArrayList<>(lines());
        Collections.reverse(lines);
        for (String line : lines) {
            int eq = line.indexOf('=');
            if (eq < 1) continue;
            String kind = line.substring(0, eq);
            String value = line.substring(eq + 1);
            if (kind.equals("release")) {
                Path saved = dir.resolve("release");
                if (Files.isDirectory(saved)) {
                    try {
                        deleteTree(tool.resolve("release"));
                        moveTree(saved, tool.resolve("release"));
                    } catch (IOException e) {
                        warn.accept("couldn't put back the previous release files (" + e.getMessage() + ")");
                    }
                }
                continue;
            }
            if (!List.of("added", "moved", "added_file", "moved_file", "mirror", "file", "created").contains(kind)) continue;
            boolean modFile = kind.equals("added") || kind.equals("moved");
            if (modFile ? !plainName(value) : !UpdateRelease.plainPath(value)) {
                warn.accept("skipped a manifest line that names a place outside the server folder: " + line);
                continue;
            }
            try {
                switch (kind) {
                    case "added" -> Files.deleteIfExists(server.resolve("mods").resolve(value));
                    case "moved" -> {
                        Path saved = dir.resolve("mods").resolve(value);
                        Path live = server.resolve("mods").resolve(value);
                        // Still in mods/ when the move didn't finish (the new file of the same name is already gone).
                        if (Files.exists(saved) && !Files.exists(live)) moveTree(saved, live);
                    }
                    case "added_file", "created" -> Files.deleteIfExists(server.resolve(value));
                    case "moved_file" -> {
                        Path saved = dir.resolve("packfiles").resolve(value);
                        Path live = server.resolve(value);
                        if (Files.exists(saved) && !Files.exists(live)) {
                            Files.createDirectories(live.getParent());
                            moveTree(saved, live);
                        }
                    }
                    case "mirror" -> {
                        Path live = server.resolve(value);
                        deleteTree(live);
                        Path saved = dir.resolve("mirror").resolve(value);
                        if (Files.exists(saved)) {
                            Files.createDirectories(live.getParent());
                            moveTree(saved, live);
                        }
                    }
                    case "file" -> {
                        Path saved = dir.resolve("files").resolve(value);
                        if (Files.isRegularFile(saved)) {
                            Path live = server.resolve(value);
                            Files.createDirectories(live.getParent());
                            // A file that is there keeps its owner and permissions.
                            if (Files.isRegularFile(live)) FileReplace.write(live, Files.readAllBytes(saved));
                            else Files.copy(saved, live, StandardCopyOption.COPY_ATTRIBUTES);
                        }
                    }
                    default -> { }
                }
            } catch (IOException e) {
                warn.accept("couldn't put back " + value + " (" + e.getMessage() + ")");
            }
        }
        Path state = dir.resolve("state");
        if (Files.isRegularFile(state)) Files.copy(state, tool.resolve("state"), StandardCopyOption.REPLACE_EXISTING);
        else Files.deleteIfExists(tool.resolve("state"));
        note("rolled_back", WHEN.format(LocalDateTime.now()));
    }

    private static boolean plainName(String name) {
        return !name.isEmpty() && !name.contains("/") && !name.contains("\\") && !name.contains(":") && !name.equals("..")
            && !name.equals(".");
    }

    // ---- files and folders ----------------------------------------------------------------------------------------

    /**
     * Moves a file or folder. A folder that can't be renamed there (another drive or file system) is copied, then the
     * original removed.
     */
    static void moveTree(Path from, Path to) throws IOException {
        try {
            Files.move(from, to);
            return;
        } catch (IOException e) {
            if (!Files.isDirectory(from, LinkOption.NOFOLLOW_LINKS) || Files.exists(to, LinkOption.NOFOLLOW_LINKS)) throw e;
        }
        copyTree(from, to);
        deleteTree(from);
    }

    /** Copies a folder and everything in it (or one file) to a place that doesn't exist yet. */
    static void copyTree(Path from, Path to) throws IOException {
        if (!Files.isDirectory(from, LinkOption.NOFOLLOW_LINKS)) {
            Files.copy(from, to, StandardCopyOption.COPY_ATTRIBUTES);
            return;
        }
        Files.walkFileTree(from, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult preVisitDirectory(Path d, BasicFileAttributes a) throws IOException {
                Files.createDirectories(to.resolve(from.relativize(d).toString()));
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult visitFile(Path f, BasicFileAttributes a) throws IOException {
                Files.copy(f, to.resolve(from.relativize(f).toString()), StandardCopyOption.COPY_ATTRIBUTES);
                return FileVisitResult.CONTINUE;
            }
        });
    }

    /** Removes a file or a folder and everything in it; nothing when it isn't there. Links aren't followed. */
    static void deleteTree(Path p) throws IOException {
        if (!Files.exists(p, LinkOption.NOFOLLOW_LINKS)) return;
        if (!Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) {
            Files.delete(p);
            return;
        }
        Files.walkFileTree(p, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult visitFile(Path f, BasicFileAttributes a) throws IOException {
                Files.delete(f);
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult postVisitDirectory(Path d, IOException e) throws IOException {
                if (e != null) throw e;
                Files.delete(d);
                return FileVisitResult.CONTINUE;
            }
        });
    }

    /** Whether two folders hold the same files with the same contents (folders without files aren't compared). */
    static boolean sameTree(Path a, Path b) throws IOException {
        if (!Files.exists(a) || !Files.exists(b)) return false;
        List<String> la = files(a);
        List<String> lb = files(b);
        if (!la.equals(lb)) return false;
        for (String f : la) {
            if (Files.mismatch(a.resolve(f), b.resolve(f)) != -1) return false;
        }
        return true;
    }

    private static List<String> files(Path root) throws IOException {
        List<String> out = new ArrayList<>();
        if (!Files.isDirectory(root)) {
            out.add("");
            return out;
        }
        try (var s = Files.walk(root)) {
            s.filter(Files::isRegularFile).forEach(p -> out.add(root.relativize(p).toString().replace('\\', '/')));
        }
        Collections.sort(out);
        return out;
    }
}
