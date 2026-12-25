package cosmiocraft.dashboard;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The pack's update from the Server page. The release's own update script runs as a job of the dashboard, the way its
 * owner runs it in a terminal, with --yes and no input: "check" shows what the newest release would change and
 * changes nothing; "update" downloads it, to go in at the server's next start while the server runs, or at once while
 * it is stopped. One job at a time, and none beside a start, stop, backup or world job of the dashboard.
 *
 * <p>The job's output is kept in the dashboard's folder (update.log), and the plan the updater writes for the page
 * beside it (update-report.json, see {@link UpdateReport}). The page shows where a job is from the updater's step
 * lines, and what stopped it from its STOPPED line, in the updater's own English.
 *
 * <p>With a system service, a downloaded update goes in through the service's start step, which install.sh makes
 * since 1.3.0. A service without the step is updated from a terminal, and the page says so. A real update, done or
 * failed, is an action in the logbook; a check is not.
 */
public final class PackUpdate {
    /** Runs a program to its end, with its output in a file, and returns its exit status; the tests have their own. */
    interface Launcher {
        int run(List<String> command, Path folder, Map<String, String> env, Path output) throws IOException, InterruptedException;
    }

    /** The server as a job needs to know it. */
    interface Server {
        /** Throws when the dashboard starts, stops, backs up or restores: an update never runs beside those. */
        void refuseBusy() throws RequestError;

        /** Whether the game runs: an update then waits for its next start. */
        boolean running();

        /** What systemd says about the server's service, or null without one. */
        String serviceState();
    }

    /** How long systemd's answer about the service's start step is good for. */
    private static final long SERVICE_FRESH_MS = 60_000;
    /** The most of the updater's output read for the page: its end, where the current step and a stop are. */
    private static final int OUTPUT_READ = 64 * 1024;
    private static final int LINES_KEPT = 200;
    private static final int MESSAGE_MAX = 600;
    private static final Pattern COUNT = Pattern.compile("\\[([0-9]+)/([0-9]+)\\] ");

    private final Config config;
    private final Pack pack;
    private final UpdateLock lock;
    private final ActionNotes notes;
    private final Server server;
    private final Launcher launcher;
    private final Path output;
    private final Path report;

    /** A job under way: check or update, the release it is for, and when it began. */
    private record Job(String kind, String version, long since) {}

    /**
     * A job that ended. message: what stopped it. plan: the updater's report, or lines: its own words where the
     * release that was checked writes no report. outcome, of an update: installed, or waiting for the next start.
     */
    private record Done(String kind, String version, long at, boolean ok, String message, Map<String, Object> plan,
                        List<String> lines, String outcome) {}

    // Read without this object's lock: the dashboard asks whether an update runs while it holds locks of its own.
    private volatile Job job;
    private volatile Done last;
    private volatile Boolean serviceStep;
    private volatile long serviceAsked;

    public PackUpdate(Config config, Pack pack, UpdateLock lock, ActionNotes notes, Server server) {
        this(config, pack, lock, notes, server, PackUpdate::launch);
    }

    PackUpdate(Config config, Pack pack, UpdateLock lock, ActionNotes notes, Server server, Launcher launcher) {
        this.config = config;
        this.pack = pack;
        this.lock = lock;
        this.notes = notes;
        this.server = server;
        this.launcher = launcher;
        this.output = config.data.resolve("update.log");
        this.report = config.data.resolve("update-report.json");
    }

    public boolean busy() {
        return job != null;
    }

    /** Whether the Server page can update the pack on this machine. */
    public boolean can() {
        return cannot() == null;
    }

    /**
     * For the Server page: whether the dashboard can run the updater here ("can"; else "cannot": script, when this
     * release has no updater, or service, when the service has no start step), the job under way with its stage,
     * and the last job that ended.
     */
    public Map<String, Object> toJson() {
        String cannot = cannot();
        Job running = job;
        Done done = last;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("can", cannot == null);
        if (cannot != null) m.put("cannot", cannot);
        if (running != null) {
            Map<String, Object> j = new LinkedHashMap<>();
            j.put("kind", running.kind());
            j.put("version", running.version());
            j.put("since", running.since());
            j.putAll(stage(tail(output)));
            m.put("job", j);
        }
        if (done != null) {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("kind", done.kind());
            l.put("version", done.version());
            l.put("at", done.at());
            l.put("ok", done.ok());
            if (done.message() != null) l.put("message", done.message());
            if (done.plan() != null) l.put("plan", done.plan());
            if (done.lines() != null) l.put("lines", done.lines());
            if (done.outcome() != null) l.put("outcome", done.outcome());
            m.put("last", l);
        }
        return m;
    }

