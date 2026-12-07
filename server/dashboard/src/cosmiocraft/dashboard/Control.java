package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Starting, stopping and restarting the server. With a system service (SERVICE in dashboard.conf) it asks systemd,
 * which the installer allows for the server's account and this one service only. Without one it uses the updater's
 * START_COMMAND and STOP_COMMAND, and the game's own "stop" when there's no stop command. A stop or restart warns the
 * players first, for the updater's WARN_SECONDS.
 */
public final class Control {
    public interface Console {
        String run(String command) throws IOException;
    }

    private final Config config;
    private final Console console;
    private final LogBook log;
    private volatile String doing;
    private volatile long doingSince;
    private volatile long due;
    private volatile Problem lastError;
    private volatile Notices notices = Notices.ENGLISH;
    private Thread worker;

    /**
     * What the players read in the chat before a stop or restart, in the language of the page that asked for it.
     * soon has {seconds} where the number goes.
     */
    public record Notices(String soon, String cancelled) {
        static final Notices ENGLISH = new Notices("Server %s in {seconds} seconds.", "Server %s cancelled.");

        /** The page's texts, when they are plain one-line messages; English otherwise. */
        public static Notices of(String soon, String cancelled) {
            if (!fits(soon) || !soon.contains("{seconds}") || !fits(cancelled)) return ENGLISH;
            return new Notices(soon, cancelled);
        }

        private static boolean fits(String s) {
            return s != null && !s.isBlank() && s.length() <= 200 && s.chars().noneMatch(Character::isISOControl);
        }
    }

    public Control(Config config, Console console, LogBook log) {
        this.config = config;
        this.console = console;
        this.log = log;
    }

    public boolean canStart() {
        return !config.service.isEmpty() || !config.startCommand.isEmpty();
    }

    /** What systemd says about the service: active, activating, deactivating, inactive, failed; or null without one. */
    public String serviceState() {
        if (config.service.isEmpty()) return null;
        Result r = run(List.of("systemctl", "is-active", config.service), 10);
        String s = r.output().strip();
        return s.isEmpty() ? "unknown" : s.lines().findFirst().orElse("unknown");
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

    /** Starts one of start, stop or restart in the background. Throws when it can't start that now. */
    public synchronized void begin(String action, boolean running, Notices notices) throws Players.ActionException {
        if (doing != null) {
            throw new Players.ActionException("control.busy", "Another start, stop or restart is in progress.",
                "doing", doing);
        }
        switch (action) {
            case "start" -> {
                if (running) throw new Players.ActionException("control.running", "The server is already running.");
                if (!canStart()) {
                    throw new Players.ActionException("control.noStart", "No way to start this server is configured: "
                        + "no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
                }
            }
            case "stop", "restart" -> {
                if (!running) throw new Players.ActionException("server.stopped", "The server is not running.");
                if (action.equals("restart") && !canStart()) {
                    throw new Players.ActionException("control.noRestart", "No way to start this server again is "
                        + "configured: no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
                }
            }
            default -> throw Players.unknownAction();
        }
        this.notices = notices == null ? Notices.ENGLISH : notices;
        doing = switch (action) {
            case "start" -> "starting";
            case "stop" -> "stopping";
            default -> "restarting";
        };
        doingSince = System.currentTimeMillis();
        lastError = null;
        worker = Thread.ofVirtual().name("control").start(() -> work(action));
    }

    /** Calls off a stop or restart that is still warning the players. */
    public synchronized boolean cancel() {
        if (doing == null || due == 0 || System.currentTimeMillis() >= due || worker == null) return false;
        worker.interrupt();
        return true;
    }

    private void work(String action) {
        try {
            if (!action.equals("start")) {
                warn(action);
                due = 0;
            }
            switch (action) {
                case "start" -> start();
                case "stop" -> stop();
                default -> {
                    if (!config.service.isEmpty()) {
                        systemctl("restart");
                    } else {
                        stop();
                        start();
                    }
                }
            }
            String what = switch (action) {
                case "start" -> "started";
                case "stop" -> "stopped";
                default -> "restarted";
            };
            log.note(LogBook.DASHBOARD, null, "Server " + what + " from the dashboard", Map.of("what", what));
        } catch (InterruptedException e) {
            say(english(notices.cancelled(), action));
        } catch (IOException e) {
            lastError = Problem.of(e);
        } finally {
            synchronized (this) {
                doing = null;
                due = 0;
                worker = null;
            }
        }
    }

    /** Tells the players, then waits WARN_SECONDS, with a last word ten seconds before. */
    private void warn(String action) throws InterruptedException {
        int seconds = config.warnSeconds;
        if (seconds <= 0) return;
        due = System.currentTimeMillis() + seconds * 1000L;
        String soon = english(notices.soon(), action);
        say(soon.replace("{seconds}", String.valueOf(seconds)));
        if (seconds > 10) {
            Thread.sleep((seconds - 10) * 1000L);
            say(soon.replace("{seconds}", "10"));
            Thread.sleep(10_000);
        } else {
            Thread.sleep(seconds * 1000L);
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
        if (!config.service.isEmpty()) {
            systemctl("start");
        } else {
            shell(config.startCommand, false);
        }
    }

    private void stop() throws IOException {
        if (!config.service.isEmpty()) {
            systemctl("stop");
        } else if (!config.stopCommand.isEmpty()) {
            shell(config.stopCommand, true);
        } else {
            console.run("stop");
        }
    }

    private void systemctl(String verb) throws IOException {
        Result r = run(List.of("systemctl", "--no-ask-password", verb, config.service), 600);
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
        boolean windows = System.getProperty("os.name").toLowerCase(Locale.ROOT).startsWith("windows");
        List<String> cmd = windows ? List.of("cmd.exe", "/c", command) : List.of("/bin/sh", "-c", command);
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

    private static Result run(List<String> command, int seconds) {
        return run(new ProcessBuilder(command).redirectErrorStream(true), seconds);
    }

    private static Result run(ProcessBuilder pb, int seconds) {
        try {
            pb.redirectErrorStream(true);
            Process p = pb.start();
            byte[] out = p.getInputStream().readAllBytes();
            if (!p.waitFor(seconds, TimeUnit.SECONDS)) {
                p.destroyForcibly();
                return new Result(-1, "Timed out after " + seconds + " s.");
            }
            return new Result(p.exitValue(), new String(out, StandardCharsets.UTF_8));
        } catch (IOException e) {
            return new Result(-1, e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Result(-1, "Interrupted.");
        }
    }
}
