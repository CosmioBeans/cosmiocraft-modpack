package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The Health page: tick times overall and by dimension, their history, lag, the machine, tracking runs, crash reports
 * and the log's warnings. The sample of every minute, which the page's history is made of, is taken here.
 */
final class HealthPage extends DashboardPart {
    private static final long HOUR = 3_600_000;
    private static final long DAY = 24 * HOUR;
    private static final long WEEK = 7 * DAY;
    /** A week's chart has one point for each ten minutes. */
    static final long WEEK_STEP = 600_000;

    /** The tick times last read from the console, and when: read again when older than 15 seconds. */
    private volatile List<Metrics.Tick> ticks = List.of();
    private volatile long ticksAt;

    /** The pack's crash rules, which name a crash report's cause. */
    private final CrashRules crashRules;

    HealthPage(Dashboard dashboard) {
        super(dashboard);
        crashRules = new CrashRules(config.server);
    }

    /**
     * The Health page: the tick time overall and in each dimension now (read again when fresh, or when the last
     * reading is older than 15 seconds), each dimension's worst sample in the last hour, the last day of one series
     * (series: a dimension's key; null: overall), lag, the machine, tracking, crash reports and warnings.
     * Every history in it starts at the history start at the earliest, and "from" times say where each one begins.
     *
     * <p>With a fresh state.json from the server mod, the tick times come from it instead of the console, and each
     * dimension also has its chunks, entities, block entities, players and whether it lags ("source": "mod"; "rcon"
     * otherwise). "mod" says how the mod's files stand ({@link ServerFiles#status}).
     */
    public Map<String, Object> page(boolean fresh, String series) {
        return page(fresh, series, false);
    }

    /** The same with the week's history: seven days of samples, one point for each ten minutes ({@link #points}). */
    public Map<String, Object> page(boolean fresh, String series, boolean week) {
        long now = System.currentTimeMillis();
        long span = week ? WEEK : DAY;
        long step = week ? WEEK_STEP : 60_000;
        long start = history.get();
        Map<String, Object> m = new LinkedHashMap<>();
        boolean running = running();
        m.put("running", running);
        m.put("mod", files.status(modLog.lastHeartbeat(), now));
        ServerFiles.State modState = files.state();
        boolean fromMod = running && modState != null && modState.fresh(now);
        Map<String, Map<String, Object>> modDims = new HashMap<>();
        List<Metrics.Tick> current = List.of();
        if (fromMod) {
            current = ticksFrom(modState);
            m.put("at", modState.time());
            m.put("source", "mod");
            for (Object o : modState.list("dimensions")) {
                Map<String, Object> d = Json.object(o);
                if (d.get("id") instanceof String id) modDims.put(id, d);
            }
        } else if (running) {
            m.put("source", "rcon");
            if (fresh || now - ticksAt > 15_000) {
                try {
                    ticks = Metrics.parseTps(rcon.run("neoforge tps"));
                } catch (IOException e) {
                    ticks = List.of();
                }
                ticksAt = System.currentTimeMillis();
            }
            current = ticks;
            if (!current.isEmpty()) m.put("at", ticksAt);
        }
        Metrics.Tick all = Metrics.overall(current);
        if (all != null) {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("tps", all.tps());
            o.put("mspt", all.mspt());
            m.put("overall", o);
        }

        // One row per dimension: those in the reading now, then those only in the last hour's samples.
        long hourFrom = Math.max(now - HOUR, Math.max(start, metrics.recordedFrom(true)));
        Map<String, Double> worst = metrics.worst(now - HOUR);
        Map<String, Map<String, Object>> rows = new LinkedHashMap<>();
        for (Metrics.Tick t : current) {
            if (t == all) continue;
            String key = dimensions.key(t.where());
            if (rows.containsKey(key)) continue;
            Map<String, Object> r = row(key, t.where());
            r.put("mspt", t.mspt());
            r.put("tps", t.tps());
            Map<String, Object> d = modDims.get(t.where());
            if (d != null) {
                for (String f : List.of("worstMs", "chunks", "entities", "blockEntities", "players", "lagging")) {
                    if (d.get(f) != null) r.put(f, d.get(f));
                }
            }
            rows.put(key, r);
        }
        for (String key : worst.keySet()) rows.computeIfAbsent(key, k -> row(k, k));
        for (Map.Entry<String, Map<String, Object>> e : rows.entrySet()) {
            Double w = worst.get(e.getKey());
            if (w != null) e.getValue().put("worst", w);
        }
        List<Map<String, Object>> dims = new ArrayList<>(rows.values());
        dims.sort(Comparator.comparingDouble((Map<String, Object> r) -> -number(r.get("mspt")))
            .thenComparingDouble(r -> -number(r.get("worst"))));
        m.put("dimensions", dims);
        m.put("hourFrom", hourFrom);
        double worstAll = -1;
        for (Metrics.Sample s : metrics.since(now - HOUR)) worstAll = Math.max(worstAll, s.mspt());
        if (worstAll >= 0) m.put("worstOverall", worstAll);

        // The charts: the last day or week of the series, overall or one dimension's, and of the load.
        String key = series == null || series.isBlank() ? null : series;
        m.put("series", key);
        m.put("range", week ? "week" : "day");
        m.put("step", step);
        m.put("chartFrom", Math.max(now - span, Math.max(start, metrics.recordedFrom(key != null))));
        m.put("loadFrom", Math.max(now - span, Math.max(start, metrics.recordedFrom(false))));
        m.put("history", points(metrics.since(now - span), key, step));
        // The player limit, which the load's chart measures the players by: the game's, or the settings' while it is off.
        Players.Online online = state.online();
        int limit = online != null ? online.max() : 0;
        if (limit <= 0) {
            try {
                limit = Integer.parseInt(properties.get().getProperty("max-players", "0").strip());
            } catch (NumberFormatException e) {
                limit = 0;
            }
        }
        if (limit > 0) m.put("playerLimit", limit);

        List<Map<String, Object>> lag = new ArrayList<>();
        List<Map<String, Object>> lagging = new ArrayList<>();
        for (LogBook.Event e : log.eventsSince(now - span)) {
            if (e.kind().equals(LogBook.LAG)) lag.add(dashboard.logbookPage.eventJson(e));
            if (e.kind().equals(LogBook.LAGGING)) lagging.add(e.toJson());
        }
        m.put("lag", lag);
        // The server mod's lag by dimension: when each lag began, how long it lasted, its worst tick.
        m.put("lagging", lagging);
        // The joins the server mod timed: how long each one held the server.
        List<Map<String, Object>> joins = new ArrayList<>();
        for (ModLog.JoinTime j : modLog.joinTimes(Math.max(now - DAY, start))) joins.add(j.toJson());
        m.put("joins", joins);

        Map<String, Object> machineNow = machine.snapshot();
        Metrics.Sample last = metrics.latest();
        if (running && last != null && last.cpu() >= 0 && now - last.time() < 5 * 60_000) machineNow.put("serverCpu", last.cpu());
        // How long the disk lasts at the pace of the last weeks; absent where that can't be said.
        if (machineNow.get("diskFree") instanceof Long free) {
            long left = disk.daysLeft(free);
            if (left >= 0) machineNow.put("diskDaysLeft", left);
        }
        m.put("machine", machineNow);
        m.put("tracking", tracking.toJson());
        List<Map<String, Object>> crashList = new ArrayList<>();
        for (Map<String, Object> c : crashes.list()) {
            if (Json.number(c.get("time")) < start) continue;
            // What the crash is, where one of the pack's crash rules knows it.
            String file = Json.string(c.get("file"));
            Map<String, Object> cause = crashRules.cause(file, Json.number(c.get("time")), () -> crashes.text(file));
            if (cause != null) c.put("cause", cause);
            crashList.add(c);
        }
        m.put("crashes", crashList);
        m.putAll(problems(log.linesAfter(0, Integer.MAX_VALUE), history.get()));
        return m;
    }