    /** Starts a check or an update to the newest release; it runs on its own thread, and the page follows it. */
    public void start(String kind, String from) throws RequestError {
        if (!"check".equals(kind) && !"update".equals(kind)) {
            throw new RequestError("request.incomplete", "The request needs check or update.");
        }
        if (cannot() != null) {
            throw new RequestError("update.cannot", "This server is updated from a terminal, with " + config.updateCommand() + ".",
                "command", config.updateCommand());
        }
        // Asks GitHub again when the last answer is old: the page may be older than the dashboard's last start.
        Map<String, Object> status = pack.status(true);
        String installed = Json.string(status.get("installed"));
        String waiting = Json.string(status.get("pending"));
        String latest = Json.string(Json.object(status.get("latest")).get("version"));
        boolean newer = latest != null && Pack.older(installed, latest) && (waiting == null || Pack.older(waiting, latest));
        if (!newer) throw new RequestError("update.none", "No newer release of the pack is known.");
        Job mine;
        synchronized (this) {
            if (job != null) {
                throw new RequestError("update.running",
                    "An update of the server is running. Start, stop, restart and backups wait until it finishes.");
            }
            lock.refuse();
            server.refuseBusy();
            if (kind.equals("update") && !server.running()) {
                // A service between two tries at a start would start the game while the files change.
                String state = server.serviceState();
                if (state != null && !state.equals("inactive") && !state.equals("failed")) {
                    throw new RequestError("control.busy", "The server's service is starting or stopping.", "doing", state);
                }
            }
            mine = new Job(kind, latest, System.currentTimeMillis());
            job = mine;
        }
        Thread.ofPlatform().daemon().name("pack-update").start(() -> run(mine, installed, from));
    }

    private void run(Job mine, String installed, String from) {
        int status = -1;
        String message = null;
        try {
            Files.createDirectories(output.getParent());
            Files.deleteIfExists(output);
            Files.deleteIfExists(report);
            Map<String, String> env = new LinkedHashMap<>();
            env.put(UpdateReport.ENV, report.toString());
            // The updater runs on the Java the dashboard runs on, which the installer checked.
            ProcessHandle.current().info().command().ifPresent(java -> env.put("JAVA", java));
            status = launcher.run(command(config.server, Machine.WINDOWS, mine.kind().equals("check"), System.getenv()),
                config.server, env, output);
        } catch (IOException | RuntimeException e) {
            message = e.getMessage() == null ? e.toString() : e.getMessage();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            message = "the dashboard is stopping";
        }
        boolean ok = status == 0 && message == null;
        String text = tail(output);
        if (!ok && message == null) message = stopped(text, status);
        Map<String, Object> plan = ok ? readReport() : null;
        List<String> lines = ok && plan == null && mine.kind().equals("check") ? planLines(text) : null;
        String outcome = null;
        if (ok && mine.kind().equals("update")) {
            outcome = mine.version().equals(pack.installed()) ? "installed" : "waiting";
        }
        Done done = new Done(mine.kind(), mine.version(), System.currentTimeMillis(), ok, message, plan, lines, outcome);
        last = done;
        job = null;
        if (mine.kind().equals("update")) record(done, installed, from);
    }

    private void record(Done done, String installed, String from) {
        String name = Json.string(pack.release().getOrDefault("name", "CosmioCraft"));
        Map<String, Object> d = new LinkedHashMap<>();
        if (from != null) d.put("from", from);
        d.put("version", done.version());
        if (installed != null) d.put("before", installed);
        if (!done.ok()) {
            d.put("detail", done.message());
            notes.note(null, "updateFailed", "The update to " + name + " " + done.version() + " stopped: " + done.message(), d);
        } else if ("installed".equals(done.outcome())) {
            notes.note(null, "updateInstalled", "Updated the server to " + name + " " + done.version(), d);
        } else {
            notes.note(null, "updateDownloaded", "Downloaded " + name + " " + done.version() + " for the server's next start", d);
        }
    }

    /** Why the dashboard can't run the updater here, or null when it can. */
    private String cannot() {
        Path scripts = config.server.resolve("cosmiocraft").resolve("release").resolve("server");
        if (!Files.isRegularFile(scripts.resolve(Machine.WINDOWS ? "update.ps1" : "update.sh"))
            || !Files.isRegularFile(scripts.resolve("dashboard.jar"))) {
            return "script";
        }
        if (!config.service.isEmpty() && !serviceHasStartStep()) return "service";
        return null;
    }

    /** Whether the service puts a waiting update in at its start: install.sh's drop-in file (1.3.0 and later). */
    private boolean serviceHasStartStep() {
        Boolean known = serviceStep;
        long now = System.currentTimeMillis();
        if (known != null && now >= serviceAsked && now - serviceAsked < SERVICE_FRESH_MS) return known;
        Control.Result r = Control.run(List.of("systemctl", "show", "-p", "ExecStartPre", "--value", config.service), 10);
        known = r.code() == 0 && r.output().contains("--at-start");
        serviceStep = known;
        serviceAsked = System.currentTimeMillis();
        return known;
    }

