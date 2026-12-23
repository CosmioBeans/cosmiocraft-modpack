package cosmiocraft.dashboard;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.PrintStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.nio.file.attribute.UserPrincipal;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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
 */
final class Update {
    /** Stops the update: the message follows "STOPPED: ", and the exit status is 1. */
    static final class Stop extends Exception {
        Stop(String message) {
            super(message);
        }
    }

    /** What the update needs from the machine and the network; the tests give it their own. */
    interface Outside {
        /**
         * Downloads to the file (through a .part file beside it) and checks it: three tries, then an IOException. Each
         * try starts the meter again with the file's size (0 when unknown) and adds what arrives. {@code size} is what
         * the release lists, or 0 when it lists none: a download that grows past it (or past {@link #MAX_UNLISTED})
         * stops at once, before it can fill the disk.
         */
        void download(String url, Path file, String algorithm, String hex, long size, Meter meter) throws IOException;

        /** The free space on the disk that holds the folder, for this program. */
        long freeSpace(Path folder) throws IOException;

        /** The pack's newest release on GitHub: its tag. */
        String latestTag(String repository) throws IOException;

        /** A small text file, such as a release's SHA256SUMS. */
        String text(String url) throws IOException;

        /** Whether the game runs in this server folder. */
        boolean serverRunning(Path server);

        /** Runs a program in a folder, with output to a file (null: to this console), and returns its exit status. */
        int run(List<String> command, Path folder, Map<String, String> env, Path output) throws IOException;
    }

    /** settings.conf: how the server is stopped and started, and the update backups. */
    record Settings(String stopCommand, String startCommand, String consoleCommand, int warnSeconds, Path backups,
                    int keepBackups, boolean backupWorld, int startTimeout) {}

    /** What the server got from its last update: cosmiocraft/state. Setting values are in ConfigEdit's form. */
    record State(String version, String neoforge, List<String> mods, List<String> packFiles, Map<String, String> settings) {
        static State read(Path file) throws IOException {
            if (!Files.isRegularFile(file)) return new State(null, null, List.of(), List.of(), Map.of());
            byte[] raw = Files.readAllBytes(file);
            String version = null;
            String neoforge = null;
            List<String> mods = new ArrayList<>();
            List<String> packs = new ArrayList<>();
            for (String l : new ConfigEdit.Lines(new String(raw, StandardCharsets.UTF_8)).lines) {
                if (l.startsWith("version=") && version == null) version = l.substring(8).strip();
                else if (l.startsWith("neoforge=") && neoforge == null) neoforge = l.substring(9).strip();
                else if (l.startsWith("mod=")) mods.add(l.substring(4));
                else if (l.startsWith("packfile=")) packs.add(l.substring(9));
            }
            Map<String, String> settings = new LinkedHashMap<>();
            for (String l : new ConfigEdit.Lines(new String(raw, StandardCharsets.ISO_8859_1)).lines) {
                if (!l.startsWith("setting=")) continue;
                int tab = l.indexOf('\t');
                if (tab > 8) settings.putIfAbsent(l.substring(8, tab), l.substring(tab + 1));
            }
            return new State(version, neoforge, mods, packs, settings);
        }
    }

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

    final Outside outside;
    final InputStream in;
    final PrintStream out;
    final PrintStream err;
    final boolean windows;
    final Map<String, String> env;
    /** The terminal's width when the output goes to one (update.sh and update.ps1 say so), else 0. */
    final int terminal;
    /** Whether the terminal shows colors: update.sh and update.ps1 say so, and never with NO_COLOR set. */
    final boolean color;
    private BufferedReader answers;

    Path server;
    Path tool;
    Path pending;
    Settings settings;
    UpdateRelease release;
    String control;
    String service;
    Path work;

    Update(Outside outside, InputStream in, PrintStream out, PrintStream err, boolean windows, Map<String, String> env) {
        this.outside = outside;
        this.in = in;
        this.out = out;
        this.err = err;
        this.windows = windows;
        this.env = env;
        int width = 0;
        try {
            width = Integer.parseInt(env.getOrDefault("COSMIOCRAFT_TERMINAL", "0").strip());
        } catch (NumberFormatException e) {
            width = 0;
        }
        this.terminal = width <= 0 ? 0 : Math.max(40, width);
        this.color = terminal > 0 && "1".equals(env.get("COSMIOCRAFT_COLOR"));
    }

    static final String USAGE = """
        Updates a CosmioCraft server. Run it through update.sh (update.bat on Windows) in the server folder.

          update --server DIR --release DIR [--check] [--yes] [--version X.Y.Z] [--rollback] [--from FILE]""";

