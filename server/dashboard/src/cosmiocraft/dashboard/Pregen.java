package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pregeneration with Chunky, a server mod in the pack: one task per dimension, started, paused, continued and
 * cancelled over RCON, and its progress read from the line Chunky writes to the server log every second while a task
 * runs ("[Chunky] Task running for minecraft:overworld. Processed: 1234 chunks (5.67%), ETA: 0:12:34, Rate: 98.7 cps,
 * Current: 12, -34", Chunky 1.4's English texts). Chunky writes its decimals in the server's locale, so "5,67" is read
 * as 5.67. The answers to the dashboard's own commands say when a task was started, paused, continued or cancelled.
 */
public final class Pregen {
    private static final String NUMBER = "([\\d]+(?:[.,]\\d+)?)";
    private static final Pattern RUNNING = Pattern.compile("Task running for (\\S+)\\. Processed: (\\d+) chunks \\("
        + NUMBER + "%\\), ETA: (\\d+):(\\d+):(\\d+), Rate: " + NUMBER + " cps");
    private static final Pattern FINISHED = Pattern.compile("Task finished for (\\S+)\\. Processed: (\\d+) chunks \\("
        + NUMBER + "%\\), Total time: (\\d+):(\\d+):(\\d+)");
    private static final Pattern STOPPED = Pattern.compile("Task stopped for (\\S+)\\.");
    private static final Pattern STARTED = Pattern.compile("Task started in (\\S+) for the");
    private static final Pattern PAUSED = Pattern.compile("Task paused for (\\S+)\\.");
    private static final Pattern CONTINUING = Pattern.compile("Task continuing for (\\S+)\\.");
    private static final Pattern CANCELLED = Pattern.compile("Task cancelled for (\\S+)\\.");
    private static final Pattern DIMENSION = Pattern.compile("[a-z0-9_.-]+:[a-z0-9_./-]+");
    /** A player's chat line or emote, which can hold the same words as Chunky's. */
    private static final Pattern CHAT = Pattern.compile("^(?:\\[Not Secure\\] )?(?:<[^>\\s]+> |\\* \\S+ )");

    /**
     * A dimension's task as last seen. state: running, paused, stopped (by something else than the dashboard, or the
     * server stopping), done or cancelled. eta and took: seconds. radius: blocks, when the dashboard started it.
     */
    public record Task(String dimension, String state, long chunks, double percent, long eta, double rate, long took,
                       long time, Integer radius) {
        Task with(String newState, long at) {
            return new Task(dimension, newState, chunks, percent, newState.equals("running") ? eta : 0,
                newState.equals("running") ? rate : 0, took, at, radius);
        }

        Map<String, Object> toJson(boolean serverRunning) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("dimension", dimension);
            m.put("state", state.equals("running") && !serverRunning ? "stopped" : state);
            m.put("chunks", chunks);
            m.put("percent", percent);
            if (eta > 0) m.put("eta", eta);
            if (rate > 0) m.put("rate", rate);
            if (took > 0) m.put("took", took);
            m.put("time", time);
            if (radius != null) m.put("radius", radius);
            return m;
        }
    }

    private final Path mods;
    private final Map<String, Task> tasks = new ConcurrentHashMap<>();
    private volatile boolean caughtUp;

    public Pregen(Path server) {
        this.mods = server.resolve("mods");
    }

    /** Whether Chunky is in the server's mods folder. */
    public boolean installed() {
        if (!Files.isDirectory(mods)) return false;
        try (DirectoryStream<Path> dir = Files.newDirectoryStream(mods, "*.jar")) {
            for (Path p : dir) if (p.getFileName().toString().toLowerCase(Locale.ROOT).startsWith("chunky")) return true;
        } catch (IOException ignored) {
            // not readable: not known to be there
        }
        return false;
    }

    /** Reads the log lines the dashboard already had before it began listening, once. */
    public void catchUp(List<LogBook.Line> lines) {
        if (caughtUp) return;
        caughtUp = true;
        for (LogBook.Line l : lines) feed(l.text(), l.time());
    }

    /**
     * Takes one line of the log, or an answer to a command; returns whether it was one of Chunky's task lines. A chat
     * line never counts, and neither does a line with a number too long to be Chunky's.
     */
    public boolean feed(String text, long time) {
        if (CHAT.matcher(text).lookingAt()) return false;
        try {
            return read(text, time);
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private boolean read(String text, long time) {
        Matcher m = RUNNING.matcher(text);
        if (m.find()) {
            Task old = tasks.get(m.group(1));
            if (old != null && time < old.time()) return true;
            long eta = Long.parseLong(m.group(4)) * 3600 + Long.parseLong(m.group(5)) * 60 + Long.parseLong(m.group(6));
            tasks.put(m.group(1), new Task(m.group(1), "running", Long.parseLong(m.group(2)), decimal(m.group(3)), eta,
                decimal(m.group(7)), 0, time, old == null ? null : old.radius()));
            return true;
        }
        m = FINISHED.matcher(text);
        if (m.find()) {
            Task old = tasks.get(m.group(1));
            if (old != null && time < old.time()) return true;
            long took = Long.parseLong(m.group(4)) * 3600 + Long.parseLong(m.group(5)) * 60 + Long.parseLong(m.group(6));
            tasks.put(m.group(1), new Task(m.group(1), "done", Long.parseLong(m.group(2)), decimal(m.group(3)), 0, 0,
                took, time, old == null ? null : old.radius()));
            return true;
        }
        m = STOPPED.matcher(text);
        if (m.find()) {
            Task old = tasks.get(m.group(1));
            if (old != null && time < old.time()) return true;
            // After the dashboard's own pause or cancel, that is what the stop was.
            if (old == null) tasks.put(m.group(1), new Task(m.group(1), "stopped", 0, 0, 0, 0, 0, time, null));
            else if (old.state().equals("running")) tasks.put(m.group(1), old.with("stopped", time));
            return true;
        }
        return answer(text, time) != null;
    }

    /** An answer to one of the dashboard's commands: the dimension it was about, with its new state; null if none. */
    private String answer(String text, long time) {
        Object[][] kinds = {{STARTED, "running"}, {PAUSED, "paused"}, {CONTINUING, "running"}, {CANCELLED, "cancelled"}};
        for (Object[] k : kinds) {
            Matcher m = ((Pattern) k[0]).matcher(text);
            if (!m.find()) continue;
            String state = (String) k[1];
            Task old = tasks.get(m.group(1));
            boolean fresh = k[0] == STARTED;
            tasks.put(m.group(1), old == null || fresh
                ? new Task(m.group(1), state, 0, 0, 0, 0, 0, time, null)
                : old.with(state, time));
            return m.group(1);
        }
        return null;
    }

    private static double decimal(String s) {
        return Double.parseDouble(s.replace(',', '.'));
    }

    /** The tasks seen, newest first, and by dimension where two are from the same moment. */
    public List<Map<String, Object>> toJson(boolean serverRunning) {
        List<Task> list = new ArrayList<>(tasks.values());
        list.sort(Comparator.comparingLong(Task::time).reversed().thenComparing(Task::dimension));
        List<Map<String, Object>> out = new ArrayList<>();
        for (Task t : list) out.add(t.toJson(serverRunning));
        return out;
    }

    Task task(String dimension) {
        return tasks.get(dimension);
    }

    // ---- commands -----------------------------------------------------------------------------------------------

    /** A square of the given radius in blocks around x, z, in one dimension. Returns Chunky's answer. */
    public String start(Rcon.Console console, String dimension, int x, int z, int radius) throws IOException, RequestError {
        check(dimension);
        if (radius < 16 || radius > 100_000) {
            throw new RequestError("pregen.radius", "The radius must be a whole number of blocks from 16 to 100000.");
        }
        String answer = console.run("chunky start " + dimension + " square " + x + " " + z + " " + radius).strip();
        if (answer.contains("Task started")) {
            feed(answer, System.currentTimeMillis());
            Task t = tasks.get(dimension);
            if (t != null) tasks.put(dimension, new Task(dimension, "running", 0, 0, 0, 0, 0, t.time(), radius));
            return answer;
        }
        if (answer.contains("A task was already started for this world")) {
            Task old = tasks.get(dimension);
            if (old == null || old.state().equals("running")) {
                tasks.put(dimension, new Task(dimension, "paused", old == null ? 0 : old.chunks(),
                    old == null ? 0 : old.percent(), 0, 0, 0, System.currentTimeMillis(), old == null ? null : old.radius()));
            }
            throw new RequestError("pregen.saved", "A saved task exists for " + dimension + ": continue or cancel it first.",
                "dimension", dimension);
        }
        throw refused(answer, dimension);
    }

    public String pause(Rcon.Console console, String dimension) throws IOException, RequestError {
        return simple(console, "chunky pause " + check(dimension), "Task paused", dimension);
    }

    public String resume(Rcon.Console console, String dimension) throws IOException, RequestError {
        return simple(console, "chunky continue " + check(dimension), "Task continuing", dimension);
    }

    /** Cancels a task; Chunky asks for a confirmation, which the dashboard gives at once. */
    public String cancel(Rcon.Console console, String dimension) throws IOException, RequestError {
        String answer = console.run("chunky cancel " + check(dimension)).strip();
        if (answer.contains("chunky confirm")) answer = console.run("chunky confirm").strip();
        if (answer.contains("Task cancelled")) {
            feed(answer, System.currentTimeMillis());
            return answer;
        }
        throw refused(answer, dimension);
    }

    private String simple(Rcon.Console console, String command, String success, String dimension)
        throws IOException, RequestError {
        String answer = console.run(command).strip();
        if (answer.contains(success) || answer.contains("Task already started")) {
            if (answer.contains("Task already started")) {
                Task t = tasks.get(dimension);
                if (t != null) tasks.put(dimension, t.with("running", System.currentTimeMillis()));
            } else {
                feed(answer, System.currentTimeMillis());
            }
            return answer;
        }
        throw refused(answer, dimension);
    }

    private static String check(String dimension) throws RequestError {
        if (dimension == null || !DIMENSION.matcher(dimension).matches()) {
            throw new RequestError("pregen.dimension", "Unknown dimension.");
        }
        return dimension;
    }

    private static RequestError refused(String answer, String dimension) {
        if (answer.contains("Unknown or incomplete command") || answer.contains("Unknown command")) {
            return new RequestError("pregen.missing", "The server does not know the chunky command: Chunky is not loaded.");
        }
        if (answer.startsWith("No tasks") || answer.contains("No tasks to")) {
            return new RequestError("pregen.none", "Chunky has no task for " + dimension + ".", "dimension", dimension);
        }
        if (answer.contains("Task already started")) {
            return new RequestError("pregen.running", "A task is already running for " + dimension + ".", "dimension", dimension);
        }
        return new RequestError("pregen.answer", "Chunky answered: " + answer, "answer", answer);
    }
}