    /** The release's update script as its owner runs it in the server folder, answering yes to what it asks. */
    static List<String> command(Path server, boolean windows, boolean check, Map<String, String> env) {
        Path scripts = server.resolve("cosmiocraft").resolve("release").resolve("server");
        List<String> c = new ArrayList<>();
        if (windows) {
            String root = env.getOrDefault("SystemRoot", "C:\\Windows");
            c.addAll(List.of(Path.of(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe").toString(), "-NoProfile",
                "-ExecutionPolicy", "Bypass", "-File", scripts.resolve("update.ps1").toString(), "-ServerDir",
                server.toString(), "-Yes"));
            if (check) c.add("-Check");
        } else {
            c.addAll(List.of("bash", scripts.resolve("update.sh").toString(), "--server-dir", server.toString(), "--yes"));
            if (check) c.add("--check");
        }
        return c;
    }

    /**
     * The real launcher. The output goes to the file and the input is closed, so the updater prints plain lines with
     * no meter, and a question it would ask (none with --yes) stops it instead of waiting.
     */
    static int launch(List<String> command, Path folder, Map<String, String> env, Path output)
            throws IOException, InterruptedException {
        ProcessBuilder pb = new ProcessBuilder(command).directory(folder.toFile());
        pb.environment().putAll(env);
        pb.environment().remove("COSMIOCRAFT_TERMINAL");
        pb.environment().remove("COSMIOCRAFT_COLOR");
        pb.redirectErrorStream(true).redirectOutput(output.toFile())
            .redirectInput(ProcessBuilder.Redirect.from(new File(Machine.WINDOWS ? "NUL" : "/dev/null")));
        // Interrupted (the dashboard stops), the updater goes on by itself: it holds the server's lock, and finishes
        // or undoes what it began.
        return pb.start().waitFor();
    }

    /** The end of the updater's output so far; empty when there is none. */
    private static String tail(Path file) {
        try (RandomAccessFile f = new RandomAccessFile(file.toFile(), "r")) {
            long length = f.length();
            byte[] end = new byte[(int) Math.min(length, OUTPUT_READ)];
            f.seek(length - end.length);
            f.readFully(end);
            return new String(end, StandardCharsets.UTF_8).replace("\r", "");
        } catch (IOException | RuntimeException e) {
            return "";
        }
    }

    /**
     * Where a job is, from the updater's output: "stage" by its last step line (release: the release's download;
     * compare: its files against the server's; mods and packs: their downloads; world: the world's backup; files: the
     * update going in; start before the first step), and "done" and "total" from the last "[3/12]" of that step.
     */
    static Map<String, Object> stage(String text) {
        String step = null;
        int done = 0;
        int total = 0;
        for (String raw : text.split("\n")) {
            String l = raw.strip();
            if (l.startsWith("== ")) {
                step = l.substring(3).strip();
                done = 0;
                total = 0;
                continue;
            }
            Matcher m = COUNT.matcher(l);
            if (m.lookingAt()) {
                try {
                    done = Integer.parseInt(m.group(1));
                    total = Integer.parseInt(m.group(2));
                } catch (NumberFormatException e) {
                    done = 0;
                    total = 0;
                }
            }
        }
        // The dashboard on a server reads the lines of the release it updates to, so an updater's step lines can
        // only change once the dashboards in use read both forms: letter case is left out of the comparison.
        String said = step == null ? null : step.toLowerCase(Locale.ROOT);
        String stage;
        if (said == null) stage = "start";
        else if (said.matches("downloading [0-9]+ mods?")) stage = "mods";
        else if (said.matches("downloading [0-9]+ gun packs?")) stage = "packs";
        else if (said.startsWith("downloading ")) stage = "release";
        else if (said.startsWith("backing up the world")) stage = "world";
        else if (said.equals("updating") || said.startsWith("ready for the next start")) stage = "files";
        else stage = "compare";
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("stage", stage);
        if (total > 0) {
            m.put("done", done);
            m.put("total", total);
        }
        return m;
    }

    /** What stopped the updater, in its own words: what follows its last "STOPPED: ", else its last line. */
    static String stopped(String text, int status) {
        int at = text.lastIndexOf("STOPPED: ");
        String m;
        if (at >= 0) {
            m = text.substring(at + 9);
        } else {
            String[] all = text.strip().split("\n");
            m = all[all.length - 1];
        }
        m = m.strip().replaceAll("\\s+", " ");
        if (m.isEmpty()) m = "the updater ended with status " + status + ".";
        return m.length() > MESSAGE_MAX ? m.substring(0, MESSAGE_MAX) + "..." : m;
    }

    /** A check's own lines after its last step line, for a release whose updater writes no report. */
    static List<String> planLines(String text) {
        List<String> out = new ArrayList<>();
        for (String raw : text.split("\n")) {
            String l = raw.strip();
            if (l.startsWith("== ")) {
                out.clear();
            } else if (!l.isEmpty() && !starts(l, "Check only:") && !starts(l, "Server folder:") && out.size() < LINES_KEPT) {
                out.add(l);
            }
        }
        return out;
    }

    /** Whether a line starts with a label of the updater's, whatever its letter case. */
    private static boolean starts(String line, String label) {
        return line.regionMatches(true, 0, label, 0, label.length());
    }

    private Map<String, Object> readReport() {
        try {
            if (!Files.isRegularFile(report)) return null;
            return Json.object(Json.parse(Files.readString(report, StandardCharsets.UTF_8)));
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }
}
