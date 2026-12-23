package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;

/**
 * Starting, stopping and restarting the server. With a system service (SERVICE in dashboard.conf) it asks systemd,
 * which the installer allows for the server's account and this one service only. Without one it uses the updater's
 * START_COMMAND and STOP_COMMAND, and the game's own "stop" when there's no stop command. A stop or restart warns the
 * players first, for the updater's WARN_SECONDS: the warning goes into control.json, and CosmioCraft server tools shows
 * the countdown in each player's language; without the mod running, the warning is a chat line in the
 * language of the page it was asked for on (English when asked for in the game).
 * Nothing starts or stops while the updater runs. Every start, stop and restart is recorded, with who asked for it,
 * whether it worked or not.
 */
public final class Control {
    /** How long a stop may take before a restart gives up on starting the server again. */
    private static final long STOP_WAIT_MS = 600_000;
    /** How long after the start command the game's process may take to show itself. */
    private static final long START_SHOWS_MS = 30_000;

    private final Config config;
    private final Rcon.Console console;
    private final ActionNotes notes;
    private final UpdateLock update;
    private final BooleanSupplier gameUp;
    private final Warnings warnings;
    private volatile String doing;
    private volatile long doingSince;
    private volatile long due;
    private volatile long startedAt;
    private volatile Problem lastError;
    private volatile Notices notices = Notices.ENGLISH;
    private Thread worker;
    private String from;
    private String cancelledFrom;
    private boolean planned;
    /** How the last start, stop or restart from begin ended: done, cancelled or failed; null before the first. */
    private volatile String outcome;

    /**
     * What the players read in the chat before a stop or restart, in the language of the page that asked for it.
     * soon has {seconds} where the number goes.
     */
    public record Notices(String soon, String cancelled) {
        static final Notices ENGLISH = new Notices("Server %s in {seconds} seconds.", "Server %s canceled.");

        /** The page's texts, when they are plain one-line messages; English otherwise. */
        public static Notices of(String soon, String cancelled) {
            if (!fits(soon) || !soon.contains("{seconds}") || !fits(cancelled)) return ENGLISH;
            return new Notices(soon, cancelled);
        }

        private static boolean fits(String s) {
            return s != null && !s.isBlank() && s.length() <= 200 && s.chars().noneMatch(Character::isISOControl);
        }
    }

    /** Where the warning before a stop or restart goes. */
    public interface Warnings {
        /** Puts the warning under way into control.json; null takes it out. */
        void set(ServerFiles.Warning warning) throws IOException;

        /** Whether CosmioCraft server tools runs and shows the countdown itself. */
        boolean shownByMod();

        /** No control.json and no mod: the chat lines only (tests, and a dashboard without the mod's folder). */
        Warnings CHAT_ONLY = new Warnings() {
            @Override
            public void set(ServerFiles.Warning warning) {
            }

            @Override
            public boolean shownByMod() {
                return false;
            }
        };
    }

    /** gameUp: whether the game's process is still there or its console still answers. */
    public Control(Config config, Rcon.Console console, ActionNotes notes, UpdateLock update, BooleanSupplier gameUp) {
        this(config, console, notes, update, gameUp, Warnings.CHAT_ONLY);
    }

    public Control(Config config, Rcon.Console console, ActionNotes notes, UpdateLock update, BooleanSupplier gameUp,
        Warnings warnings) {
        this.config = config;
        this.console = console;
        this.notes = notes;
        this.update = update;
        this.gameUp = gameUp;
        this.warnings = warnings;
    }

    public boolean canStart() {
        return !config.service.isEmpty() || !config.commandNow("START_COMMAND", config.startCommand).isEmpty();
    }

    /** What systemd says about the service: active, activating, deactivating, inactive, failed; or null without one. */
    public String serviceState() {
        return config.service.isEmpty() ? null : service().state();
    }

    /** Restarts by the service that mean it gave up on a failing server: install.sh's start limit allows five starts. */
    static final int GAVE_UP_RESTARTS = 3;

    /**
     * Whether the service restarted a failing server again and again and then stopped trying (the start limit the
     * installer sets): its state is failed, and systemd has restarted it at least {@link #GAVE_UP_RESTARTS} times
     * since its last start by hand.
     */
    public boolean gaveUp() {
        return !config.service.isEmpty() && service().gaveUp();
    }

    /** What systemd said about the service, and when it was asked. */
    private record Service(String state, boolean gaveUp, long at) {}

    /** How long systemd's answer is good for: every open page asks for the server's state every few seconds. */
    private static final long SERVICE_FRESH_MS = 2000;
    private volatile Service service;

