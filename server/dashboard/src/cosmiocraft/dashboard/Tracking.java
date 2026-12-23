package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A short run of NeoForge's tracking (NeoForge 21.1's "neoforge track"), on request: for {@link #SECONDS} seconds the
 * game times every entity's and block entity's ticks, then "neoforge track entity" and "neoforge track blockentity"
 * list the ten of each that took longest on average, as "type - dimension [x, y, z]: time".
 *
 * <p>NeoForge times them in nanoseconds but labels the numbers one unit too large: a time of 1000 ns or more is
 * divided by 1000 and labeled "ms" (it is microseconds), a smaller one is left as it is and labeled "μs" (it is
 * nanoseconds). The times here are in microseconds.
 */
public final class Tracking {
    public static final int SECONDS = 10;
    private static final Pattern ENTRY = Pattern.compile(
        "^(\\S+) - (\\S+) \\[(-?\\d+), (-?\\d+), (-?\\d+)\\]: ([\\d.,]+)\\s*(ms|μs|µs|us)$");

    /** One tracked entity or block entity: its type, where it is, and its time per tick in microseconds. */
    public record Entry(String type, String dimension, long x, long y, long z, double micros) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("type", type);
            m.put("dimension", dimension);
            m.put("x", x);
            m.put("y", y);
            m.put("z", z);
            m.put("micros", micros);
            return m;
        }
    }

    private String state = "idle";
    private long started;
    private long until;
    private List<Entry> entities = List.of();
    private List<Entry> blockEntities = List.of();
    private Problem problem;

    /**
     * Starts a run, then reads its results in the background when it ends. Refused while one runs. after: called once
     * the results (or the failure) are in.
     */
    public synchronized void begin(Rcon.Console console, Runnable after) throws RequestError {
        if (state.equals("running")) {
            throw new RequestError("tracking.busy", "A tracking run is already in progress.");
        }
        try {
            console.run("neoforge track start entity " + SECONDS);
            console.run("neoforge track start blockentity " + SECONDS);
        } catch (IOException e) {
            throw RequestError.of(e);
        }
        state = "running";
        started = System.currentTimeMillis();
        until = started + SECONDS * 1000L;
        problem = null;
        Thread.ofVirtual().name("tracking").start(() -> {
            try {
                Thread.sleep(SECONDS * 1000L + 2000);
                List<Entry> e = parse(console.run("neoforge track entity"));
                List<Entry> b = parse(console.run("neoforge track blockentity"));
                finish(e, b, null);
            } catch (IOException e) {
                finish(List.of(), List.of(), Problem.of(e));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                finish(List.of(), List.of(), new Problem("interrupted", "Interrupted."));
            } catch (RuntimeException e) {
                // Left "running", the run could never be started again.
                finish(List.of(), List.of(), Problem.of(new IOException("unexpected error: " + e, e)));
            }
            if (after != null) after.run();
        });
    }

    private synchronized void finish(List<Entry> e, List<Entry> b, Problem failed) {
        entities = e;
        blockEntities = b;
        problem = failed;
        state = failed == null ? "done" : "failed";
    }

    public synchronized Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("state", state);
        m.put("seconds", SECONDS);
        if (!state.equals("idle")) {
            m.put("started", started);
            m.put("until", until);
        }
        List<Map<String, Object>> e = new ArrayList<>();
        for (Entry x : entities) e.add(x.toJson());
        List<Map<String, Object>> b = new ArrayList<>();
        for (Entry x : blockEntities) b.add(x.toJson());
        m.put("entities", e);
        m.put("blockEntities", b);
        if (problem != null) m.put("problem", problem.toJson());
        return m;
    }

    /** The lines of a "neoforge track entity" or "neoforge track blockentity" answer; none for "No data". */
    public static List<Entry> parse(String answer) {
        List<Entry> out = new ArrayList<>();
        for (String line : answer.split("\\R")) {
            Matcher m = ENTRY.matcher(line.strip());
            if (!m.matches()) continue;
            try {
                double value = Double.parseDouble(m.group(6).replace(',', '.'));
                // "ms" is microseconds, "μs" nanoseconds (see above).
                double micros = m.group(7).equals("ms") ? value : value / 1000;
                out.add(new Entry(m.group(1), m.group(2), Long.parseLong(m.group(3)), Long.parseLong(m.group(4)),
                    Long.parseLong(m.group(5)), micros));
            } catch (NumberFormatException ignored) {
                // skipped
            }
        }
        return out;
    }
}
