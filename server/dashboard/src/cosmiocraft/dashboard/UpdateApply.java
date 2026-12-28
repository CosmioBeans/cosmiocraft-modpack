package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Brings the server in line with this release. It says what changes ({@link UpdatePlan}), downloads and checks every
 * file the change needs, and then either puts the update in ({@link UpdateFiles}) or, while the server runs, leaves it
 * in cosmiocraft/pending for the server's next start. A release that changes none of the server's files goes in at
 * once, with a backup of the release files it replaces.
 */
final class UpdateApply extends UpdatePart {
    private final UpdatePlan plans;
    private final UpdateChecks checks;
    private final UpdateFiles files;
    private final UpdateStartFiles startFiles;
    private final UpdateServer game;

    UpdateApply(Update run) {
        super(run);
        plans = new UpdatePlan(run);
        checks = new UpdateChecks(run);
        files = new UpdateFiles(run);
        startFiles = new UpdateStartFiles(run);
        game = new UpdateServer(run);
    }

    private static long megabytes(long bytes) {
        return (bytes + 1_048_575) / 1_048_576;
    }

    /**
     * Applies the release that was read, and returns the exit code. It plans what changes and shows the plan (or writes
     * it for the dashboard), asks where somebody is there to answer, and downloads and checks every file before
     * anything changes. Then the update goes in now (at an install, at the server's start, or while it is stopped) or
     * waits for the server's next start: a running server is never stopped for an update.
     */
    int applyRelease() throws Update.Stop, IOException {
        UpdateState state = UpdateState.read(tool.resolve("state"));
        String oldVersion = state.version();
        step(oldVersion != null && !oldVersion.isEmpty() && !oldVersion.equals(release.version)
            ? release.name + " " + oldVersion + " -> " + release.version : release.name + " " + release.version);
        note("Server folder: " + server);
        Files.createDirectories(server.resolve("mods"));
        UpdatePlan.Plan p = plans.plan(state);

        note("Mods: " + p.keep + " up to date, " + p.get.size() + " to add or replace (" + megabytes(p.bytes) + " MB), "
            + p.remove.size() + " to take out.");
        if (p.packKeep + p.getPacks.size() + p.removePacks.size() > 0) {
            note("Gun packs: " + p.packKeep + " up to date, " + p.getPacks.size() + " to add or replace ("
                + megabytes(p.packBytes) + " MB), " + p.removePacks.size() + " to take out.");
        }
        if (!p.mirrors.isEmpty()) note("Pack files to replace: " + String.join(" ", p.mirrors));
        if (!p.settings.isEmpty()) {
            List<String> names = new ArrayList<>();
            for (UpdateRelease.Setting s : p.settings) names.add(ConfigEdit.shown(s.name()) + " in " + ConfigEdit.shown(s.file()));
            note("Settings to change: " + String.join("; ", names));
        }
        if (p.neoforge) note("NeoForge " + release.neoforge + " to install.");
        if (!p.theirs.isEmpty()) {
            note("Not part of the pack, left in place:");
            for (String f : p.theirs) note("  " + f);
        }
        // The dashboard's Server page shows the plan before an update, and names the file to write it to.
        String report = env.get(UpdateReport.ENV);
        if (report != null && !report.isBlank()) quietly(() -> UpdateReport.write(Path.of(report), release, oldVersion, p));

        if (p.nothing()) {
            UpdateBackup kept = null;
            if (!check) {
                kept = files.putInRelease(state, p);
                game.clearPending();
                startFiles.write();
            }
            note("Nothing to change: the server already matches " + release.name + " " + release.version + ".");
            if (kept != null) {
                note("The release's own files and the version are " + release.version + "'s now. What they replaced is in " + kept.dir + ";");
                note(rollbackHint() + " puts it back.");
            }
            return 0;
        }
        if (check) {
            for (UpdateRelease.Mod m : p.get) note("+ " + m.file());
            for (String f : p.remove) note("- " + f);
            for (UpdateRelease.PackFile f : p.getPacks) note("+ " + f.path());
            for (String f : p.removePacks) note("- " + f);
            String waiting = game.pendingVersion();
            if (waiting != null) note(release.name + " " + waiting + " is downloaded already, and goes in at the server's next start.");
            note("Check only: nothing was changed.");
            return 0;
        }

        // The server is never stopped for an update. While it runs, the update waits for its next start; at the start
        // itself, at the install, and while the server is stopped, it goes in now. On Windows the game locks
        // session.lock only once its world has loaded, and Java can't read another program's command line: while the
        // game starts, the log it holds open says it runs. (A log that another program holds open makes the update
        // wait for the next start as well, which does no harm.)
        boolean later = !atStart && !install
            && (outside.serverRunning(server) || game.heldOpen(server.resolve("logs").resolve("latest.log")));
        if (later && control != null && !checks.serviceHasStartStep()) {
            throw new Update.Stop("the service " + service + " is running, and it has no step yet that puts an update in at its start\n"
                + "   (the installer of " + release.name + " 1.3.0 and later adds it). Nothing was changed. To update it now: stop\n"
                + "   the service (systemctl stop " + service + "), run this again, run the installer of the new release once as\n"
                + "   root from a copy of the release unzipped as root (" + releasePage(release) + "), and start the service.");
        }
        if (!yes && !install) {
            String q = later ? "The server is running: download the update now, to go in at the server's next start?"
                : "Update the server now?";
            if (!ask(q, true)) throw new Update.Stop("nothing was changed.");
        }

        // Every file is downloaded and checked before anything changes: into pending/next for an update that waits (it
        // becomes pending/files once complete), or into staging for one that goes in now. What an earlier download left
        // in pending/files is used when it is the right file.
        Path dl = later ? pending.resolve("next") : tool.resolve("staging");
        if (later) Files.deleteIfExists(pending.resolve("ready"));
        UpdateBackup.deleteTree(dl);
        Files.createDirectories(dl);
        // The room the downloads and the world's backup take, checked before the first download. One that waits for
        // the server's start backs the world up then, and checks again.
        long downloads = p.neoforge ? UpdateOutside.MAX_UNLISTED : 0;
        for (UpdateRelease.Mod m : p.get) if (!Files.exists(pending.resolve("files").resolve(m.file()))) downloads += m.size();
        for (UpdateRelease.PackFile f : p.getPacks) if (!Files.exists(pending.resolve("files").resolve(f.path()))) downloads += f.size();
        List<UpdateChecks.Need> needs = new ArrayList<>();
        needs.add(new UpdateChecks.Need(dl, downloads, "the downloads"));
        Path level = server.resolve(checks.levelName());
        if (!later && !install && settings.backupWorld() && Files.isDirectory(level)) {
            needs.add(new UpdateChecks.Need(settings.backups(), UpdateChecks.treeSize(level), "the world's backup"));
        }
        checks.space(needs);
        if (!p.get.isEmpty()) {
            long missing = p.get.stream().filter(m -> !Files.exists(pending.resolve("files").resolve(m.file()))).count();
            if (missing > 0) step("Downloading " + missing + (missing == 1 ? " mod" : " mods"));
            int n = 0;
            for (UpdateRelease.Mod m : p.get) {
                n++;
                getFile(m.url(), m.file(), dl, "SHA-512", m.sha512(), m.size(), "[" + n + "/" + p.get.size() + "] " + m.name());
            }
        }
        if (!p.getPacks.isEmpty()) {
            long missing = p.getPacks.stream().filter(f -> !Files.exists(pending.resolve("files").resolve(f.path()))).count();
            if (missing > 0) step("Downloading " + missing + (missing == 1 ? " gun pack" : " gun packs"));
            int n = 0;
            for (UpdateRelease.PackFile f : p.getPacks) {
                n++;
                Files.createDirectories(dl.resolve(f.folder()));
                getFile(f.url(), f.path(), dl, "SHA-512", f.sha512(), f.size(), "[" + n + "/" + p.getPacks.size() + "] " + f.name());
            }
        }
        if (p.neoforge) {
            if (Runtime.version().feature() < release.serverJava) {
                throw new Update.Stop("NeoForge needs Java " + release.serverJava + " or newer, and this is Java "
                    + Runtime.version().feature() + ". Install it (Eclipse Temurin from adoptium.net, for example) and run this again.");
            }
            if (!release.allowed(release.neoforgeUrl)) {
                throw new Update.Stop("this release downloads NeoForge from a site the pack doesn't use: " + release.neoforgeUrl);
            }
            getFile(release.neoforgeUrl, "neoforge-installer.jar", dl, "SHA-256", release.neoforgeSha256, 0,
                "NeoForge " + release.neoforge + " installer");
        }

        if (later) return waitForStart(oldVersion, dl);
        // Started by hand while the files downloaded: nothing goes in under a running game.
        if (!atStart && !install
            && (outside.serverRunning(server) || game.heldOpen(server.resolve("logs").resolve("latest.log")))) {
            throw new Update.Stop("the server was started while the update downloaded. Nothing was changed: run this again, and the\n"
                + "   update waits for the server's next start.");
        }

        // Whatever waited in pending/files is in staging now, and the update that waited is this one or one this
        // replaces. At the start, this release itself is still in pending: it moves to cosmiocraft/release once the
        // update is in.
        if (atStart) Files.deleteIfExists(pending.resolve("ready"));
        else game.clearPending();
        if (control != null) quietly(() -> game.serverCommand("stop"));   // a service waiting to restart after a crash stays stopped
        return files.putIn(state, p);
    }

