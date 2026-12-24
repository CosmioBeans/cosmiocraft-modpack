package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * What an update makes sure of before it changes anything: room on the disks for the downloads and the world's
 * backup, and, with a system service, that the service may write the backup folder and puts a waiting update in at its
 * start.
 */
final class UpdateChecks extends UpdatePart {
    UpdateChecks(Update run) {
        super(run);
    }

    /** Room left free beyond what a step needs: NeoForge's libraries, the logs, the game's own writes. */
    static final long SPARE = 512L << 20;

    /** Something an update writes, and about how much. */
    record Need(Path folder, long bytes, String what) {}

    /**
     * Stops, before anything changes, when a disk has less free space than what the update writes to it plus SPARE.
     * Needs on the same disk count together. A full disk would otherwise stop the update part-way, and read as a
     * network problem in a download.
     */
    void space(List<Need> needs) throws Update.Stop, IOException {
        Map<java.nio.file.FileStore, List<Need>> byDisk = new LinkedHashMap<>();
        Map<java.nio.file.FileStore, Path> where = new LinkedHashMap<>();
        for (Need n : needs) {
            if (n.bytes() <= 0) continue;
            Path p = n.folder().toAbsolutePath();
            while (p != null && !Files.exists(p)) p = p.getParent();
            if (p == null) continue;
            java.nio.file.FileStore disk = Files.getFileStore(p);
            byDisk.computeIfAbsent(disk, d -> new ArrayList<>()).add(n);
            where.putIfAbsent(disk, p);
        }
        for (var e : byDisk.entrySet()) {
            long need = SPARE;
            List<String> what = new ArrayList<>();
            for (Need n : e.getValue()) {
                need += n.bytes();
                what.add(n.what());
            }
            long free = outside.freeSpace(where.get(e.getKey()));
            if (free < need) {
                throw new Update.Stop("there isn't enough free space for " + String.join(" and ", what) + ": "
                    + Commands.size(need) + " with room to spare, and the disk of " + e.getValue().get(0).folder() + " has "
                    + Commands.size(free) + " free. Nothing was changed. Free some space and run this again.");
            }
        }
    }

    /**
     * At a start, the update makes its backup as whatever starts the server. A system service made by install.sh may
     * write only the server folder and the BACKUP_DIR it had at the install: one changed since gives "read-only" here.
     */
    void backupsWritable() throws Update.Stop {
        Path backups = settings.backups();
        if (backups.startsWith(server)) return;
        try {
            Files.createDirectories(backups);
        } catch (IOException | RuntimeException e) {
            // isWritable below says no
        }
        if (Files.isWritable(backups)) return;
        throw new Update.Stop("the backup folder " + backups + " (BACKUP_DIR) can't be written, so the update can't make its backup, and the\n"
            + "   server starts without it. A system service may write only the BACKUP_DIR it had at the install: after a change,\n"
            + "   the installer of this release, run again as root from a copy unzipped as root, gives it access (" + releasePage(release)
            + "). Then run the update again.");
    }

    /**
     * Whether ReadWritePaths (systemctl show's value: paths split by spaces, "-" before one that may be missing) lets the
     * service write the backup folder.
     */
    static boolean serviceMayWrite(String readWritePaths, Path backups) {
        for (String entry : readWritePaths.strip().split("\\s+")) {
            String path = entry.replaceFirst("^[-+]+", "").replace("\"", "");
            if (!path.isEmpty() && backups.normalize().startsWith(Path.of(path).normalize())) return true;
        }
        return false;
    }

    /**
     * With a system service, an update waiting for its start (or the next one after this) makes its backup as the
     * service: a BACKUP_DIR outside the server folder that the service may not write is said now, not at that start.
     */
    void serviceBackups() {
        String name = env.get("COSMIOCRAFT_SERVICE");
        if (control == null || name == null || name.isBlank() || work == null || settings.backups().startsWith(server)) return;
        Path outFile = work.resolve("systemctl-paths.txt");
        try {
            outside.run(List.of("systemctl", "show", "-p", "ReadWritePaths", "--value", name), work, Map.of(), outFile);
            if (serviceMayWrite(Files.readString(outFile, StandardCharsets.UTF_8), settings.backups())) return;
        } catch (IOException | RuntimeException e) {
            return;
        }
        warn("BACKUP_DIR (" + settings.backups() + ") is outside the folders the service " + service + " may write, so an update at");
        warn("its start can't make its backup there. The installer of this release, run again as root from a copy unzipped as");
        warn("root, gives the service access: " + releasePage(release));
    }

    /** Whether the system service puts a waiting update in at its start: install.sh's drop-in file (1.3.0 and later). */
    boolean serviceHasStartStep() {
        Path outFile = work.resolve("systemctl.txt");
        try {
            String name = env.get("COSMIOCRAFT_SERVICE");
            if (name == null || name.isBlank()) return false;
            outside.run(List.of("systemctl", "show", "-p", "ExecStartPre", "--value", name), work, Map.of(), outFile);
            return Files.readString(outFile, StandardCharsets.UTF_8).contains("--at-start");
        } catch (IOException e) {
            return false;
        }
    }

    String levelName() {
        try {
            String v = ServerProperties.read(server.resolve("server.properties")).getProperty("level-name", "").strip();
            if (!v.isEmpty()) return v;
        } catch (RuntimeException ignored) {
            // the default
        }
        return "world";
    }

    static long treeSize(Path dir) throws IOException {
        // A world folder that is a link counts what it leads to.
        try (var s = Files.walk(Files.isSymbolicLink(dir) ? dir.toRealPath() : dir)) {
            return s.filter(Files::isRegularFile).mapToLong(f -> {
                try {
                    return Files.size(f);
                } catch (IOException e) {
                    return 0;
                }
            }).sum();
        }
    }
}