    /** The command line: java -jar dashboard.jar update ... */
    static int main(List<String> args) {
        Update u = new Update(new Live(), System.in, System.out, System.err, Machine.WINDOWS,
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
                    warn("Took over the lock of an update that was stopped part-way (process " + before + " is gone).");
                }
            }
            locked = true;
            oneTry = atStart;
            // At the start, a system service may keep the temporary folder read-only: the work folder is in the
            // server's own cosmiocraft folder then.
            work = atStart ? Files.createTempDirectory(tool, "work.") : Files.createTempDirectory(TEMP_PREFIX);
            removeLeftWork(tool, work);
            if (rollback) return rollback();
            if (!apply) {
                Integer handedOver = fetch();
                if (handedOver != null) return handedOver;
            }
            return applyRelease();
        } catch (Stop e) {
            stopped(e.getMessage());
            return 1;
        } catch (IOException | RuntimeException e) {
            stopped(e.getMessage() == null ? e.toString() : e.getMessage());
            return 1;
        } finally {
            // Without the lock, these folders belong to the update that holds it.
            if (locked) {
                quietly(() -> UpdateBackup.deleteTree(tool.resolve("staging")));
                // incoming: the release this update came with (copied to cosmiocraft/release)
                quietly(() -> UpdateBackup.deleteTree(tool.resolve("incoming")));
                // A downloaded update gets one try at the start: if it didn't go in, it doesn't hold up every start
                // after this one.
                if (oneTry) quietly(this::clearPending);
            }
            if (work != null) quietly(() -> UpdateBackup.deleteTree(work));
            if (ownLock) lock.drop();
        }
    }

    private interface Step {
        void run() throws IOException;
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
                quietly(() -> UpdateBackup.deleteTree(p));
            }
        } catch (IOException | RuntimeException ignored) {
            // a folder that can't be listed keeps what it has
        }
    }

    private static void quietly(Step s) {
        try {
            s.run();
        } catch (IOException | RuntimeException ignored) {
            // what is left over doesn't change the outcome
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
            settings = new Settings(settings.stopCommand(), windowsStartCommand(), settings.consoleCommand(),
                settings.warnSeconds(), settings.backups(), settings.keepBackups(), settings.backupWorld(), settings.startTimeout());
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
                else warn("settings.conf: unknown setting '" + key + "' (ignored).");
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

    // ---- output and questions -----------------------------------------------------------------------------------

    // The same colors as the scripts: a step bold cyan, a warning yellow, a stop bold red.
    private static final String STEP = "1;36";
    private static final String WARN = "33";
    private static final String STOPPED = "1;31";

    private String paint(String code, String text) {
        return color ? "\033[" + code + "m" + text + "\033[0m" : text;
    }

    void step(String text) {
        out.println();
        out.println(paint(STEP, "== " + text));
    }

    void note(String text) {
        out.println("   " + text);
    }

    void warn(String text) {
        err.println(paint(WARN, "   ! " + text));
    }

    void stopped(String text) {
        err.println();
        err.println(paint(STOPPED, "STOPPED: " + text));
    }

    /**
     * How far a download or the world's backup is. On a terminal, one line rewritten in place at most five times a
     * second (with spaces over what a longer line left; no escape codes, which an older Windows console shows as they
     * are); elsewhere the label alone, once, like a note.
     */
    final class Meter {
        private final String label;
        private long total;
        private long done;
        private long shownAt;
        private int shown;

        Meter(String label) {
            this.label = label;
            if (terminal == 0 && !label.isEmpty()) note(label);
        }

        void start(long total) {
            this.total = Math.max(0, total);
            done = 0;
            show();
        }

        void add(long n) {
            done += n;
            if (System.nanoTime() - shownAt >= 200_000_000L) show();
        }

        /** Ends the line with how it went. */
        void end(String result) {
            if (terminal == 0) return;
            line(result);
            out.println();
            shown = 0;
        }

        private void show() {
            if (terminal == 0) return;
            shownAt = System.nanoTime();
            line(Commands.size(done) + (total > 0 ? " of " + Commands.size(total) : ""));
        }

        private void line(String amount) {
            String text = label.isEmpty() ? amount : label + "  " + amount;
            int room = terminal - 4;
            if (text.length() > room) {
                // The label gives way: a line longer than the terminal wraps, and a carriage return can't go back up.
                int keep = Math.max(0, label.length() - (text.length() - room) - 3);
                text = label.substring(0, keep) + "...  " + amount;
                if (text.length() > room) text = amount;
            }
            String s = "   " + text;
            out.print("\r" + s + " ".repeat(Math.max(0, shown - s.length())));
            out.flush();
            shown = s.length();
        }
    }

    boolean ask(String question, boolean yesByDefault) throws Stop, IOException {
        if (answers == null) answers = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
        while (true) {
            err.print(question + (yesByDefault ? " [Y/n] " : " [y/N] "));
            err.flush();
            String a = answers.readLine();
            if (a == null) throw new Stop("no answer (input closed).");
            switch (a.strip().toLowerCase(Locale.ROOT)) {
                case "" -> {
                    return yesByDefault;
                }
                case "y", "yes" -> {
                    return true;
                }
                case "n", "no" -> {
                    return false;
                }
                default -> warn("Answer y or n (Enter: " + (yesByDefault ? "y" : "n") + ").");
            }
        }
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

    String windowsStartCommand() {
        return "start \"" + release.name + " server\" /D \"" + server + "\" start.bat nogui";
    }

    // ---- the waiting update -------------------------------------------------------------------------------------

    /** The version that waits in cosmiocraft/pending for the server's next start, or null. */
    String pendingVersion() throws IOException {
        Path ready = pending.resolve("ready");
        if (!Files.isRegularFile(ready)) return null;
        for (String l : Files.readAllLines(ready, StandardCharsets.UTF_8)) {
            if (l.startsWith("version=")) return l.substring(8).strip();
        }
        return "?";
    }

    /** Drops the update that waits: its ready file first, so that a start never takes part of it. */
    void clearPending() throws IOException {
        Files.deleteIfExists(pending.resolve("ready"));
        UpdateBackup.deleteTree(pending);
    }

    // ---- stopping and starting --------------------------------------------------------------------------------

    /** Runs stop or start: through the service's control pipes, or the command in settings.conf. */
    boolean serverCommand(String verb) throws IOException {
        if (control != null) {
            Path dir = Path.of(control);
            Files.writeString(dir.resolve("request"), verb + " \n", StandardCharsets.UTF_8, StandardOpenOption.WRITE);
            try (BufferedReader r = Files.newBufferedReader(dir.resolve("reply"), StandardCharsets.UTF_8)) {
                return "0".equals(r.readLine());
            }
        }
        String command = verb.equals("stop") ? settings.stopCommand() : settings.startCommand();
        if (command.isEmpty()) return false;
        List<String> shell = windows ? List.of("cmd.exe", "/c", command) : List.of("/bin/sh", "-c", command);
        return outside.run(shell, server, Map.of(), null) == 0;
    }

    /** Stops the server and waits for it; stops the update when it is still running after ten minutes. */
    void stopServer() throws Stop, IOException {
        step("Stopping the server");
        if (control != null || !settings.stopCommand().isEmpty()) {
            if (!serverCommand("stop")) {
                warn("The stop command failed: " + (control != null ? "systemctl stop " + service : settings.stopCommand()));
            }
        } else {
            note("Stop it now: type stop in its " + (windows ? "window" : "console") + ". Waiting for it to close...");
        }
        for (int waited = 0; outside.serverRunning(server); waited++) {
            if (waited >= 600) throw new Stop("the server is still running after 10 minutes. Nothing was changed.");
            pause(1000);
        }
        note("Stopped.");
    }

    private static void pause(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    // ---- rollback -----------------------------------------------------------------------------------------------

    int rollback() throws Stop, IOException {
        UpdateBackup bk = UpdateBackup.undoable(settings.backups(), server);
        if (bk == null) throw new Stop("there is no update to undo in " + settings.backups() + ".");
        String fromVersion = orQuestion(bk.field("from"));
        String toVersion = orQuestion(bk.field("to"));
        boolean wasInstall = fromVersion.equals("none");
        String question;
        if (wasInstall) {
            step("Undoing the install of " + release.name + " " + toVersion + " (" + bk.dir + ")");
            note("This takes out what the install put in: the pack's mods, NeoForge's start files, the quest book and the");
            note("pack's settings. The world, server.properties and mods added by hand stay.");
            question = "Take out what the install put in?";
        } else {
            step("Undoing the update from " + fromVersion + " to " + toVersion + " (" + bk.dir + ")");
            question = "Put the server's files back as they were before that update?";
        }
        String waiting = pendingVersion();
        if (waiting != null) {
            note("The downloaded update to " + release.name + " " + waiting + ", which waits for the server's next start, is dropped as well.");
        }
        if (!yes && !ask(question, true)) throw new Stop("nothing was changed.");
        // The files can't change under a running server, so it is stopped, and left stopped.
        boolean running = outside.serverRunning(server);
        if (running) stopServer();
        else if (control != null) quietly(() -> serverCommand("stop"));   // one waiting to restart after a crash
        clearPending();
        bk.restore(server, this::warn);
        if (wasInstall) {
            note("Done: what the install put in is taken out. " + (windows ? "update.bat" : "./update.sh") + " puts the pack back in.");
        } else {
            note("Done: the server has " + fromVersion + "'s files again.");
        }
        for (String w : List.of("world.tar.gz", "world.zip")) {
            Path world = bk.dir.resolve(w);
            if (Files.isRegularFile(world)) {
                note("The world as it was before is in " + world + " (not put back: the dashboard's World page restores it,");
                note("or stop the server, rename the world folder, and unpack this in the server folder).");
            }
        }
        if (!wasInstall && (running || control != null)) note("The server stays stopped. " + startHint() + " starts it again.");
        return 0;
    }

    private static String orQuestion(String s) {
        return s == null || s.isEmpty() ? "?" : s;
    }

    // ---- fetch: get the release to apply ------------------------------------------------------------------------

    /** Downloads (or takes --from) another release and runs its updater; null when this release is the one to apply. */
    Integer fetch() throws Stop, IOException {
        Path file = from;
        if (file == null) {
            String want = version;
            if (want == null) {
                String tag;
                try {
                    tag = outside.latestTag(release.repository);
                } catch (IOException e) {
                    tag = null;
                }
                if (tag == null || tag.isBlank()) {
                    throw new Stop("couldn't ask GitHub for the newest release. Check the internet connection. (GitHub also\n"
                        + "   turns away a machine that has asked too often in the last hour; to skip asking, name the release: "
                        + versionOption("X.Y.Z") + ".)");
                }
                want = tag.startsWith("v") ? tag.substring(1) : tag;
                if (!want.matches("[0-9A-Za-z.+-]{1,40}")) throw new Stop("GitHub named a release that isn't a version: " + tag);
            }
            if (want.equals(release.version)) return null;   // already this release: check that the server matches it
            // A new major version can need a new world, so it's never installed without asking.
            if (version == null && !check && !major(want).equals(major(release.version))) {
                String notes = "https://github.com/" + release.repository + "/releases/tag/v" + want;
                if (yes) {
                    throw new Stop(release.name + " " + want + " is a new major version, which may need a new world, so it isn't\n"
                        + "   installed without asking. Read its release notes (" + notes + "), then update with "
                        + versionOption(want) + ".");
                }
                warn(release.name + " " + want + " is a new major version, which may need a new world. Its release notes: " + notes);
                if (!ask("Update to it?", false)) throw new Stop("nothing was changed.");
            }
            step("Downloading " + release.name + " " + want);
            String base = "https://github.com/" + release.repository + "/releases/download/v" + want;
            String sums;
            try {
                sums = outside.text(base + "/SHA256SUMS");
            } catch (IOException e) {
                throw new Stop("there is no release " + want + " (or GitHub can't be reached).");
            }
            String archive = release.name + "-" + want + (windows ? ".zip" : ".tar.gz");
            String hash = sha256From(sums, archive);
            if (hash == null) throw new Stop("release " + want + " has no " + archive + ".");
            file = work.resolve(archive);
            String url = base + "/" + archive;
            if (!release.allowed(url)) throw new Stop("refusing to download from " + url + " (not an allowed site).");
            fetchFile(url, file, "SHA-256", hash, 0, archive);
        }
        Path incoming = tool.resolve("incoming");
        UpdateBackup.deleteTree(incoming);
        Files.createDirectories(incoming);
        try {
            unpack(file, incoming);
        } catch (IOException e) {
            throw new Stop("couldn't unpack " + file + " (" + e.getMessage() + ").");
        }
        Path folder = incoming.resolve(release.name);
        Path next = folder.resolve("server").resolve(windows ? "update.ps1" : "update.sh");
        if (!Files.isRegularFile(next)) throw new Stop(file + " isn't a " + release.name + " release.");
        // The release's own updater applies it: an older release has only its scripts.
        List<String> cmd = new ArrayList<>();
        if (windows) {
            cmd.addAll(List.of(powershell(), "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", next.toString(),
                "-ServerDir", server.toString(), "-Apply", "-HaveLock"));
            if (check) cmd.add("-Check");
            if (yes) cmd.add("-Yes");
        } else {
            cmd.addAll(List.of("bash", next.toString(), "--server-dir", server.toString(), "--apply", "--have-lock"));
            if (check) cmd.add("--check");
            if (yes) cmd.add("--yes");
        }
        Map<String, String> childEnv = new LinkedHashMap<>();
        // The next release's script looks for Java again; this one was found already.
        ProcessHandle.current().info().command().ifPresent(java -> childEnv.put("JAVA", java));
        return outside.run(cmd, tool, childEnv, null);
    }

    private String powershell() {
        String root = env.getOrDefault("SystemRoot", "C:\\Windows");
        return Path.of(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe").toString();
    }

    private static String major(String v) {
        int dot = v.indexOf('.');
        return dot < 0 ? v : v.substring(0, dot);
    }

    private static final Pattern SUM_LINE = Pattern.compile("([0-9a-fA-F]{64})\\s+\\*?(.+?)\\s*");

    /** The SHA-256 a SHA256SUMS file gives for one file name, in lower case; null when it has none. */
    static String sha256From(String sums, String name) {
        for (String l : new ConfigEdit.Lines(sums).lines) {
            Matcher m = SUM_LINE.matcher(l);
            if (m.matches() && m.group(2).equals(name)) return m.group(1).toLowerCase(Locale.ROOT);
        }
        return null;
    }

    /** Unpacks a release archive (.zip, or .tar.gz) into a folder; an entry that would land outside it stops it. */
    static void unpack(Path archive, Path into) throws IOException {
        Path root = into.toAbsolutePath().normalize();
        WorldArchive.read(archive, (e, data) -> {
            Path target = root.resolve(e.path()).normalize();
            if (!target.startsWith(root) || target.equals(root)) throw new IOException("an entry would leave its folder: " + e.path());
            if (e.folder()) {
                Files.createDirectories(target);
            } else {
                Files.createDirectories(target.getParent());
                try (OutputStream o = Files.newOutputStream(target)) {
                    data.transferTo(o);
                }
            }
            return false;
        });
    }

    // ---- apply: bring the server in line with this release --------------------------------------------------------

    /** What an apply changes; see {@link #plan}. */
    static final class Plan {
        final List<UpdateRelease.Mod> get = new ArrayList<>();
        final List<String> remove = new ArrayList<>();
        final List<String> theirs = new ArrayList<>();
        int keep;
        long bytes;
        final List<UpdateRelease.PackFile> getPacks = new ArrayList<>();
        final List<String> removePacks = new ArrayList<>();
        int packKeep;
        long packBytes;
        final List<String> mirrors = new ArrayList<>();
        final List<UpdateRelease.Setting> settings = new ArrayList<>();
        /** state lines for every setting of this release: setting=id TAB value, in ConfigEdit's form */
        final List<String> settingState = new ArrayList<>();
        boolean neoforge;
        List<String> modNames = List.of();
        List<String> packPaths = List.of();

        boolean nothing() {
            return get.isEmpty() && remove.isEmpty() && getPacks.isEmpty() && removePacks.isEmpty() && mirrors.isEmpty()
                && settings.isEmpty() && !neoforge;
        }
    }

    /** NeoForge's start arguments for this system, which its installer writes: they say NeoForge is in. */
    Path neoforgeArgs() {
        return server.resolve("libraries").resolve("net").resolve("neoforged").resolve("neoforge").resolve(release.neoforge)
            .resolve(windows ? "win_args.txt" : "unix_args.txt");
    }

    /** Compares the server with the release. Notes what it keeps of the owner's own; changes nothing. */
    Plan plan(State state) throws IOException {
        Plan p = new Plan();
        Path modsDir = server.resolve("mods");
        List<UpdateRelease.Mod> mods = release.mods();
        p.modNames = mods.stream().map(UpdateRelease.Mod::file).toList();
        for (UpdateRelease.Mod m : mods) {
            Path live = modsDir.resolve(m.file());
            if (Files.isRegularFile(live) && m.sha512().equals(hash(live, "SHA-512"))) {
                p.keep++;
            } else {
                p.get.add(m);
                p.bytes += m.size();
                if (Files.exists(live)) p.remove.add(m.file());   // same name, different file
            }
        }
        Set<String> wanted = new HashSet<>(p.modNames);
        Set<String> old = new HashSet<>(state.mods());
        if (Files.isDirectory(modsDir)) {
            List<String> present = new ArrayList<>();
            try (DirectoryStream<Path> s = Files.newDirectoryStream(modsDir, "*.jar")) {
                for (Path f : s) {
                    if (Files.isRegularFile(f)) present.add(f.getFileName().toString());
                }
            }
            present.sort(null);
            for (String f : present) {
                if (wanted.contains(f)) continue;
                if (old.contains(f)) p.remove.add(f);
                else p.theirs.add(f);
            }
        }

        // The pack's files in other folders (gun packs, which Timeless and Classics Zero reads from tacz/). Only a file
        // the pack put there itself (a packfile= line in cosmiocraft/state) is ever taken out; the files TaCZ writes
        // there and the server owner's own gun packs stay.
        List<UpdateRelease.PackFile> packs = release.packs();
        p.packPaths = packs.stream().map(UpdateRelease.PackFile::path).toList();
        for (UpdateRelease.PackFile f : packs) {
            Path live = server.resolve(f.folder()).resolve(f.file());
            if (Files.isRegularFile(live) && f.sha512().equals(hash(live, "SHA-512"))) {
                p.packKeep++;
            } else {
                p.getPacks.add(f);
                p.packBytes += f.size();
                if (Files.exists(live)) p.removePacks.add(f.path());
            }
        }
        for (String path : state.packFiles()) {
            if (!UpdateRelease.plainPackPath(path) || p.packPaths.contains(path)) continue;
            if (Files.isRegularFile(server.resolve(path))) p.removePacks.add(path);
        }

        // Folders the pack owns outright (the quest book): replaced as a whole when this release's copy differs from
        // the one the server last got, or the folder is missing. The live copy isn't compared: FTB Quests saves the
        // book back in its own layout.
        for (String path : release.mirrors()) {
            Path last = tool.resolve("release").resolve("pack").resolve("server-files").resolve(path);
            if (Files.exists(server.resolve(path)) && Files.exists(last)
                && UpdateBackup.sameTree(release.dir.resolve("pack").resolve("server-files").resolve(path), last)) {
                continue;
            }
            p.mirrors.add(path);
        }

        // Settings the pack sets in mods' config files. A value the server's owner changed is kept: only a value that
        // is missing, or still what the pack last set (remembered in cosmiocraft/state), is changed.
        Map<String, String> files = new LinkedHashMap<>();
        for (UpdateRelease.Setting s : release.settings()) {
            p.settingState.add("setting=" + s.id() + "\t" + s.value());
            String text = files.computeIfAbsent(s.file(), f -> {
                try {
                    return ConfigEdit.read(server.resolve(ConfigEdit.shown(f)));
                } catch (IOException e) {
                    return null;
                }
            });
            String now;
            try {
                now = switch (s.kind()) {
                    case "toml" -> ConfigEdit.tomlGet(text, s.section(), s.key());
                    case "json" -> ConfigEdit.jsonGet(text, s.path());
                    default -> ConfigEdit.lineGet(text, s.key());
                };
            } catch (ConfigEdit.JsonException e) {
                warn("Left " + ConfigEdit.shown(s.file()) + " as it is: " + e.getMessage() + ", so "
                    + ConfigEdit.shown(s.name()) + " can't be set.");
                continue;
            }
            if (now != null) {
                if (same(s.kind(), now, s.value())) continue;
                String last = state.settings().get(s.id());
                if (last != null && !last.isEmpty() && !same(s.kind(), now, last)) {
                    note("Kept the server's own setting: " + ConfigEdit.shown(s.name()) + " = " + ConfigEdit.shown(now) + " in "
                        + ConfigEdit.shown(s.file()));
                    continue;
                }
            }
            p.settings.add(s);
        }

        // NeoForge: installed when its start files are missing, or when the server last got another version (going
        // back to an older release leaves the newer one's files in place, and run.sh would still start that one).
        p.neoforge = !Files.isRegularFile(neoforgeArgs())
            || (state.neoforge() != null && !state.neoforge().isEmpty() && !state.neoforge().equals(release.neoforge));
        return p;
    }

    /** TOML values compare exactly, JSON values as JSON, and plain values ignoring case (as the mods read them). */
    private static boolean same(String kind, String a, String b) {
        return switch (kind) {
            case "toml" -> a.equals(b);
            case "json" -> ConfigEdit.sameJson(a, b);
            default -> a.equalsIgnoreCase(b);
        };
    }

    static String hash(Path file, String algorithm) throws IOException {
        MessageDigest md;
        try {
            md = MessageDigest.getInstance(algorithm);
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
        try (InputStream i = new DigestInputStream(Files.newInputStream(file), md)) {
            i.transferTo(OutputStream.nullOutputStream());
        }
        return HexFormat.of().formatHex(md.digest());
    }

    private static long megabytes(long bytes) {
        return (bytes + 1_048_575) / 1_048_576;
    }

    int applyRelease() throws Stop, IOException {
        State state = State.read(tool.resolve("state"));
        String oldVersion = state.version();
        step(oldVersion != null && !oldVersion.isEmpty() && !oldVersion.equals(release.version)
            ? release.name + " " + oldVersion + " -> " + release.version : release.name + " " + release.version);
        note("Server folder: " + server);
        Files.createDirectories(server.resolve("mods"));
        Plan p = plan(state);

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

        if (p.nothing()) {
            if (!check) {
                finishRelease(null, p);
                stampMotd(null);
                clearPending();
                setStartFiles();
            }
            note("Nothing to change: the server already matches " + release.name + " " + release.version + ".");
            return 0;
        }
        if (check) {
            for (UpdateRelease.Mod m : p.get) note("+ " + m.file());
            for (String f : p.remove) note("- " + f);
            for (UpdateRelease.PackFile f : p.getPacks) note("+ " + f.path());
            for (String f : p.removePacks) note("- " + f);
            String waiting = pendingVersion();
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
            && (outside.serverRunning(server) || heldOpen(server.resolve("logs").resolve("latest.log")));
        if (later && control != null && !serviceHasStartStep()) {
            throw new Stop("the service " + service + " is running, and it has no step yet that puts an update in at its start\n"
                + "   (the installer of " + release.name + " 1.3.0 and later adds it). Nothing was changed. To update it now: stop\n"
                + "   the service (systemctl stop " + service + "), run this again, run the installer of the new release once as\n"
                + "   root from a copy of the release unzipped as root (" + releasePage(release) + "), and start the service.");
        }
        if (!yes && !install) {
            String q = later ? "The server is running: download the update now, to go in at the server's next start?"
                : "Update the server now?";
            if (!ask(q, true)) throw new Stop("nothing was changed.");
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
        long downloads = p.neoforge ? MAX_UNLISTED : 0;
        for (UpdateRelease.Mod m : p.get) if (!Files.exists(pending.resolve("files").resolve(m.file()))) downloads += m.size();
        for (UpdateRelease.PackFile f : p.getPacks) if (!Files.exists(pending.resolve("files").resolve(f.path()))) downloads += f.size();
        List<Need> needs = new ArrayList<>(List.of(new Need(dl, downloads, "the downloads")));
        Path level = server.resolve(levelName());
        if (!later && !install && settings.backupWorld() && Files.isDirectory(level)) {
            needs.add(new Need(settings.backups(), treeSize(level), "the world's backup"));
        }
        checkSpace(needs);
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
                throw new Stop("NeoForge needs Java " + release.serverJava + " or newer, and this is Java "
                    + Runtime.version().feature() + ". Install it (Eclipse Temurin from adoptium.net, for example) and run this again.");
            }
            if (!release.allowed(release.neoforgeUrl)) {
                throw new Stop("this release downloads NeoForge from a site the pack doesn't use: " + release.neoforgeUrl);
            }
            getFile(release.neoforgeUrl, "neoforge-installer.jar", dl, "SHA-256", release.neoforgeSha256, 0,
                "NeoForge " + release.neoforge + " installer");
        }

        if (later) return waitForStart(oldVersion, dl);
        // Started by hand while the files downloaded: nothing goes in under a running game.
        if (!atStart && !install
            && (outside.serverRunning(server) || heldOpen(server.resolve("logs").resolve("latest.log")))) {
            throw new Stop("the server was started while the update downloaded. Nothing was changed: run this again, and the\n"
                + "   update waits for the server's next start.");
        }

        // Whatever waited in pending/files is in staging now, and the update that waited is this one or one this
        // replaces. At the start, this release itself is still in pending: it moves to cosmiocraft/release once the
        // update is in.
        if (atStart) Files.deleteIfExists(pending.resolve("ready"));
        else clearPending();
        if (control != null) quietly(() -> serverCommand("stop"));   // a service waiting to restart after a crash stays stopped
        return putIn(state, p);
    }

    /** The most a download whose size the release doesn't list may be: the NeoForge installer, a release's archive. */
    static final long MAX_UNLISTED = 256L << 20;
    /** Room left free beyond what a step needs: NeoForge's libraries, the logs, the game's own writes. */
    static final long SPARE = 512L << 20;

    /** Something an update writes, and about how much. */
    record Need(Path folder, long bytes, String what) {}

    /**
     * Stops, before anything changes, when a disk has less free space than what the update writes to it plus SPARE.
     * Needs on the same disk count together. A full disk would otherwise stop the update part-way, and read as a
     * network problem in a download.
     */
    private void checkSpace(List<Need> needs) throws Stop, IOException {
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
                throw new Stop("there isn't enough free space for " + String.join(" and ", what) + ": "
                    + Commands.size(need) + " with room to spare, and the disk of " + e.getValue().get(0).folder() + " has "
                    + Commands.size(free) + " free. Nothing was changed. Free some space and run this again.");
            }
        }
    }

    /** Puts a file this update needs in dl/name: what an earlier download left in pending/files, or a new download. */
    private void getFile(String url, String name, Path dl, String algorithm, String hex, long size, String label) throws Stop, IOException {
        Path target = dl.resolve(name);
        Path earlier = pending.resolve("files").resolve(name);
        if (Files.isRegularFile(earlier) && hex.equalsIgnoreCase(hash(earlier, algorithm))) {
            Files.move(earlier, target, StandardCopyOption.REPLACE_EXISTING);
            return;
        }
        fetchFile(url, target, algorithm, hex, size, label);
    }

    /** Downloads and checks one file, with a meter; {@code size} is what the release lists, or 0. */
    private void fetchFile(String url, Path target, String algorithm, String hex, long size, String label) throws Stop {
        Meter meter = new Meter(label);
        try {
            outside.download(url, target, algorithm, hex, size, meter);
        } catch (TooLarge e) {
            meter.end("not downloaded");
            throw new Stop("couldn't download " + url + " (" + e.getMessage() + "). Nothing was changed.");
        } catch (IOException e) {
            meter.end("not downloaded");
            throw new Stop("couldn't download " + url + " (" + e.getMessage() + "). Nothing was changed. Check the internet"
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
        setStartFiles();
        step("Ready for the next start");
        note(release.name + " " + release.version + " is downloaded and checked, and the server keeps running. The update goes in at the");
        if (windows) {
            note("server's next start with start.bat, before the game starts. The dashboard starts and restarts it with start.bat.");
            if (!settings.startCommand().isEmpty() && !settings.startCommand().toLowerCase(Locale.ROOT).contains("start.bat")) {
                warn("START_COMMAND in settings.conf doesn't run start.bat, so a start with it doesn't put the update in.");
            }
        } else if (control != null) {
            note("service's next start, before the game starts: systemctl restart " + service + ", or the dashboard's restart.");
            checkServiceBackups();
        } else {
            note("server's next start with ./start.sh, before the game starts.");
            if (!settings.startCommand().isEmpty() && !settings.startCommand().contains("start.sh")) {
                warn("START_COMMAND in settings.conf doesn't run start.sh, so a start with it doesn't put the update in.");
            }
        }
        return 0;
    }

    /**
     * The release's page, where root downloads its own copy of the installer: root never runs a script from the server
     * folder, which belongs to the server's account (install.sh refuses to).
     */
    static String releasePage(UpdateRelease release) {
        return "https://github.com/" + release.repository + "/releases/tag/v" + release.version;
    }

    /**
     * At a start, the update makes its backup as whatever starts the server. A system service made by install.sh may
     * write only the server folder and the BACKUP_DIR it had at the install: one changed since gives "read-only" here.
     */
    private void checkBackupsWritable() throws Stop {
        Path backups = settings.backups();
        if (backups.startsWith(server)) return;
        try {
            Files.createDirectories(backups);
        } catch (IOException | RuntimeException e) {
            // isWritable below says no
        }
        if (Files.isWritable(backups)) return;
        throw new Stop("the backup folder " + backups + " (BACKUP_DIR) can't be written, so the update can't make its backup, and the\n"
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
    private void checkServiceBackups() {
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

    /** The server is stopped: the files go in now, with everything they replace kept in a backup folder. */
    private int putIn(State state, Plan p) throws Stop, IOException {
        Path staging = tool.resolve("staging");
        if (atStart) checkBackupsWritable();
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
            Path level = server.resolve(levelName());
            if (settings.backupWorld() && Files.isDirectory(level) && !install) {
                long size = treeSize(level);
                checkSpace(List.of(new Need(bk.dir, size, "the world's backup")));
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
        } catch (Stop | IOException | RuntimeException e) {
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
            throw new Stop(touched ? "the update didn't finish, and was undone. What it replaced is in " + bk.dir + "." : why);
        } finally {
            finished.countDown();
            try {
                Runtime.getRuntime().removeShutdownHook(hook);
            } catch (IllegalArgumentException | IllegalStateException ignored) {
                // never added, or the machine is stopping
            }
        }

        setStartFiles();
        UpdateBackup.prune(settings.backups(), server, bk, settings.keepBackups(), this::warn);
        if (atStart) {
            note("Done: " + release.name + " " + release.version + " is in; what it replaced is in " + bk.dir + ". The server starts now.");
            note("If the server doesn't start, " + rollbackHint() + " puts the previous files back.");
            return 0;
        }
        if (startAfter) {
            if (!startAndWatch()) {
                warn("Its window and logs" + (windows ? "\\" : "/") + "latest.log say why.");
                return 1;
            }
            return 0;
        }
        if (!install) {
            note("Done: " + release.name + " " + release.version + "; what it replaced is in " + bk.dir + ". The server wasn't"
                + " running, and " + startHint() + " starts it.");
            note("If the server doesn't start, " + rollbackHint() + " puts the previous files back.");
            if (control != null && !serviceHasStartStep()) {
                note("The service has no step yet that puts an update in at its start: the installer of this release adds it, once,");
                note("run as root from a copy of the release unzipped as root: " + releasePage(release));
            } else {
                checkServiceBackups();
            }
        }
        return 0;
    }

    private static String oldOrNone(State s) {
        return s.version() == null || s.version().isEmpty() ? "none" : s.version();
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

    private static long treeSize(Path dir) throws IOException {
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

    /** A .tar.gz of the world folder, by the name the server knows it under; the game is stopped. */
    private void worldBackup(Path level, Path target, long size) throws IOException {
        Path part = target.resolveSibling(target.getFileName() + ".part");
        Meter meter = new Meter("");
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
    private void installNeoForge(UpdateBackup bk, Path staging) throws Stop, IOException {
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
            throw new Stop("NeoForge didn't install (exit status " + status + ").");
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
     * The server list's message names the release when the owner put "CosmioCraft 1.2.3" in it: that version becomes
     * this one. It is never added. Every other byte of server.properties stays as it was. The game reads the file when
     * it starts, so a running server shows it from its next start.
     */
    void stampMotd(UpdateBackup bk) throws IOException {
        Path props = server.resolve("server.properties");
        if (!Files.isRegularFile(props) || !release.version.matches("[0-9]+\\.[0-9]+\\.[0-9]+")) return;
        String text = new String(Files.readAllBytes(props), StandardCharsets.ISO_8859_1);
        String[] lines = text.split("\n", -1);
        Pattern stamp = Pattern.compile(Pattern.quote(release.name) + " [0-9]+\\.[0-9]+\\.[0-9]+");
        boolean changed = false;
        for (int i = 0; i < lines.length; i++) {
            if (!lines[i].startsWith("motd=")) continue;
            String now = stamp.matcher(lines[i]).replaceAll(Matcher.quoteReplacement(release.name + " " + release.version));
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
        note("Server list message: now names " + release.name + " " + release.version);
    }

    /** The release that was just applied becomes the server's current one, and cosmiocraft/state says so. */
    void finishRelease(UpdateBackup bk, Plan p) throws IOException {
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

    // ---- start files --------------------------------------------------------------------------------------------

    /** start.sh, which starts a server without a system service (the server folder has update.sh from install.sh). */
    static String startScript(String name) {
        return "#!/bin/sh\n"
            + "# Starts this " + name + " server in this terminal; typing stop stops it. An update that update.sh downloaded while the\n"
            + "# server was running goes in first. Settings: cosmiocraft/settings.conf\n"
            + "{\n"
            + "  here=$(cd \"$(dirname \"$0\")\" && pwd -P) || exit 1\n"
            + "  if [ -f \"$here/cosmiocraft/pending/ready\" ]; then\n"
            + "    bash \"$here/cosmiocraft/pending/" + name + "/server/update.sh\" --server-dir \"$here\" --at-start\n"
            + "  fi\n"
            + "  # run.sh starts the game with the first java on PATH: the one the updater checked goes first.\n"
            + "  java=$(cat \"$here/cosmiocraft/java.txt\" 2>/dev/null) && [ -x \"$java\" ] && PATH=\"${java%/*}:$PATH\" && export PATH\n"
            + "  cd \"$here\" && exec ./run.sh \"$@\"\n"
            + "  exit 1\n"
            + "}\n";
    }

    /**
     * start.bat, which starts the server in its own window and first puts in an update that waits for that start. One
     * block, which cmd.exe reads whole before it runs it: the update at start can rewrite the file while it runs.
     */
    static String startBat(String name) {
        return String.join("\r\n",
            "@echo off",
            "rem Starts this " + name + " server in this window; typing stop in it stops the server. An update that update.bat",
            "rem downloaded while the server was running goes in first. Settings: cosmiocraft\\settings.conf",
            "(",
            "  title " + name + " server",
            "  if exist \"%~dp0cosmiocraft\\pending\\ready\" (",
            "    title " + name + " server ^(updater^)",
            "    powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"%~dp0cosmiocraft\\pending\\" + name
                + "\\server\\update.ps1\" -ServerDir \"%~dp0.\" -AtStart",
            "    title " + name + " server",
            "  )",
            "  rem run.bat starts the game with the first java on PATH: java-path.bat puts the one the updater checked first.",
            "  if exist \"%~dp0cosmiocraft\\java-path.bat\" call \"%~dp0cosmiocraft\\java-path.bat\"",
            "  call \"%~dp0run.bat\" %*",
            "  exit /b",
            ")") + "\r\n";
    }

    /**
     * cosmiocraft\java-path.bat, which start.bat calls: it puts the Java in java.txt first on PATH. java.txt is UTF-8,
     * which cmd's for /f reads right only in code page 65001, and cmd takes up a new code page only between the lines
     * of a batch file, never inside start.bat's one block: so this is a file of its own, which switches to 65001 and
     * back. Where chcp's number can't be read, java.txt is read as it is.
     */
    static String javaPathBat() {
        return String.join("\r\n",
            "@echo off",
            "rem Puts the Java the updater checked (java.txt, UTF-8) first on PATH; start.bat calls this. Made by the updater.",
            "set \"COSMIOCRAFT_CP=0\"",
            "for /f \"tokens=2 delims=:.\" %%C in ('chcp') do set /a \"COSMIOCRAFT_CP=%%C\" >nul 2>nul",
            "if %COSMIOCRAFT_CP% GTR 0 chcp 65001 >nul",
            "if exist \"%~dp0java.txt\" for /f \"usebackq delims=\" %%J in (\"%~dp0java.txt\") do if exist \"%%~J\" set \"PATH=%%~dpJ;%PATH%\"",
            "if %COSMIOCRAFT_CP% GTR 0 chcp %COSMIOCRAFT_CP% >nul",
            "set \"COSMIOCRAFT_CP=\"") + "\r\n";
    }

    /**
     * Writes start.sh or start.bat when it differs from this release's (on Windows, START_COMMAND moves to start.bat),
     * and cosmiocraft/java.txt: the Java this updater runs on, which update.sh and update.ps1 checked against the
     * server's minimum. Both start files put it first on PATH, since NeoForge's run.sh and run.bat start the first
     * java there, which may be an older one.
     */
    void setStartFiles() throws IOException {
        String java = ProcessHandle.current().info().command().orElse(null);
        if (java != null) {
            Path file = tool.resolve("java.txt");
            byte[] text = (java + "\n").getBytes(StandardCharsets.UTF_8);
            if (!Files.isRegularFile(file) || !Arrays.equals(Files.readAllBytes(file), text)) FileReplace.write(file, text);
        }
        if (windows) {
            Path helper = tool.resolve("java-path.bat");
            String javaPath = javaPathBat();
            if (!Files.isRegularFile(helper) || !Files.readString(helper, StandardCharsets.UTF_8).equals(javaPath)) {
                FileReplace.write(helper, javaPath);
            }
            Path bat = server.resolve("start.bat");
            String text = startBat(release.name);
            boolean had = Files.isRegularFile(bat);
            if (!had || !Files.readString(bat, StandardCharsets.UTF_8).equals(text)) {
                FileReplace.write(bat, text);
                note(had ? "Updated start.bat." : "Made start.bat, which starts the server from now on (it puts a waiting update in first).");
            }
            // START_COMMAND as the installer of 1.2.1 and earlier wrote it (with run.bat) now runs start.bat.
            Path conf = tool.resolve("settings.conf");
            if (!Files.isRegularFile(conf)) return;
            String old = "start \"" + release.name + " server\" /D \"" + server + "\" run.bat nogui";
            ConfigEdit.Lines f = new ConfigEdit.Lines(Files.readString(conf, StandardCharsets.UTF_8));
            boolean changed = false;
            for (int i = 0; i < f.lines.size(); i++) {
                String l = f.lines.get(i).strip();
                if (l.startsWith("START_COMMAND=") && l.substring(14).strip().equals(old)) {
                    f.lines.set(i, "START_COMMAND=" + windowsStartCommand());
                    changed = true;
                }
            }
            if (changed) {
                FileReplace.write(conf, f.text());
                note("settings.conf: START_COMMAND now runs start.bat instead of run.bat.");
            }
            return;
        }
        if (control != null || !Files.isRegularFile(server.resolve("update.sh"))) return;
        Path sh = server.resolve("start.sh");
        String text = startScript(release.name);
        boolean had = Files.isRegularFile(sh);
        if (had && Files.readString(sh, StandardCharsets.UTF_8).equals(text)) return;
        Path next = server.resolve("start.sh.new");
        Files.writeString(next, text, StandardCharsets.UTF_8);
        try {
            Files.setPosixFilePermissions(next, PosixFilePermissions.fromString("rwxr-xr-x"));
        } catch (UnsupportedOperationException ignored) {
            // not a POSIX file system
        }
        Files.move(next, sh, StandardCopyOption.REPLACE_EXISTING);
        note(had ? "Updated start.sh." : "Made start.sh, which starts the server from now on (it puts a waiting update in first).");
    }

    // ---- starting after an install (Windows) ----------------------------------------------------------------

    /** Starts the server with START_COMMAND and watches its log until it is up; false when it didn't come up. */
    boolean startAndWatch() throws IOException {
        step("Starting the server");
        Path log = server.resolve("logs").resolve("latest.log");
        long since = System.currentTimeMillis();
        pause(1000);
        if (!serverCommand("start")) {
            warn("The start command failed: " + settings.startCommand());
            return false;
        }
        note("Waiting for it to finish starting (up to " + settings.startTimeout() + " seconds; the first start takes longest)...");
        Pattern done = Pattern.compile("Done \\(([^)]*)\\)");
        Pattern failed = Pattern.compile("Missing or unsupported mandatory dependencies|Crash report saved|Failed to start the minecraft server");
        for (int waited = 0; waited < settings.startTimeout(); waited += 5) {
            pause(5000);
            if (!Files.isRegularFile(log) || Files.getLastModifiedTime(log).toMillis() < since) continue;
            String text;
            try {
                text = Files.readString(log, StandardCharsets.UTF_8);
            } catch (IOException e) {
                continue;
            }
            Matcher m = done.matcher(text);
            if (m.find()) {
                note("Running: Done (" + m.group(1) + ").");
                return true;
            }
            if (failed.matcher(text).find()) break;
            // The game keeps its log open while it runs: once nothing has it open, it has exited. (Java can't see
            // another program's command line on Windows, so the log tells there until the world is loaded.)
            if (waited >= 30 && !outside.serverRunning(server) && !heldOpen(log)) {
                warn("The server stopped while it was starting.");
                break;
            }
        }
        warn("The server didn't finish starting. The end of its log:");
        if (Files.isRegularFile(log)) {
            List<String> hits = new ArrayList<>();
            for (String l : Files.readAllLines(log, StandardCharsets.UTF_8)) {
                if (l.matches(".*(/ERROR\\]|Missing or unsupported|requires |Crash report).*")) hits.add(l);
            }
            for (String l : hits.subList(Math.max(0, hits.size() - 15), hits.size())) {
                err.println("     " + l.substring(0, Math.min(220, l.length())));
            }
        }
        return false;
    }

    /**
     * Whether a program has the file open, on Windows. The game's logger keeps latest.log open with Java's
     * RandomAccessFile, which doesn't let others rename the file: renaming it fails then, and a rename that works is
     * undone at once. Elsewhere this says no.
     */
    boolean heldOpen(Path file) {
        if (!windows || !Files.isRegularFile(file)) return false;
        Path probe = file.resolveSibling(file.getFileName() + ".probe");
        try {
            Files.move(file, probe, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            return true;
        }
        quietly(() -> Files.move(probe, file, StandardCopyOption.ATOMIC_MOVE));
        return false;
    }

    // ---- the machine and the network ------------------------------------------------------------------------

    /** A download larger than the release lists, or than {@link #MAX_UNLISTED} when it lists no size. */
    static final class TooLarge extends IOException {
        TooLarge(long limit, boolean listed) {
            super("the file is larger than " + (listed ? "the " + Commands.size(limit) + " the release lists" : Commands.size(limit)));
        }
    }

    /** Copies a download, and stops with TooLarge once more than {@code limit} bytes have come. */
    static void copyAtMost(InputStream in, OutputStream out, long limit, boolean listed, Meter meter) throws IOException {
        byte[] buffer = new byte[1 << 16];
        long total = 0;
        int n;
        while ((n = in.read(buffer)) > 0) {
            total += n;
            if (total > limit) throw new TooLarge(limit, listed);
            out.write(buffer, 0, n);
            if (meter != null) meter.add(n);
        }
    }

    /** The real machine: HTTPS downloads, the server's lock and processes, and programs run in a console. */
    static final class Live implements Outside {
        private static final String AGENT = "cosmiocraft-server-tool";

        private static HttpURLConnection open(String url) throws IOException {
            HttpURLConnection c = (HttpURLConnection) uri(url).toURL().openConnection();
            c.setConnectTimeout(20_000);
            c.setReadTimeout(60_000);   // a download that stalls for a minute is tried again
            c.setInstanceFollowRedirects(true);   // never from https to http
            c.setRequestProperty("User-Agent", AGENT);
            return c;
        }

        /** The address with what java.net.URI refuses (brackets, spaces, other characters) percent-encoded. */
        static URI uri(String url) throws IOException {
            StringBuilder sb = new StringBuilder();
            for (byte b : url.getBytes(StandardCharsets.UTF_8)) {
                int c = b & 0xff;
                if (c <= 0x20 || c >= 0x7f || "[]{}|\\^`<>\"".indexOf(c) >= 0) sb.append('%').append(String.format("%02X", c));
                else sb.append((char) c);
            }
            try {
                return new URI(sb.toString());
            } catch (java.net.URISyntaxException e) {
                throw new IOException("not an address: " + url);
            }
        }

        @Override
        public void download(String url, Path file, String algorithm, String hex, long size, Meter meter) throws IOException {
            Path part = file.resolveSibling(file.getFileName() + ".part");
            long limit = size > 0 ? size : MAX_UNLISTED;
            String problem = "";
            for (int attempt = 1; attempt <= 3; attempt++) {
                try {
                    HttpURLConnection c = open(url);
                    int code = c.getResponseCode();
                    if (code != 200) {
                        problem = "HTTP " + code;
                        c.disconnect();
                    } else {
                        MessageDigest md = MessageDigest.getInstance(algorithm);
                        long announced = c.getContentLengthLong();
                        if (announced > limit) {
                            c.disconnect();
                            throw new TooLarge(limit, size > 0);
                        }
                        meter.start(announced);
                        try (InputStream body = new DigestInputStream(c.getInputStream(), md);
                             OutputStream o = Files.newOutputStream(part)) {
                            copyAtMost(body, o, limit, size > 0, meter);
                        }
                        if (HexFormat.of().formatHex(md.digest()).equalsIgnoreCase(hex)) {
                            Files.move(part, file, StandardCopyOption.REPLACE_EXISTING);
                            return;
                        }
                        problem = "the file doesn't match its " + algorithm + " checksum";
                    }
                } catch (TooLarge e) {
                    // The same file again would be as large: no more tries.
                    Files.deleteIfExists(part);
                    throw e;
                } catch (IOException e) {
                    problem = e.getMessage() == null ? e.toString() : e.getMessage();
                } catch (NoSuchAlgorithmException e) {
                    throw new IOException(e);
                }
                Files.deleteIfExists(part);
                pause(2000L * attempt);
            }
            throw new IOException(problem);
        }

        @Override
        public long freeSpace(Path folder) throws IOException {
            return Files.getFileStore(folder).getUsableSpace();
        }

        @Override
        public String latestTag(String repository) throws IOException {
            HttpURLConnection c = open("https://api.github.com/repos/" + repository + "/releases/latest");
            c.setRequestProperty("Accept", "application/vnd.github+json");
            c.setReadTimeout(15_000);
            if (c.getResponseCode() != 200) throw new IOException("GitHub answered HTTP " + c.getResponseCode());
            try (InputStream i = c.getInputStream()) {
                return Json.string(Json.object(Json.parse(new String(i.readAllBytes(), StandardCharsets.UTF_8))).get("tag_name"));
            } catch (Json.JsonException e) {
                throw new IOException("GitHub's answer isn't JSON");
            }
        }

        @Override
        public String text(String url) throws IOException {
            HttpURLConnection c = open(url);
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            try (InputStream i = c.getInputStream()) {
                return new String(i.readNBytes(1 << 20), StandardCharsets.UTF_8);
            }
        }

        @Override
        public boolean serverRunning(Path server) {
            return sessionLockHeld(server) || serverProcess(server);
        }

        @Override
        public int run(List<String> command, Path folder, Map<String, String> env, Path output) throws IOException {
            ProcessBuilder pb = new ProcessBuilder(command).directory(folder.toFile());
            pb.environment().putAll(env);
            if (output == null) {
                pb.inheritIO();
            } else {
                pb.redirectErrorStream(true).redirectOutput(output.toFile()).redirectInput(ProcessBuilder.Redirect.INHERIT);
            }
            Process p = pb.start();
            try {
                return p.waitFor();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                p.destroy();
                throw new IOException("interrupted");
            }
        }
    }

    /**
     * Whether the game holds the world's session.lock, which it locks while the world is loaded. Trying the lock for
     * a moment tells. On Windows a program can also keep others from opening the file at all, and that counts as held
     * too; elsewhere a file that can't be opened says nothing.
     */
    static boolean sessionLockHeld(Path server) {
        String level = "world";
        try {
            String v = ServerProperties.read(server.resolve("server.properties")).getProperty("level-name", "").strip();
            if (!v.isEmpty()) level = v;
        } catch (RuntimeException ignored) {
            // the default
        }
        Path lock = server.resolve(level).resolve("session.lock");
        if (!Files.isRegularFile(lock)) return false;
        try (FileChannel ch = FileChannel.open(lock, StandardOpenOption.WRITE)) {
            FileLock l;
            try {
                l = ch.tryLock();
            } catch (OverlappingFileLockException e) {
                return true;
            } catch (IOException e) {
                return true;   // Windows: another process has locked it
            }
            if (l == null) return true;
            l.release();
            return false;
        } catch (IOException e) {
            return Machine.WINDOWS;
        }
    }

    /**
     * Whether a Java program works in the server folder: the game, before it has loaded the world. Linux shows each
     * program's working folder in /proc, and macOS through lsof; on Windows the game keeps the folder's log open. This process and the ones that started it (an update that runs the next release's
     * updater) don't count.
     */
    static boolean serverProcess(Path server) {
        Set<Long> skip = new HashSet<>();
        for (ProcessHandle h = ProcessHandle.current(); h != null; h = h.parent().orElse(null)) skip.add(h.pid());
        Path proc = Path.of("/proc");
        if (Files.isDirectory(proc.resolve("self"))) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(proc)) {
                for (Path p : dir) {
                    String name = p.getFileName().toString();
                    if (!name.chars().allMatch(Character::isDigit) || skip.contains(Long.parseLong(name))) continue;
                    try {
                        if (!Files.readSymbolicLink(p.resolve("cwd")).equals(server)) continue;
                        String comm = Files.readString(p.resolve("comm"), StandardCharsets.UTF_8).strip();
                        if (comm.startsWith("java")) return true;
                    } catch (IOException | SecurityException ignored) {
                        // another account's process
                    }
                }
            } catch (IOException ignored) {
                // nothing to see
            }
            return false;
        }
        if (Machine.WINDOWS) return Machine.logInUse(server);
        if (lsofSees(server, skip)) return true;
        String folder = server.toString().toLowerCase(Locale.ROOT);
        return ProcessHandle.allProcesses().anyMatch(h -> {
            if (skip.contains(h.pid())) return false;
            var info = h.info();
            String all = (info.commandLine().orElse(info.command().orElse("")) + " "
                + String.join(" ", info.arguments().orElse(new String[0]))).toLowerCase(Locale.ROOT);
            return all.contains("java") && all.contains("user_jvm_args.txt") && all.contains(folder);
        });
    }

    /** Whether lsof lists a Java program, other than the ones in skip, whose working folder is the server folder. */
    static boolean lsofSees(Path server, Set<Long> skip) {
        try {
            Process p = new ProcessBuilder("lsof", "-a", "-d", "cwd", "-c", "java", "-Fpn")
                .redirectError(ProcessBuilder.Redirect.DISCARD).redirectInput(ProcessBuilder.Redirect.from(nullFile()))
                .start();
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (!p.waitFor(30, TimeUnit.SECONDS)) p.destroy();
            return lsofNames(out, server, skip);
        } catch (IOException e) {
            return false; // no lsof
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /** lsof -Fpn output: "p<pid>" lines, each followed by the "n<folder>" of its working folder. */
    static boolean lsofNames(String out, Path server, Set<Long> skip) {
        long pid = -1;
        for (String l : out.split("\n")) {
            if (l.startsWith("p")) {
                try {
                    pid = Long.parseLong(l.substring(1).strip());
                } catch (NumberFormatException e) {
                    pid = -1;
                }
            } else if (l.startsWith("n") && pid > 0 && !skip.contains(pid) && server.toString().equals(
                    server.getFileSystem().getPath(l.substring(1)).toString())) {
                return true;
            }
        }
        return false;
    }

    private static java.io.File nullFile() {
        return new java.io.File(Machine.WINDOWS ? "NUL" : "/dev/null");
    }
}