    /** Puts a file this update needs in dl/name: what an earlier download left in pending/files, or a new download. */
    private void getFile(String url, String name, Path dl, String algorithm, String hex, long size, String label)
            throws Update.Stop, IOException {
        Path target = dl.resolve(name);
        Path earlier = pending.resolve("files").resolve(name);
        if (Files.isRegularFile(earlier) && hex.equalsIgnoreCase(UpdatePlan.hash(earlier, algorithm))) {
            Files.move(earlier, target, StandardCopyOption.REPLACE_EXISTING);
            return;
        }
        fetchFile(url, target, algorithm, hex, size, label);
    }

    /** The server runs: the update waits in cosmiocraft/pending for the server's next start. */
    private int waitForStart(String oldVersion, Path dl) throws IOException {
        Path copy = pending.resolve(release.name);
        if (!UpdateBackup.samePath(release.dir, copy)) {
            UpdateBackup.deleteTree(copy);
            UpdateBackup.copyTree(release.dir, copy);
        }
        UpdateBackup.deleteTree(pending.resolve("files"));
        Files.move(dl, pending.resolve("files"));
        Files.writeString(pending.resolve("ready"), "version=" + release.version + "\nfrom=" + (oldVersion == null ? "" : oldVersion)
            + "\nsince=" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")) + "\n", StandardCharsets.UTF_8);
        startFiles.write();
        step("Ready for the next start");
        note(release.name + " " + release.version + " is downloaded and checked, and the server keeps running. The update goes in at the");
        if (windows) {
            note("server's next start with start.bat, before the game starts. The dashboard starts and restarts it with start.bat.");
            if (!settings.startCommand().isEmpty() && !settings.startCommand().toLowerCase(Locale.ROOT).contains("start.bat")) {
                warn("START_COMMAND in settings.conf doesn't run start.bat, so a start with it doesn't put the update in.");
            }
        } else if (control != null) {
            note("service's next start, before the game starts: systemctl restart " + service + ", or the dashboard's restart.");
            checks.serviceBackups();
        } else {
            note("server's next start with ./start.sh, before the game starts.");
            if (!settings.startCommand().isEmpty() && !settings.startCommand().contains("start.sh")) {
                warn("START_COMMAND in settings.conf doesn't run start.sh, so a start with it doesn't put the update in.");
            }
        }
        return 0;
    }
}
