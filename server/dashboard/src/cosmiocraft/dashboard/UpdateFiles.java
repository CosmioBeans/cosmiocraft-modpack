package cosmiocraft.dashboard;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Puts an update in while the server is stopped: the world's backup, NeoForge, the mods, the gun packs, the folders
 * and settings the pack owns, the server list's message and cosmiocraft/state. Everything it replaces is kept in a
 * backup folder ({@link UpdateBackup}), and an update that stops part-way is undone from it. An update that changes
 * none of those but the release's own files goes in while the server runs too ({@link #putInRelease}).
 */
final class UpdateFiles extends UpdatePart {
    private final UpdateChecks checks;
    private final UpdateStartFiles startFiles;
    private final UpdateServer game;

    UpdateFiles(Update run) {
        super(run);
        checks = new UpdateChecks(run);
        startFiles = new UpdateStartFiles(run);
        game = new UpdateServer(run);
    }

    /** The server is stopped: the files go in now, with everything they replace kept in a backup folder. */
    int putIn(UpdateState state, UpdatePlan.Plan p) throws Update.Stop, IOException {
        Path staging = tool.resolve("staging");
        if (atStart) checks.backupsWritable();
        UpdateBackup bk = UpdateBackup.create(settings.backups(), server);
        boolean touched = false;
        CountDownLatch finished = new CountDownLatch(1);
        // Stopped (Ctrl+C, or the service manager) while files go in, the update finishes first: half an update would
        // need undoing, which takes as long.
        Thread hook = new Thread(() -> {
            if (finished.getCount() == 0) return;
            warn("Stopping once the update is in (a minute at most)...");
            try {
                finished.await(10, TimeUnit.MINUTES);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        try {
            Path level = server.resolve(checks.levelName());
            if (settings.backupWorld() && Files.isDirectory(level) && !install) {
                long size = UpdateChecks.treeSize(level);
                checks.space(List.of(new UpdateChecks.Need(bk.dir, size, "the world's backup")));
                step("Backing up the world (" + Commands.size(size) + ")");
                worldBackup(level, bk.dir.resolve("world.tar.gz"), size);
            }
            // The manifest once the world is copied: a backup stopped before it isn't one that a rollback would pick.
            bk.begin(server, oldOrNone(state), release.version);
            if (Files.isRegularFile(tool.resolve("state"))) Files.copy(tool.resolve("state"), bk.dir.resolve("state"));
            Runtime.getRuntime().addShutdownHook(hook);
            step("Updating");
            touched = true;
            if (p.neoforge) installNeoForge(bk, staging);
            for (String f : p.remove) {
                Files.createDirectories(bk.dir.resolve("mods"));
                bk.note("moved", f);
                Files.move(server.resolve("mods").resolve(f), bk.dir.resolve("mods").resolve(f), StandardCopyOption.REPLACE_EXISTING);
            }
            for (UpdateRelease.Mod m : p.get) {
                bk.note("added", m.file());
                Files.move(staging.resolve(m.file()), server.resolve("mods").resolve(m.file()), StandardCopyOption.REPLACE_EXISTING);
            }
            if (!p.get.isEmpty() || !p.remove.isEmpty()) {
                note("Mods: " + p.get.size() + " added or replaced, " + p.remove.size() + " taken out (kept in the backup).");
            }
            for (String path : p.removePacks) {
                Path saved = bk.dir.resolve("packfiles").resolve(path);
                Files.createDirectories(saved.getParent());
                bk.note("moved_file", path);
                Files.move(server.resolve(path), saved, StandardCopyOption.REPLACE_EXISTING);
            }
            for (UpdateRelease.PackFile f : p.getPacks) {
                Files.createDirectories(server.resolve(f.folder()));
                bk.note("added_file", f.path());
                Files.move(staging.resolve(f.path()), server.resolve(f.path()), StandardCopyOption.REPLACE_EXISTING);
            }
            if (!p.getPacks.isEmpty() || !p.removePacks.isEmpty()) {
                note("Gun packs: " + p.getPacks.size() + " added or replaced, " + p.removePacks.size() + " taken out (kept in the backup).");
            }
            // A pack folder is noted once the old one is safely in the backup: putting things back removes the live copy.
            for (String path : p.mirrors) {
                Path live = server.resolve(path);
                if (Files.exists(live)) {
                    Path saved = bk.dir.resolve("mirror").resolve(path);
                    Files.createDirectories(saved.getParent());
                    boolean moved;
                    try {
                        Files.move(live, saved);
                        moved = true;
                    } catch (IOException e) {
                        UpdateBackup.copyTree(live, saved);   // another drive: copied, and the live copy removed once noted
                        moved = false;
                    }
                    bk.note("mirror", path);
                    if (!moved) UpdateBackup.deleteTree(live);
                } else {
                    bk.note("mirror", path);
                }
                Files.createDirectories(live.getParent());
                UpdateBackup.copyTree(release.dir.resolve("pack").resolve("server-files").resolve(path), live);
                note("Replaced " + path);
            }
            setPackSettings(bk, p.settings);
            stampMotd(bk);
            finishRelease(bk, p);
        } catch (Update.Stop | IOException | RuntimeException e) {
            throw stopped(bk, touched, e);
        } finally {
            finished.countDown();
            try {
                Runtime.getRuntime().removeShutdownHook(hook);
            } catch (IllegalArgumentException | IllegalStateException ignored) {
                // never added, or the machine is stopping
            }
        }

        startFiles.write();
        UpdateBackup.prune(settings.backups(), server, bk, settings.keepBackups(), this::warn);
        if (atStart) {
            note("Done: " + release.name + " " + release.version + " is in; what it replaced is in " + bk.dir + ". The server starts now.");
            note("If the server doesn't start, " + rollbackHint() + " puts the previous files back.");
            return 0;
        }
        if (startAfter) {
            if (!game.startAndWatch()) {
                warn("Its window and logs" + (windows ? "\\" : "/") + "latest.log say why.");
                return 1;
            }
            return 0;
        }
        if (!install) {
            note("Done: " + release.name + " " + release.version + "; what it replaced is in " + bk.dir + ". The server wasn't"
                + " running, and " + startHint() + " starts it.");
            note("If the server doesn't start, " + rollbackHint() + " puts the previous files back.");
            if (control != null && !checks.serviceHasStartStep()) {
                note("The service has no step yet that puts an update in at its start: the installer of this release adds it, once,");
                note("run as root from a copy of the release unzipped as root: " + releasePage(release));
            } else {
                checks.serviceBackups();
            }
        }
        return 0;
    }

    /**
     * An update that stopped: what it changed is put back from its backup, or the backup goes when nothing had changed
     * yet. Gives the stop that ends the run.
     */
    private Update.Stop stopped(UpdateBackup bk, boolean touched, Exception e) throws IOException {
        String why = e.getMessage() == null ? e.toString() : e.getMessage();
        if (touched) {
            warn("The update stopped part-way (" + why + "). Putting the old files back.");
            bk.restore(server, this::warn);
        } else {
            warn("Something went wrong before any of the server's files changed (" + why + ").");
            quietly(() -> UpdateBackup.deleteTree(bk.dir));
        }
        if (atStart) {
            warn("The update to " + release.name + " " + release.version + " didn't go in. The server starts with the files"
                + " it had; the updater downloads the update again.");
        }
        return new Update.Stop(touched ? "the update didn't finish, and was undone. What it replaced is in " + bk.dir + "." : why);
    }

    /**
     * The mods, the pack's files and its settings already match this release: only the release's own files, the
     * versions in the server list's message and cosmiocraft/state change, also while the server runs (the game reads
     * none of them after its start). From another version this is an update like any other: what it replaces is kept
     * in a backup folder, without a copy of the world, which it doesn't touch, so that undoing the last update undoes
     * this one. Gives that backup, or null for a run on the version that is in, which keeps none.
     */
    UpdateBackup putInRelease(UpdateState state, UpdatePlan.Plan p) throws Update.Stop, IOException {
        String old = state.version();
        if (old == null || old.isEmpty() || old.equals(release.version)) {
            stampMotd(null);
            finishRelease(null, p);
            return null;
        }
        if (atStart) checks.backupsWritable();
        UpdateBackup bk = UpdateBackup.create(settings.backups(), server);
        boolean touched = false;
        try {
            bk.begin(server, old, release.version);
            Files.copy(tool.resolve("state"), bk.dir.resolve("state"));
            touched = true;
            stampMotd(bk);
            finishRelease(bk, p);
        } catch (IOException | RuntimeException e) {
            throw stopped(bk, touched, e);
        }
        UpdateBackup.prune(settings.backups(), server, bk, settings.keepBackups(), this::warn);
        return bk;
    }

    private static String oldOrNone(UpdateState s) {
        return s.version() == null || s.version().isEmpty() ? "none" : s.version();
    }

    /** A .tar.gz of the world folder, by the name the server knows it under; the game is stopped. */
    private void worldBackup(Path level, Path target, long size) throws IOException {
        Path part = target.resolveSibling(target.getFileName() + ".part");
        UpdateOutput.Meter meter = meter("");
        meter.start(size);
        try (OutputStream file = Files.newOutputStream(part);
             OutputStream gz = new java.util.zip.GZIPOutputStream(new java.io.BufferedOutputStream(file, 1 << 16), 1 << 16);
             Backups.Tar tar = new Backups.Tar(gz)) {
            tar.onBytes(meter::add);
            tar.addTree(server, level, Set.of());
        } catch (IOException | RuntimeException e) {
            meter.end("stopped");
            throw e;
        }
        Files.move(part, target);
        meter.end(target.getFileName() + ", " + Commands.size(Files.size(target)));
    }

    /** Installs NeoForge with its installer, keeping copies of the start files it replaces. */
    private void installNeoForge(UpdateBackup bk, Path staging) throws Update.Stop, IOException {
        for (String f : List.of("run.sh", "run.bat", "user_jvm_args.txt")) {
            Path live = server.resolve(f);
            if (Files.isRegularFile(live)) {
                Files.createDirectories(bk.dir.resolve("files"));
                Files.copy(live, bk.dir.resolve("files").resolve(f), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.COPY_ATTRIBUTES);
                bk.note("file", f);
            } else {
                bk.note("created", f);
            }
        }
        note("Installing NeoForge " + release.neoforge + " (a minute or two)...");
        String java = ProcessHandle.current().info().command().orElse("java");
        Path log = staging.resolve("neoforge.log");
        // On Windows, Java's launcher reads its command line in the system's ANSI code page, so a path with a character
        // outside it (a user name in another alphabet, for example) would reach the installer with "?" in its place.
        // The installer runs in staging: the paths are given relative to it there, with its temporary files in staging
        // too (the user's temporary folder has the user name in its path, and may be on another drive).
        String target = windows ? relative(staging, server) : server.toString();
        String temp = work.toString();
        if (windows) {
            Files.createDirectories(staging.resolve("neoforge-temp"));
            temp = "neoforge-temp";
        }
        int status = outside.run(List.of(java, "-Djava.io.tmpdir=" + temp, "-jar", "neoforge-installer.jar", "--installServer",
            target), staging, Map.of(), log);
        Path savedArgs = bk.dir.resolve("files").resolve("user_jvm_args.txt");
        if (Files.isRegularFile(savedArgs)) FileReplace.write(server.resolve("user_jvm_args.txt"), Files.readAllBytes(savedArgs));
        if (status != 0 || !Files.isRegularFile(neoforgeArgs())) {
            if (Files.isRegularFile(log)) {
                List<String> lines = Files.readAllLines(log, StandardCharsets.UTF_8);
                for (String l : lines.subList(Math.max(0, lines.size() - 20), lines.size())) err.println("     " + l);
            }
            throw new Update.Stop("NeoForge didn't install (exit status " + status + ").");
        }
        try (DirectoryStream<Path> s = Files.newDirectoryStream(server, "*.log")) {
            for (Path f : s) {
                if (f.getFileName().toString().contains("installer")) Files.deleteIfExists(f);
            }
        }
        note("NeoForge installed.");
    }

    /** A path as a program working in {@code from} reaches it: relative when it can be, else whole (another drive). */
    static String relative(Path from, Path to) {
        try {
            String r = from.toAbsolutePath().normalize().relativize(to.toAbsolutePath().normalize()).toString();
            return r.isEmpty() ? "." : r;
        } catch (IllegalArgumentException e) {
            return to.toString();
        }
    }

    /** Sets the pack's settings, keeping a copy of each file it changes in the backup (or noting that it made it). */
    private void setPackSettings(UpdateBackup bk, List<UpdateRelease.Setting> changes) throws IOException {
        Map<String, List<UpdateRelease.Setting>> byFile = new LinkedHashMap<>();
        for (UpdateRelease.Setting s : changes) byFile.computeIfAbsent(s.file(), f -> new ArrayList<>()).add(s);
        for (Map.Entry<String, List<UpdateRelease.Setting>> e : byFile.entrySet()) {
            String file = e.getKey();
            String shownFile = ConfigEdit.shown(file);
            Path live = server.resolve(shownFile);
            String text = ConfigEdit.read(live);
            if (text != null) {
                if (!bk.has("file", shownFile) && !bk.has("created", shownFile)) {
                    Path copy = bk.dir.resolve("files").resolve(shownFile);
                    Files.createDirectories(copy.getParent());
                    Files.copy(live, copy, StandardCopyOption.COPY_ATTRIBUTES);
                    bk.note("file", shownFile);
                }
            } else if (!bk.has("created", shownFile)) {
                bk.note("created", shownFile);
            }
            for (UpdateRelease.Setting s : e.getValue()) {
                try {
                    text = switch (s.kind()) {
                        case "toml" -> ConfigEdit.tomlSet(text, s.section(), s.key(), s.value());
                        case "json" -> ConfigEdit.jsonSet(text, s.path(), s.value(),
                            text != null && text.contains("\r\n") ? "\r\n" : "\n");
                        default -> ConfigEdit.lineSet(text, s.key(), s.separator(), s.value());
                    };
                } catch (ConfigEdit.JsonException ex) {
                    throw new IOException(shownFile + ": " + ex.getMessage(), ex);
                }
            }
            ConfigEdit.write(live, text);
            for (UpdateRelease.Setting s : e.getValue()) note("Setting: " + ConfigEdit.shown(s.why()));
        }
    }

    /**
     * The server list's message names the release where it names the pack, Minecraft or NeoForge with a version
     * ("CosmioCraft 1.2.3", "NeoForge 21.1.267"): those versions become this release's (MotdVersions). None is ever
     * added. Every other byte of server.properties stays as it was. The game reads the file when it starts, so a
     * running server shows it from its next start.
     */
    void stampMotd(UpdateBackup bk) throws IOException {
        Path props = server.resolve("server.properties");
        if (!Files.isRegularFile(props)) return;
        MotdVersions.Versions versions = new MotdVersions.Versions(release.name, release.version, release.minecraft, release.neoforge);
        String text = new String(Files.readAllBytes(props), StandardCharsets.ISO_8859_1);
        String[] lines = text.split("\n", -1);
        List<String> named = new ArrayList<>();
        boolean changed = false;
        for (int i = 0; i < lines.length; i++) {
            if (!lines[i].startsWith("motd=")) continue;
            String now = MotdVersions.stamp(lines[i], versions, named);
            if (!now.equals(lines[i])) {
                lines[i] = now;
                changed = true;
            }
        }
        if (!changed) return;
        if (bk != null && !bk.has("file", "server.properties")) {
            Files.createDirectories(bk.dir.resolve("files"));
            Files.copy(props, bk.dir.resolve("files").resolve("server.properties"), StandardCopyOption.REPLACE_EXISTING);
            bk.note("file", "server.properties");
        }
        // The file holds the RCON password: the new one is private until it has the old one's owner and permissions.
        FileReplace.write(props, String.join("\n", lines).getBytes(StandardCharsets.ISO_8859_1));
        note("Server list message: now names " + String.join(", ", named));
    }

    /** The release that was just applied becomes the server's current one, and cosmiocraft/state says so. */
    void finishRelease(UpdateBackup bk, UpdatePlan.Plan p) throws IOException {
        Path current = tool.resolve("release");
        if (UpdateBackup.samePath(release.dir, tool.resolve("incoming").resolve(release.name))
            || UpdateBackup.samePath(release.dir, pending.resolve(release.name))) {
            if (Files.exists(current)) {
                if (bk != null) {
                    bk.note("release", "yes");
                    UpdateBackup.moveTree(current, bk.dir.resolve("release"));
                } else {
                    UpdateBackup.deleteTree(current);
                }
            }
            // A copy: the one in incoming or pending goes at the end.
            UpdateBackup.copyTree(release.dir, current);
        }
        ByteArrayOutputStream s = new ByteArrayOutputStream();
        s.writeBytes(("version=" + release.version + "\nneoforge=" + release.neoforge + "\n").getBytes(StandardCharsets.UTF_8));
        for (String m : p.modNames) s.writeBytes(("mod=" + m + "\n").getBytes(StandardCharsets.UTF_8));
        for (String f : p.packPaths) s.writeBytes(("packfile=" + f + "\n").getBytes(StandardCharsets.UTF_8));
        for (String l : p.settingState) s.writeBytes((l + "\n").getBytes(StandardCharsets.ISO_8859_1));
        Path next = tool.resolve("state.new");
        Files.write(next, s.toByteArray());
        Files.move(next, tool.resolve("state"), StandardCopyOption.REPLACE_EXISTING);
    }
}