    /** The tick times in a state.json, as "neoforge tps" would give them: each dimension by its id, then "Overall". */
    static List<Metrics.Tick> ticksFrom(ServerFiles.State s) {
        List<Metrics.Tick> out = new ArrayList<>();
        for (Object o : s.list("dimensions")) {
            Map<String, Object> d = Json.object(o);
            if (d.get("id") instanceof String id && d.get("meanMs") instanceof Number ms) {
                out.add(new Metrics.Tick(id, tps(ms.doubleValue()), ms.doubleValue()));
            }
        }
        if (s.object("tick").get("meanMs") instanceof Number ms) {
            out.add(new Metrics.Tick("Overall", tps(ms.doubleValue()), ms.doubleValue()));
        }
        return out;
    }

    /** Ticks per second at a mean tick time: twenty at most, as the game runs no faster. */
    private static double tps(double mspt) {
        return mspt <= 0 ? 20 : Math.min(20, 1000 / mspt);
    }

    private Map<String, Object> row(String key, String name) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("key", key);
        String id = dimensions.id(name);
        if (id == null && Dimensions.ID.matcher(key).matches()) id = key;
        if (id != null) r.put("id", id);
        r.put("name", name);
        return r;
    }

    private static double number(Object o) {
        return o instanceof Number n ? n.doubleValue() : -1;
    }

    /** Starts a short NeoForge tracking run of entities and block entities, and records it. */
    public void track(String from) throws RequestError {
        if (!running()) throw new RequestError("server.stopped", "The server is stopped.");
        tracking.begin(rcon::run, null);
        notes.note(null, "tracking", "Entity tracking run of " + Tracking.SECONDS + " s", from(from));
    }

    /** The sources of warnings and errors that the page lists: those with the most. */
    static final int PROBLEM_SOURCES = 12;

    /**
     * Warnings and errors in the log lines the dashboard holds (from the history start on), by where they came from,
     * most first: "problems", at most {@link #PROBLEM_SOURCES} of them; "problemSources", how many sources there
     * are; and "problemsFrom", the time the counts begin at, which is the oldest line held or the history start.
     * The log book holds the newest lines only, so on a server that has run for long the counts begin after its
     * start; 0 without a line.
     */
    static Map<String, Object> problems(List<LogBook.Line> lines, long start) {
        Map<String, Map<String, Object>> by = new LinkedHashMap<>();
        for (LogBook.Line l : lines) {
            if (!l.level().equals("WARN") && !l.level().equals("ERROR")) continue;
            if (l.time() < start) continue;
            Map<String, Object> p = by.computeIfAbsent(l.source(), k -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("source", k);
                x.put("warnings", 0);
                x.put("errors", 0);
                return x;
            });
            String key = l.level().equals("ERROR") ? "errors" : "warnings";
            p.put(key, (int) p.get(key) + 1);
            String text = l.text();
            int nl = text.indexOf('\n');
            p.put("last", nl >= 0 ? text.substring(0, nl) : text);
            p.put("time", l.time());
        }
        List<Map<String, Object>> list = new ArrayList<>(by.values());
        list.sort(Comparator.comparingInt((Map<String, Object> x) -> -((int) x.get("errors") * 10 + (int) x.get("warnings"))));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("problems", list.size() > PROBLEM_SOURCES ? list.subList(0, PROBLEM_SOURCES) : list);
        out.put("problemSources", list.size());
        out.put("problemsFrom", lines.isEmpty() ? 0L : Math.max(start, lines.get(0).time()));
        return out;
    }

    public String crashReport(String name) {
        return crashes.text(name);
    }

    /**
     * The samples as a chart's points: the time, the players, the tick time (overall, or the dimension's with a key),
     * and the game's memory and processor share where they were read. With a step longer than a minute, one point for
     * each span of that length, at its last sample's time, with the highest value of each measure in it: a week drawn
     * from every minute would be ten thousand points, and a short peak is what a chart of load must not lose.
     */
    static List<Map<String, Object>> points(List<Metrics.Sample> samples, String key, long step) {
        List<Map<String, Object>> out = new ArrayList<>();
        long span = Long.MIN_VALUE;
        Map<String, Object> p = null;
        for (Metrics.Sample s : samples) {
            double mspt = key == null ? s.mspt() : s.dim(key);
            long at = step > 60_000 ? Math.floorDiv(s.time(), step) : s.time();
            if (p == null || at != span) {
                span = at;
                p = new LinkedHashMap<>();
                p.put("players", s.players());
                p.put("mspt", mspt);
                out.add(p);
            } else {
                p.put("players", Math.max((Integer) p.get("players"), s.players()));
                p.put("mspt", Math.max((Double) p.get("mspt"), mspt));
            }
            p.put("time", s.time());
            if (s.memory() > 0) p.merge("memory", s.memory(), (a, b) -> Math.max((Long) a, (Long) b));
            if (s.cpu() >= 0) p.merge("cpu", s.cpu(), (a, b) -> Math.max((Double) a, (Double) b));
        }
        return out;
    }

    /** Notes the disk's free room for {@link DiskHistory}: asked every hour, kept once a day. */
    void noteDisk() {
        Map<String, Object> now = machine.snapshot();
        if (now.get("diskFree") instanceof Long free && now.get("diskTotal") instanceof Long total) {
            try {
                disk.note(System.currentTimeMillis(), free, total);
            } catch (IOException e) {
                System.err.println("dashboard: the disk's free room was not noted: " + e.getMessage());
            }
        }
    }

    /** A sample for the history: the players online, the tick times, and the game's memory and processor share. */
    void sample() {
        Players.Online o = state.online();
        if (o == null) return;
        List<Metrics.Tick> read = List.of();
        ServerFiles.State modState = files.state();
        if (modState != null && modState.fresh(System.currentTimeMillis())) {
            read = ticksFrom(modState);
        } else {
            try {
                read = Metrics.parseTps(rcon.run("neoforge tps"));
                ticks = read;
                ticksAt = System.currentTimeMillis();
            } catch (IOException ignored) {
                // not known this minute
            }
        }
        long memory = -1;
        double cpu = -1;
        Optional<ProcessHandle> process = machine.serverProcess();
        if (process.isPresent()) {
            long rss = machine.serverMemory(process.get().pid());
            if (rss > 0) memory = rss;
            cpu = machine.serverCpu(process.get().pid());
        }
        metrics.add(Metrics.sample(System.currentTimeMillis(), o.count(), read, dimensions::key, memory, cpu));
    }
}
