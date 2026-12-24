package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

/**
 * One part of the updater's work. The parts of a run work on the same things, which {@link Update} finds before it
 * makes them: the server folder, the release this updater came with, settings.conf, the options, the machine and the
 * output. A part is made once the run has its work folder, and none of these change after that.
 */
abstract class UpdatePart {
    final UpdateOutside outside;
    final UpdateOutput output;
    final PrintStream err;
    final boolean windows;
    final Map<String, String> env;
    final ReleaseKeys keys;

    /** The server folder, its cosmiocraft folder, the folder of an update that waits, and this run's work folder. */
    final Path server;
    final Path tool;
    final Path pending;
    final Path work;
    final Update.Settings settings;
    /** The release this updater came with. */
    final UpdateRelease release;
    /** Under a service's update command: the folder of its control pipes (else null), and the service's name. */
    final String control;
    final String service;

    // The options, as the run settled them.
    final Path from;
    final String version;
    final boolean check;
    final boolean yes;
    final boolean install;
    final boolean atStart;
    final boolean startAfter;

    UpdatePart(Update run) {
        outside = run.outside;
        output = run.output;
        err = run.err;
        windows = run.windows;
        env = run.env;
        keys = run.keys;
        server = run.server;
        tool = run.tool;
        pending = run.pending;
        work = run.work;
        settings = run.settings;
        release = run.release;
        control = run.control;
        service = run.service;
        from = run.from;
        version = run.version;
        check = run.check;
        yes = run.yes;
        install = run.install;
        atStart = run.atStart;
        startAfter = run.startAfter;
    }

    void step(String text) {
        output.step(text);
    }

    void note(String text) {
        output.note(text);
    }

    void warn(String text) {
        output.warn(text);
    }

    boolean ask(String question, boolean yesByDefault) throws Update.Stop, IOException {
        return output.ask(question, yesByDefault);
    }

    UpdateOutput.Meter meter(String label) {
        return output.meter(label);
    }

    /** How the server is started again, in messages. */
    String startHint() {
        if (windows) return "start.bat";
        return control != null ? "systemctl start " + service : "./start.sh";
    }

    String rollbackHint() {
        return windows ? "update.bat -Rollback" : "an update with --rollback";
    }

    String versionOption(String v) {
        return windows ? "-Version " + v : "--version " + v;
    }

    /** NeoForge's start arguments for this system, which its installer writes: they say NeoForge is in. */
    Path neoforgeArgs() {
        return server.resolve("libraries").resolve("net").resolve("neoforged").resolve("neoforge").resolve(release.neoforge)
            .resolve(windows ? "win_args.txt" : "unix_args.txt");
    }

    /**
     * The release's page, where root downloads its own copy of the installer: root never runs a script from the server
     * folder, which belongs to the server's account (install.sh refuses to).
     */
    static String releasePage(UpdateRelease release) {
        return "https://github.com/" + release.repository + "/releases/tag/v" + release.version;
    }

    /** Downloads and checks one file, with a meter; {@code size} is what the release lists, or 0. */
    void fetchFile(String url, Path target, String algorithm, String hex, long size, String label) throws Update.Stop {
        UpdateOutput.Meter meter = meter(label);
        try {
            outside.download(url, target, algorithm, hex, size, meter);
        } catch (UpdateOutside.TooLarge e) {
            meter.end("not downloaded");
            throw new Update.Stop("couldn't download " + url + " (" + e.getMessage() + "). Nothing was changed.");
        } catch (IOException e) {
            meter.end("not downloaded");
            throw new Update.Stop("couldn't download " + url + " (" + e.getMessage() + "). Nothing was changed. Check the internet"
                + " connection and run this again.");
        }
        long got = 0;
        try {
            got = Files.size(target);
        } catch (IOException e) {
            got = 0;
        }
        meter.end(Commands.size(got));
    }

    /** Something to tidy up, which may fail: see {@link #quietly}. */
    interface Step {
        void run() throws IOException;
    }

    /** Runs a step that only tidies up, and goes on when it fails. */
    static void quietly(Step s) {
        try {
            s.run();
        } catch (IOException | RuntimeException ignored) {
            // what is left over doesn't change the outcome
        }
    }

    /** Waits; an interrupt ends the wait, and stays set for the caller. */
    static void pause(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
