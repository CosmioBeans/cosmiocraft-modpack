package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.UserPrincipal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The server updater: {@code java -jar dashboard.jar update}, which update.sh (Linux and macOS) and update.ps1
 * (Windows) run after finding Java. One program for every system, in place of the two scripts that did this in older
 * releases.
 *
 * <pre>
 *   update --server DIR --release DIR    update to the newest release (while the server runs: at its next start)
 *          [--check]                     show what an update would change, and change nothing
 *          [--version X.Y.Z]             update, or go back, to that release
 *          [--yes]                       don't ask anything (for timers and scripts)
 *          [--rollback]                  undo the last update
 *          [--from FILE]                 use a release .tar.gz or .zip that is already on this machine
 * </pre>
 *
 * --release names the release folder the script came from (cosmiocraft/release, or one in cosmiocraft/incoming or
 * cosmiocraft/pending). Internal options: --apply (bring the server in line with that release), --install (the first
 * apply, from an installer), --have-lock (the caller holds cosmiocraft/lock), --at-start (from start.sh, start.bat or
 * the service's start step: put a waiting update in), --start-after (start the server afterwards and watch it start).
 *
 * <p>An update never stops or starts the server. It downloads the release and every changed mod and gun pack and
 * checks each file's checksum. When the server is stopped, it puts the new files in right away. When the server is
 * running, the files wait in cosmiocraft/pending and go in at the server's next start, before the game starts.
 * Either way, everything an update replaces (and a copy of the world) is kept in a backup folder (see {@link
 * UpdateBackup}), and an update that fails part-way is undone. Mods and gun packs the server's owner added are left
 * alone, as are settings the owner changed.
 *
 * <p>A release is applied by its own updater: a download is unpacked into cosmiocraft/incoming and that release's
 * update.sh or update.ps1 runs with --apply, whatever its version, so going back to an older release runs that
 * release's own scripts.
 *
 * <p>The work is in parts, one class each, which share what this class finds first ({@link UpdatePart}):
 * {@link UpdateFetch} gets another release and hands over to its updater; {@link UpdateApply} says what this release
 * changes ({@link UpdatePlan}), downloads it, and puts it in now ({@link UpdateFiles}) or leaves it for the server's
 * next start; {@link UpdateChecks} holds what is made sure of before anything changes; {@link UpdateStartFiles}
 * writes start.sh and start.bat; {@link UpdateServer} stops, starts and watches the game; {@link UpdateRollback}
 * undoes an update. {@link UpdateOutput} is what the updater says and asks, and {@link UpdateOutside} what it needs
 * from the machine and the network: {@link UpdateLive} is the real one, and the tests have their own.
 */
final class Update {
    /** Stops the update: the message follows "STOPPED: ", and the exit status is 1. */
    static final class Stop extends Exception {
        Stop(String message) {
            super(message);
        }
    }

    /** settings.conf: how the server is stopped and started, and the update backups. */
    record Settings(String stopCommand, String startCommand, String consoleCommand, int warnSeconds, Path backups,
                    int keepBackups, boolean backupWorld, int startTimeout) {}

    // ---- options ------------------------------------------------------------------------------------------------

    Path serverOption;
    Path releaseOption;
    Path from;
    String version;
    boolean check;
    boolean yes;
    boolean rollback;
    boolean apply;
    boolean install;
    boolean haveLock;
    boolean atStart;
    boolean startAfter;

    // ---- the run ------------------------------------------------------------------------------------------------

    final UpdateOutside outside;
    final UpdateOutput output;
    final PrintStream out;
    final PrintStream err;
    final boolean windows;
    final Map<String, String> env;
    /** The keys a downloaded release must be signed with: this release's own. The tests set theirs. */
    ReleaseKeys keys = ReleaseKeys.bundled();

    Path server;
    Path tool;
    Path pending;
    Settings settings;
    UpdateRelease release;
    String control;
    String service;
    Path work;

    Update(UpdateOutside outside, InputStream in, PrintStream out, PrintStream err, boolean windows, Map<String, String> env) {
        this.outside = outside;
        this.output = new UpdateOutput(in, out, err, env);
        this.out = out;
        this.err = err;
        this.windows = windows;
        this.env = env;
    }

    static final String USAGE = """
        Updates a CosmioCraft server. Run it through update.sh (update.bat on Windows) in the server folder.

          update --server DIR --release DIR [--check] [--yes] [--version X.Y.Z] [--rollback] [--from FILE]""";

    /** The command line: java -jar dashboard.jar update ... */
    static int main(List<String> args) {
        Update u = new Update(new UpdateLive(), System.in, System.out, System.err, Machine.WINDOWS,
            System.getenv());
        try {
            if (!u.options(args)) return 0;
        } catch (Stop e) {
            System.err.println(e.getMessage() + "\n\n" + USAGE);
            return 2;
        }
        return u.run();
    }

    /** Reads the options; false for --help (printed). */
    boolean options(List<String> args) throws Stop {
        for (int i = 0; i < args.size(); i++) {
            String a = args.get(i);
            String next = i + 1 < args.size() ? args.get(i + 1) : null;
            switch (a) {
                case "--server", "--server-dir" -> {
                    serverOption = Path.of(need(a, next));
                    i++;
                }
                case "--release" -> {
                    releaseOption = Path.of(need(a, next));
                    i++;
                }
                case "--from" -> {
                    from = Path.of(need(a, next)).toAbsolutePath();
                    i++;
                }
                case "--version" -> {
                    String v = need(a, next).strip();
                    i++;
                    version = v.startsWith("v") ? v.substring(1) : v;
                    if (!version.matches("[0-9A-Za-z.+-]{1,40}")) throw new Stop("--version needs a version such as 1.2.0.");
                }
                case "--check" -> check = true;
                case "--yes", "-y" -> yes = true;
                case "--rollback" -> rollback = true;
                case "--apply" -> apply = true;
                case "--install" -> install = true;
                case "--have-lock" -> haveLock = true;
                case "--at-start" -> atStart = true;
                case "--start-after" -> startAfter = true;
                case "--help", "-h" -> {
                    out.println(USAGE);
                    return false;
                }
                default -> throw new Stop("Unknown option " + a + ".");
            }
        }
        if (serverOption == null || releaseOption == null) throw new Stop("update needs --server and --release.");
        return true;
    }

    private static String need(String option, String value) throws Stop {
        if (value == null || value.startsWith("--")) throw new Stop("Option " + option + " needs a value.");
        return value;
    }

    /** Runs the update; returns the exit status. */
    int run() {
        UpdateLock lock = null;
        boolean ownLock = false;
        boolean locked = false;
        boolean oneTry = false;
        try {
            prepare();
            if (atStart) {
                if (!Files.exists(pending.resolve("ready"))) return 0;
                if (!UpdateBackup.samePath(release.dir, pending.resolve(release.name))) {
                    throw new Stop("only the update that waits in cosmiocraft/pending goes in at the start.");
                }
                if (outside.serverRunning(server)) {
                    throw new Stop("the server is already running. The downloaded update waits for its next start.");
                }
                apply = true;
                yes = true;
            }
            // Only one update at a time. The dashboard starts, stops and backs up nothing while the lock is there.
            lock = new UpdateLock(server);
            long me = ProcessHandle.current().pid();
            if (haveLock) {
                // Released by whoever took it, unless that was this same process (a script that ran this with exec).
                Long holder = lock.holder();
                ownLock = holder != null && holder == me;
            } else {
                Long before = lock.holder();
                UpdateLock.Taken t = lock.take();
                if (t == UpdateLock.Taken.BUSY) {
                    if (atStart) throw new Stop("another update is running, so the server starts without the downloaded update.");
                    throw new Stop("another update is running. (If one was interrupted and this message stays, remove the folder "
                        + tool.resolve("lock") + " and run this again.)");
                }
                ownLock = true;
                if (t == UpdateLock.Taken.TAKEN_OVER) {
                    output.warn("Took over the lock of an update that was stopped part-way (process " + before + " is gone).");
                }
            }
            locked = true;
            oneTry = atStart;
            // At the start, a system service may keep the temporary folder read-only: the work folder is in the
            // server's own cosmiocraft folder then.
            work = atStart ? Files.createTempDirectory(tool, "work.") : Files.createTempDirectory(TEMP_PREFIX);
            removeLeftWork(tool, work);
            if (rollback) return new UpdateRollback(this).rollback();
            if (!apply) {
                Integer handedOver = new UpdateFetch(this).fetch();
                if (handedOver != null) return handedOver;
            }
            return new UpdateApply(this).applyRelease();
        } catch (Stop e) {
            output.stopped(e.getMessage());
            return 1;
        } catch (IOException | RuntimeException e) {
            output.stopped(e.getMessage() == null ? e.toString() : e.getMessage());
            return 1;
        } finally {
            // Without the lock, these folders belong to the update that holds it.
            if (locked) {
                UpdatePart.quietly(() -> UpdateBackup.deleteTree(tool.resolve("staging")));
                // incoming: the release this update came with (copied to cosmiocraft/release)
                UpdatePart.quietly(() -> UpdateBackup.deleteTree(tool.resolve("incoming")));
                // A downloaded update gets one try at the start: if it didn't go in, it doesn't hold up every start
                // after this one.
                if (oneTry) UpdatePart.quietly(() -> new UpdateServer(this).clearPending());
            }
            if (work != null) UpdatePart.quietly(() -> UpdateBackup.deleteTree(work));
            if (ownLock) lock.drop();
        }
    }

    /** The work folder's name in the system's temporary folder, which other servers' updates share. */
    static final String TEMP_PREFIX = "cosmiocraft-update-";

    /**
     * Removes the work folders that runs which were killed left behind, of this account only (the owner of this
     * run's own work folder): this server's in its cosmiocraft folder at once, since this run holds the lock, and
     * those in the temporary folder, which other servers' updates may be using, once a day old.
     */
    static void removeLeftWork(Path tool, Path work) {
        UserPrincipal owner;
        try {
            owner = Files.getOwner(work, LinkOption.NOFOLLOW_LINKS);
        } catch (IOException | RuntimeException e) {
            return;
        }
        removeLeft(tool, "work.*", work, owner, Long.MAX_VALUE);
        Path temp = work.getParent();
        if (temp != null && !temp.equals(tool)) {
            removeLeft(temp, TEMP_PREFIX + "*", work, owner, System.currentTimeMillis() - 24L * 3_600_000);
        }
    }

    private static void removeLeft(Path folder, String glob, Path keep, UserPrincipal owner,
                                   long olderThan) {
        try (DirectoryStream<Path> found = Files.newDirectoryStream(folder, glob)) {
            for (Path p : found) {
                if (p.equals(keep) || !Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) continue;
                if (!owner.equals(Files.getOwner(p, LinkOption.NOFOLLOW_LINKS))) continue;
                if (Files.getLastModifiedTime(p, LinkOption.NOFOLLOW_LINKS).toMillis() >= olderThan) continue;
                UpdatePart.quietly(() -> UpdateBackup.deleteTree(p));
            }
        } catch (IOException | RuntimeException ignored) {
            // a folder that can't be listed keeps what it has
        }
    }

    /** The server folder, its settings and the release this updater came with. */
    void prepare() throws Stop, IOException {
        if (!Files.isDirectory(serverOption)) throw new Stop("there's no folder " + serverOption + ".");
        server = serverOption.toRealPath();
        tool = server.resolve("cosmiocraft");
        if (!Files.isDirectory(tool)) {
            throw new Stop(server + " has no cosmiocraft folder. Install the server with "
                + (windows ? "update.ps1 -Install" : "install.sh") + " first.");
        }
        // Root never runs the updater in a folder that another account owns: that account can change these very files.
        if (!windows && "root".equals(System.getProperty("user.name"))) {
            String owner = Files.getOwner(server).getName();
            if (!owner.equals("root")) {
                throw new Stop(server + " belongs to " + owner + ", so run this as " + owner + ", not as root.\n"
                    + "   With a system service made by install.sh, run /usr/local/sbin/<service>-update as root instead: it\n"
                    + "   runs the update as " + owner + " and only stops and starts the service itself.");
            }
        }
        settings = loadSettings(tool.resolve("settings.conf"), server);
        // Under <service>-update (made by install.sh), the update runs as the server's account and asks that command,
        // which runs as root, to stop or start the service: one "stop" or "start" line in COSMIOCRAFT_CONTROL/request,
        // answered with the exit status in COSMIOCRAFT_CONTROL/reply.
        control = env.get("COSMIOCRAFT_CONTROL");
        if (control != null && control.isBlank()) control = null;
        service = env.getOrDefault("COSMIOCRAFT_SERVICE", "the service");
        release = UpdateRelease.read(releaseOption.toAbsolutePath().normalize());
        pending = tool.resolve("pending");
        if (startAfter && settings.startCommand().isEmpty()) {
            settings = new Settings(settings.stopCommand(), UpdateStartFiles.windowsStartCommand(release.name, server),
                settings.consoleCommand(), settings.warnSeconds(), settings.backups(), settings.keepBackups(),
                settings.backupWorld(), settings.startTimeout());
        }
    }

    static final List<String> SETTING_NAMES = List.of("STOP_COMMAND", "START_COMMAND", "CONSOLE_COMMAND", "WARN_SECONDS",
        "BACKUP_DIR", "KEEP_BACKUPS", "BACKUP_WORLD", "START_TIMEOUT");

    /** settings.conf, with its defaults; a value that can't be used stops the update. */
    Settings loadSettings(Path file, Path serverDir) throws Stop, IOException {
        Map<String, String> s = new LinkedHashMap<>();
        s.put("STOP_COMMAND", "");
        s.put("START_COMMAND", "");
        s.put("CONSOLE_COMMAND", "");
        s.put("WARN_SECONDS", "60");
        s.put("BACKUP_DIR", "cosmiocraft/backups");
        s.put("KEEP_BACKUPS", "3");
        s.put("BACKUP_WORLD", "yes");
        s.put("START_TIMEOUT", "900");
        if (Files.isRegularFile(file)) {
            for (String raw : new ConfigEdit.Lines(Files.readString(file, StandardCharsets.UTF_8)).lines) {
                String line = raw.strip();
                if (line.isEmpty() || line.startsWith("#")) continue;
                int eq = line.indexOf('=');
                if (eq < 1) continue;
                String key = line.substring(0, eq).strip();
                if (SETTING_NAMES.contains(key)) s.put(key, line.substring(eq + 1).strip());
                else output.warn("settings.conf: unknown setting '" + key + "' (ignored).");
            }
        }
        int[] numbers = new int[3];
        String[] numberNames = {"WARN_SECONDS", "KEEP_BACKUPS", "START_TIMEOUT"};
        for (int i = 0; i < 3; i++) {
            String v = s.get(numberNames[i]);
            if (!v.matches("[0-9]{1,9}")) throw new Stop("settings.conf: " + numberNames[i] + " must be a whole number (it is '" + v + "').");
            numbers[i] = Integer.parseInt(v);
        }
        // An update that doesn't start is undone from its own backup, so that one is always kept.
        if (numbers[1] < 1) throw new Stop("settings.conf: KEEP_BACKUPS must be 1 or more: the newest backup is what a rollback uses.");
        String world = s.get("BACKUP_WORLD").toLowerCase(Locale.ROOT);
        if (!world.equals("yes") && !world.equals("no")) {
            throw new Stop("settings.conf: BACKUP_WORLD must be yes or no (it is '" + s.get("BACKUP_WORLD") + "').");
        }
        String dir = s.get("BACKUP_DIR");
        if (dir.isEmpty()) throw new Stop("settings.conf: BACKUP_DIR is empty.");
        Path backups = Path.of(dir);
        if (!backups.isAbsolute()) backups = serverDir.resolve(dir);
        return new Settings(s.get("STOP_COMMAND"), s.get("START_COMMAND"), s.get("CONSOLE_COMMAND"), numbers[0],
            backups.normalize(), numbers[1], world.equals("yes"), numbers[2]);
    }
}