    /** Asks systemd, or gives its answer of the last two seconds; a start or stop from here asks anew. */
    private Service service() {
        Service known = service;
        long now = System.currentTimeMillis();
        if (known != null && now >= known.at() && now - known.at() < SERVICE_FRESH_MS) return known;
        Result r = run(List.of("systemctl", "is-active", config.service), 10);
        String out = r.output().strip();
        String state = out.isEmpty() ? "unknown" : out.lines().findFirst().orElse("unknown");
        boolean gaveUp = false;
        if (state.equals("failed")) {
            Result n = run(List.of("systemctl", "show", "-p", "NRestarts", "--value", config.service), 10);
            gaveUp = restartsFrom(n.output()) >= GAVE_UP_RESTARTS;
        }
        known = new Service(state, gaveUp, System.currentTimeMillis());
        service = known;
        return known;
    }

    /** systemd's NRestarts as "systemctl show --value" prints it; 0 for anything else. */
    static int restartsFrom(String output) {
        try {
            return Math.max(0, Integer.parseInt(output.strip().lines().findFirst().orElse("").strip()));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** Whether the start command ran moments ago: the game is on its way, though there is no sign of it yet. */
    public boolean justStarted() {
        return System.currentTimeMillis() - startedAt < START_SHOWS_MS;
    }

    public Map<String, Object> status() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("canStart", canStart());
        m.put("service", config.service.isEmpty() ? null : config.service);
        m.put("warnSeconds", config.warnSeconds);
        if (doing != null) {
            m.put("doing", doing);
            m.put("since", doingSince);
            if (due > 0) m.put("due", due);
        }
        if (lastError != null) m.put("error", lastError.toJson());
        return m;
    }

    /**
     * Starts one of start, stop or restart in the background. Throws when it can't start that now. from: the address
     * the request came from, for the record.
     */
    public void begin(String action, boolean running, Notices notices, String from) throws RequestError {
        begin(action, running, notices, from, false);
    }

    /** Starts the restart a plan set for now ({@link RestartPlan}): recorded as planned. */
    public void beginPlanned(boolean running, Notices notices) throws RequestError {
        begin("restart", running, notices, null, true);
    }

    /** Whether a start, stop or restart is under way. */
    public boolean busy() {
        return doing != null;
    }

    public String outcome() {
        return outcome;
    }

    private synchronized void begin(String action, boolean running, Notices notices, String from, boolean planned)
        throws RequestError {
        if (doing != null) {
            throw new RequestError("control.busy", "Another start, stop or restart is in progress.", "doing", doing);
        }
        switch (action) {
            case "start" -> {
                if (running) throw new RequestError("control.running", "The server is already running.");
                if (!canStart()) {
                    throw new RequestError("control.noStart", "No way to start this server is configured: "
                        + "no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
                }
            }
            case "stop", "restart" -> {
                if (!running) throw new RequestError("server.stopped", "The server is not running.");
                if (action.equals("restart") && !canStart()) {
                    throw new RequestError("control.noRestart", "No way to start this server again is "
                        + "configured: no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
                }
            }
            default -> throw Players.unknownAction();
        }
        update.refuse();
        this.notices = notices == null ? Notices.ENGLISH : notices;
        this.from = from;
        this.planned = planned;
        this.cancelledFrom = null;
        this.outcome = null;
        doing = switch (action) {
            case "start" -> "starting";
            case "stop" -> "stopping";
            default -> "restarting";
        };
        doingSince = System.currentTimeMillis();
        // Set here, not only in warn(): a call-off right after the request must find the warning under way.
        due = action.equals("start") || config.warnSeconds <= 0 ? 0 : doingSince + config.warnSeconds * 1000L;
        lastError = null;
        worker = Thread.ofVirtual().name("control").start(() -> work(action));
    }

    /**
     * Calls off a stop or restart that is still warning the players, and waits (up to five seconds) until it has
     * ended, so that a start, stop or restart asked for next is not refused as one in progress. from: who asked.
     */
    public boolean cancel(String from) {
        Thread w;
        synchronized (this) {
            if (doing == null || due == 0 || System.currentTimeMillis() >= due || worker == null) return false;
            cancelledFrom = from;
            w = worker;
            w.interrupt();
        }
        try {
            w.join(5000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return true;
    }

    /**
     * Stops the server for the World page (a restore, a new world) and returns once the game has exited. No warning:
     * those run only while no one is online. Recorded like any stop.
     */
    public void stopForWorld(String from) throws IOException, InterruptedException, RequestError {
        hold("stopping");
        try {
            stop();
            waitUntilDown();
            notes.note(null, "stopped", "Server stopped from the dashboard", fromDetail(from));
        } catch (IOException e) {
            lastError = Problem.of(e);
            throw e;
        } finally {
            letGo();
        }
    }

    /** Starts the server for the World page; returns once it is starting. Recorded like any start. */
    public void startForWorld(String from) throws IOException, RequestError {
        if (!canStart()) {
            throw new RequestError("control.noStart", "No way to start this server is configured: "
                + "no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
        }
        hold("starting");
        try {
            start();
            notes.note(null, "started", "Server started from the dashboard", fromDetail(from));
        } catch (IOException e) {
            lastError = Problem.of(e);
            throw e;
        } finally {
            letGo();
        }
    }

    private synchronized void hold(String what) throws RequestError {
        if (doing != null) {
            throw new RequestError("control.busy", "Another start, stop or restart is in progress.", "doing", doing);
        }
        doing = what;
        doingSince = System.currentTimeMillis();
        lastError = null;
    }

    private synchronized void letGo() {
        console.speak();
        doing = null;
        due = 0;
    }

    private static Map<String, Object> fromDetail(String from) {
        Map<String, Object> d = new LinkedHashMap<>();
        if (from != null) d.put("from", from);
        return d;
    }

    private void work(String action) {
        Map<String, Object> detail = new LinkedHashMap<>();
        if (from != null) detail.put("from", from);
        if (planned) detail.put("planned", true);
        boolean mod = warnings.shownByMod();
        try {
            if (!action.equals("start")) {
                warn(action, mod);
                due = 0;
            }
            switch (action) {
                case "start" -> start();
                case "stop" -> {
                    stop();
                    waitUntilDown();
                }
                default -> {
                    if (!config.service.isEmpty()) {
                        console.quiet(STOP_WAIT_MS);
                        systemctl("restart");
                    } else {
                        // The old game must be gone before the new one starts: two on one world damage it.
                        stop();
                        waitUntilDown();
                        start();
                    }
                }
            }
            String what = switch (action) {
                case "start" -> "started";
                case "stop" -> "stopped";
                default -> "restarted";
            };
            notes.note(null, what, "Server " + what + " from the dashboard" + (planned ? " as planned" : ""), detail);
            outcome = "done";
        } catch (InterruptedException e) {
            outcome = "cancelled";
            // The mod says "called off" when the warning leaves control.json before its time.
            setWarning(null);
            if (!mod) say(english(notices.cancelled(), action));
            Map<String, Object> d = new LinkedHashMap<>();
            if (cancelledFrom != null) d.put("from", cancelledFrom);
            notes.note(null, action + "Cancelled", "Server " + action + " canceled from the dashboard", d);
        } catch (IOException e) {
            outcome = "failed";
            lastError = Problem.of(e);
            detail.put("problem", lastError.toJson());
            notes.note(null, action + "Failed", "Server " + action + " from the dashboard failed: " + e.getMessage(),
                detail);
        } finally {
            setWarning(null);
            synchronized (this) {
                letGo();
                worker = null;
            }
        }
    }

    /**
     * Warns the players, then waits WARN_SECONDS. The warning goes into control.json, where the mod counts down in each
     * player's language (10 and 5 minutes, 1 minute, 30 and 10 seconds); without the mod, a chat line now and ten
     * seconds before ({@link Notices}).
     */
    private void warn(String action, boolean mod) throws InterruptedException {
        int seconds = config.warnSeconds;
        if (seconds <= 0) return;
        due = System.currentTimeMillis() + seconds * 1000L;
        setWarning(new ServerFiles.Warning(action.equals("stop") ? "stop" : "restart", due));
        String soon = english(notices.soon(), action);
        if (!mod) say(soon.replace("{seconds}", String.valueOf(seconds)));
        if (seconds > 10) {
            Thread.sleep((seconds - 10) * 1000L);
            if (!mod) say(soon.replace("{seconds}", "10"));
            Thread.sleep(10_000);
        } else {
            Thread.sleep(seconds * 1000L);
        }
    }

    private void setWarning(ServerFiles.Warning warning) {
        try {
            warnings.set(warning);
        } catch (IOException e) {
            // Without control.json the mod shows no countdown; the stop or restart goes ahead all the same.
            System.err.println("dashboard: writing the warning to control.json failed: " + e.getMessage());
        }
    }

    /** The English notices name the action; a page's own texts are already for that action. */
    private String english(String text, String action) {
        return notices == Notices.ENGLISH ? String.format(text, action.equals("stop") ? "stop" : "restart") : text;
    }

    private void say(String text) {
        try {
            console.run("say " + text);
        } catch (IOException ignored) {
            // Without RCON there is no chat to warn in; the action goes ahead.
        }
    }

    private void start() throws IOException {
        console.speak();
        if (!config.service.isEmpty()) {
            systemctl("start");
        } else {
            shell(config.commandNow("START_COMMAND", config.startCommand), false);
            startedAt = System.currentTimeMillis();
        }
    }

    private void stop() throws IOException {
        startedAt = 0;
        if (!config.service.isEmpty()) {
            console.quiet(STOP_WAIT_MS);
            systemctl("stop");
        } else if (!config.commandNow("STOP_COMMAND", config.stopCommand).isEmpty()) {
            console.quiet(STOP_WAIT_MS);
            shell(config.commandNow("STOP_COMMAND", config.stopCommand), true);
        } else {
            try {
                console.run("stop");
            } catch (Problem p) {
                // The game may close the console before it answers "stop".
                if (!p.code().equals("rcon.unknown")) throw p;
            }
            console.quiet(STOP_WAIT_MS);
        }
    }

    /** Without systemd, which waits itself: waits until the game has exited, ten minutes at most. */
    private void waitUntilDown() throws IOException, InterruptedException {
        if (!config.service.isEmpty()) return;
        long until = System.currentTimeMillis() + STOP_WAIT_MS;
        while (gameUp.getAsBoolean()) {
            if (System.currentTimeMillis() > until) {
                throw new Problem("control.stopTimeout", "The server was still running ten minutes after the stop.");
            }
            Thread.sleep(1000);
        }
    }

    private void systemctl(String verb) throws IOException {
        // A start from here is a new attempt: it first clears systemd's count of failed starts. The installer's start
        // limit counts starts by hand too, and refuses one for up to half an hour after a server that failed at every
        // start. Where the dashboard isn't allowed to (a polkit rule from before the limit), there is no limit either.
        if (!verb.equals("stop")) run(List.of("systemctl", "--no-ask-password", "reset-failed", config.service), 10);
        // A start puts in an update downloaded while the server ran first (the service's drop-in from install.sh, up to
        // 30 minutes with the copy of the world), and systemctl waits for that.
        service = null;
        Result r = run(List.of("systemctl", "--no-ask-password", verb, config.service), verb.equals("stop") ? 600 : 1800);
        service = null;
        if (r.code() != 0) {
            String out = r.output().strip();
            if (out.toLowerCase(Locale.ROOT).contains("access denied") || out.contains("authentication")) {
                throw new Problem("systemd.denied", "systemd denied " + verb + " for " + config.service
                    + ". The installer's polkit rule grants it; see the server guide.", "verb", verb,
                    "service", config.service);
            }
            throw new Problem("systemd.failed", "systemctl " + verb + " " + config.service + " failed: " + out,
                "verb", verb, "service", config.service, "detail", out);
        }
    }

    /** Runs one of the updater's commands in the server folder, the way the updater does. */
    private void shell(String command, boolean wait) throws IOException {
        List<String> cmd = Machine.WINDOWS ? List.of("cmd.exe", "/c", command) : List.of("/bin/sh", "-c", command);
        ProcessBuilder pb = new ProcessBuilder(cmd).directory(config.server.toFile());
        pb.redirectErrorStream(true);
        if (!wait) {
            pb.redirectOutput(ProcessBuilder.Redirect.DISCARD);
            pb.start();
            return;
        }
        Result r = run(pb, 600);
        if (r.code() != 0) {
            String out = r.output().strip();
            throw new Problem("command.failed", "The command failed: " + out, "detail", out);
        }
    }

    record Result(int code, String output) {}

    static Result run(List<String> command, int seconds) {
        return run(new ProcessBuilder(command).redirectErrorStream(true), seconds);
    }

    /** The most of a command's output kept: the rest is read and dropped, so the command never blocks on it. */
    private static final int OUTPUT_KEPT = 64 * 1024;

    /**
     * Runs a command for at most this many seconds. Its output is read on another thread: reading it here would wait
     * for the output to close, which a hung command, or a child it leaves running with the output open, never does,
     * and the time limit would never come.
     */
    private static Result run(ProcessBuilder pb, int seconds) {
        try {
            pb.redirectErrorStream(true);
            Process p = pb.start();
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            Thread reader = Thread.ofPlatform().daemon().name("control-output").start(() -> {
                byte[] buf = new byte[8192];
                try (java.io.InputStream in = p.getInputStream()) {
                    for (int n; (n = in.read(buf)) >= 0; ) {
                        synchronized (out) {
                            out.write(buf, 0, Math.max(0, Math.min(n, OUTPUT_KEPT - out.size())));
                        }
                    }
                } catch (IOException ignored) {
                    // the output closed under the reader: what came before it is kept
                }
            });
            if (!p.waitFor(seconds, TimeUnit.SECONDS)) {
                p.descendants().forEach(ProcessHandle::destroyForcibly);
                p.destroyForcibly();
                return new Result(-1, "Timed out after " + seconds + " s.");
            }
            // A child left running may keep the output open: what came within a second of the end is enough.
            reader.join(1000);
            synchronized (out) {
                return new Result(p.exitValue(), out.toString(StandardCharsets.UTF_8));
            }
        } catch (IOException e) {
            return new Result(-1, e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Result(-1, "Interrupted.");
        }
    }
}
