package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Predicate;
import java.util.regex.Matcher;

/**
 * The event files of CosmioCraft server tools ({@code events-YYYY-MM-DD.jsonl}, one JSON event a line), read into
 * the logbook: the last two months at the start, then the newest file as the mod appends to it. What the log already
 * shows (starts, stops, refused connections, announced advancements) joins the log's own entry (see
 * {@link LogBook.ModEvent}); the rest (throttles, address alerts, approvals, firsts, chapters, Common Works, restart
 * notices, lag by dimension, pregeneration) becomes entries of its own. Heartbeats, joins, departures and dimension
 * changes add no entry. The times of the last joins are kept for Health ({@link #joinTimes}).
 *
 * <p>Runs: a run-start whose run has no run-stop before the next run-start ended without the game stopping (the
 * process was ended, or the machine stopped). Such a run gets a stop entry, marked "killed", at its last heartbeat;
 * so does the latest run once {@link #endRun} hears that the game is gone.
 */
public final class ModLog {
    /**
     * One join as the mod timed it: how long the server thread took to finish the login ({@code loginMs}, below zero
     * when the mod didn't see its start) and the longest tick around the join.
     */
    public record JoinTime(long time, String name, double loginMs, double worstTickMs) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("time", time);
            m.put("name", name);
            if (loginMs >= 0) m.put("loginMs", loginMs);
            m.put("worstTickMs", worstTickMs);
            return m;
        }
    }

    private static final int HISTORY_DAYS = 60;
    private static final int KEEP_JOINS = 200;
    /** How far apart in time the mod's event and the log's line about the same thing may be. */
    static final long SAME_MS = 10_000;

    private final Path folder;
    private final LogBook log;
    private final ZoneId zone;

    // Following the newest file
    private Path file;
    private long position;
    private final StringBuilder partial = new StringBuilder();

    // The run under way, as the files tell it
    private String run;
    private long runStart;
    private long runLast;
    private volatile long lastHeartbeat;
    private final ArrayDeque<JoinTime> joins = new ArrayDeque<>();

    public ModLog(Path folder, LogBook log, ZoneId zone) {
        this.folder = folder;
        this.log = log;
        this.zone = zone;
    }

    /** The newest heartbeat in the files: the server ran then. */
    public long lastHeartbeat() {
        return lastHeartbeat;
    }

    /** The joins the mod timed at or after that moment, oldest first; at most the last 200. */
    public synchronized List<JoinTime> joinTimes(long since) {
        List<JoinTime> out = new ArrayList<>();
        for (JoinTime j : joins) if (j.time() >= since) out.add(j);
        return out;
    }

    /** Reads the last two months of event files into the logbook, before following the newest one. */
    public synchronized void loadHistory() {
        LocalDate oldest = LocalDate.now(zone).minusDays(HISTORY_DAYS);
        List<Path> files = ServerFiles.eventFiles(folder);
        List<LogBook.ModEvent> out = new ArrayList<>();
        for (Path p : files) {
            if (date(p).isBefore(oldest)) continue;
            try {
                for (String line : Files.readAllLines(p, StandardCharsets.UTF_8)) out.addAll(take(line));
            } catch (IOException | RuntimeException ignored) {
                // a file that can't be read: skip it
            }
        }
        if (!files.isEmpty()) {
            file = files.get(files.size() - 1);
            try {
                position = Files.size(file);
            } catch (IOException e) {
                position = 0;
            }
        }
        log.addMod(out, true);
    }

    /** Reads what the mod has added since the last call, and a newer day's file once there is one. */
    public void poll() {
        List<LogBook.ModEvent> out = new ArrayList<>();
        synchronized (this) {
            List<Path> files = ServerFiles.eventFiles(folder);
            if (files.isEmpty()) return;
            Path newest = files.get(files.size() - 1);
            if (file == null || !file.equals(newest)) {
                // Finish the day's file, then start on the next one.
                if (file != null && Files.isRegularFile(file)) follow(file, out);
                file = newest;
                position = 0;
                partial.setLength(0);
            }
            follow(file, out);
        }
        if (!out.isEmpty()) log.addMod(out, false);
    }

    private void follow(Path p, List<LogBook.ModEvent> out) {
        try (RandomAccessFile f = new RandomAccessFile(p.toFile(), "r")) {
            long size = f.length();
            if (size < position) {
                position = 0;
                partial.setLength(0);
            }
            if (size == position) return;
            f.seek(position);
            byte[] buf = new byte[(int) Math.min(size - position, 8 << 20)];
            f.readFully(buf);
            position += buf.length;
            partial.append(new String(buf, StandardCharsets.UTF_8));
        } catch (IOException e) {
            return;
        }
        int start = 0;
        for (int i = 0; i < partial.length(); i++) {
            if (partial.charAt(i) == '\n') {
                out.addAll(take(partial.substring(start, i)));
                start = i + 1;
            }
        }
        partial.delete(0, start);
    }

    /**
     * Whether the latest run has given no sign of life for three minutes and no stop: then {@link #endRun} may be
     * called once the game is known to be gone.
     */
    public synchronized boolean runQuiet(long now) {
        return run != null && now - runLast > 180_000;
    }

    /** The game is gone and the latest run never said it stopped: it ended at its last sign of life. */
    public void endRun() {
        List<LogBook.ModEvent> out = new ArrayList<>();
        synchronized (this) {
            if (run == null) return;
            out.add(killed());
        }
        log.addMod(out, false);
    }

    private static LocalDate date(Path p) {
        Matcher m = ServerFiles.EVENTS.matcher(p.getFileName().toString());
        try {
            return m.matches() ? LocalDate.parse(m.group(1)) : LocalDate.MIN;
        } catch (DateTimeParseException e) {
            return LocalDate.MIN;
        }
    }

    // ---- one event ------------------------------------------------------------------------------------------------

    /** The logbook's entries for one line of an event file: none for a line it skips, two for a run after a killed one. */
    synchronized List<LogBook.ModEvent> take(String line) {
        if (line.isBlank()) return List.of();
        Map<String, Object> e = ServerFiles.parse(line);
        if (e == null) return List.of();
        long time = ServerFiles.time(e.get("time"));
        String type = Json.string(e.get("type"));
        if (time < 0 || type == null) return List.of();
        List<LogBook.ModEvent> out = new ArrayList<>();
        // Any event is a sign of life of the run under way; a run-start is the next run's.
        if (run != null && !type.equals("run-start")) runLast = Math.max(runLast, time);
        switch (type) {
            case "run-start" -> {
                if (run != null) out.add(killed());
                run = Json.string(e.get("run"));
                runStart = time;
                runLast = time;
                Map<String, Object> d = detail(type, e, "run", "pack", "minecraft", "neoforge", "world", "pid", "optionalMods");
                d.put("modVersion", e.get("mod"));
                out.add(twin(event(time, LogBook.STARTED, null, "Started", d), LogBook.STARTED, 120_000, 120_000,
                    x -> true));
            }
            case "heartbeat" -> lastHeartbeat = Math.max(lastHeartbeat, time);
            case "join-time" -> {
                String name = Json.string(e.get("name"));
                if (name != null && e.get("worstTickMs") instanceof Number worst) {
                    joins.addLast(new JoinTime(time, name, e.get("loginMs") instanceof Number n ? n.doubleValue() : -1,
                        worst.doubleValue()));
                    while (joins.size() > KEEP_JOINS) joins.removeFirst();
                }
            }
            case "run-stop" -> {
                Map<String, Object> d = detail(type, e, "run", "uptimeSeconds", "clean", "crashReport");
                if (Objects.equals(e.get("run"), run) || run == null) run = null;
                // The log's "Stopping server" comes first: saving the worlds can take minutes.
                out.add(twin(event(time, LogBook.STOPPED, null, "Stopped", d), LogBook.STOPPED, 15 * 60_000, 120_000,
                    x -> !x.detail().containsKey("unexpected")));
            }
            case "refused" -> {
                String reason = Json.string(e.get("reason"));
                // Time-outs aren't news: the log leaves them out too.
                if ("timeout".equals(reason)) break;
                String name = Json.string(e.get("name"));
                String address = Json.string(e.get("address"));
                Map<String, Object> d = detail(type, e, "reason", "phase", "account", "language", "channels", "mods");
                d.put("why", why(reason));
                if (e.get("text") instanceof String text) d.put("message", text);
                if (address != null) d.put("address", address);
                if (name != null) {
                    out.add(twin(event(time, LogBook.REFUSED, name, Objects.toString(e.get("text"), ""), d),
                        LogBook.REFUSED, SAME_MS, SAME_MS, x -> name.equalsIgnoreCase(x.player())));
                } else {
                    out.add(twin(event(time, LogBook.SCANNER, null, Objects.toString(e.get("text"), ""), d),
                        LogBook.SCANNER, SAME_MS, SAME_MS,
                        x -> address != null && address.equals(x.detail().get("address"))));
                }
            }
            case "advancement" -> {
                String name = Json.string(e.get("name"));
                String title = Objects.toString(e.get("title"), Objects.toString(e.get("id"), ""));
                Map<String, Object> d = detail(type, e, "id", "first");
                out.add(twin(event(time, LogBook.ADVANCEMENT, name, title, d), LogBook.ADVANCEMENT, SAME_MS, SAME_MS,
                    x -> name != null && name.equalsIgnoreCase(x.player())));
            }
            case "hold-approved" -> {
                String name = Json.string(e.get("name"));
                Map<String, Object> d = detail(type, e, "address", "by");
                // Approved from the dashboard: the dashboard's own entry says so, with the address it came from.
                Predicate<LogBook.Event> mine = x -> "approve".equals(x.detail().get("what"))
                    && name != null && name.equalsIgnoreCase(x.player());
                LogBook.Event ev = event(time, LogBook.APPROVED, name, "Approved", d);
                out.add("Rcon".equals(e.get("by")) ? twin(ev, LogBook.DASHBOARD, 60_000, 60_000, mine)
                    : LogBook.ModEvent.of(ev));
            }
            case "throttle" -> out.add(plain(time, LogBook.THROTTLE, null, type, e, "address", "refusals", "until"));
            case "address-alert" ->
                out.add(plain(time, LogBook.ADDRESS_ALERT, Json.string(e.get("name")), type, e, "address", "account",
                    "knownAddresses"));
            case "first-arrival" ->
                out.add(plain(time, LogBook.FIRST, Json.string(e.get("name")), type, e, "dimension"));
            case "chapter" -> {
                Map<String, Object> party = Json.object(e.get("party"));
                Map<String, Object> d = detail(type, e, "chapter", "title", "members", "first");
                d.put("party", Json.string(party.get("name")));
                out.add(LogBook.ModEvent.of(event(time, LogBook.CHAPTER, Json.string(party.get("name")),
                    Objects.toString(e.get("title"), ""), d)));
            }
            case "world-certificate" -> out.add(plain(time, LogBook.WORLD, null, type, e, "name", "seed", "seenCreation"));
            case "works" -> out.add(plain(time, LogBook.WORKS, null, type, e, "goal", "threshold", "score", "announced"));
            case "countdown" -> out.add(plain(time, LogBook.COUNTDOWN, null, type, e, "kind", "restartAt", "minutes", "players"));
            case "lag" -> out.add(plain(time, LogBook.LAGGING, null, type, e, "dimension", "meanMs", "worstMs", "seconds",
                "players"));
            case "lag-end" -> {
                Map<String, Object> d = detail(type, e, "dimension", "meanMs", "worstMs", "seconds", "players");
                d.put("ended", time);
                Object dimension = e.get("dimension");
                long seconds = Json.number(e.get("seconds"));
                // One entry for the whole lag: the end takes the place of its start.
                out.add(new LogBook.ModEvent(event(time, LogBook.LAGGING, null, "Lag", d), LogBook.LAGGING,
                    (seconds + 120) * 1000, 0, x -> Objects.equals(dimension, x.detail().get("dimension"))
                        && !x.detail().containsKey("ended"), true));
            }
            case "pregen-paused", "pregen-continued" -> {
                Map<String, Object> d = detail(type, e, "worlds", "players");
                d.put("what", type.equals("pregen-paused") ? "paused" : "continued");
                out.add(LogBook.ModEvent.of(event(time, LogBook.PREGEN, null, "Pregeneration", d)));
            }
            case "pregen-progress", "pregen-done" -> {
                Map<String, Object> d = detail(type, e, "world", "chunks", "percent", "rate", "etaSeconds");
                boolean done = type.equals("pregen-done");
                d.put("what", done ? "done" : "progress");
                d.put("at", time);
                LogBook.Event ev = event(time, LogBook.PREGEN, null, "Pregeneration", d);
                Object world = e.get("world");
                // Progress comes once a minute: one entry per stretch of it, brought up to date.
                out.add(done ? LogBook.ModEvent.of(ev) : new LogBook.ModEvent(ev, LogBook.PREGEN, 30L * 24 * 3_600_000, 0,
                    x -> "progress".equals(x.detail().get("what")) && Objects.equals(world, x.detail().get("world"))
                        && time - Json.number(x.detail().get("at")) <= 10 * 60_000, true));
            }
            default -> {
                // join, leave and dimension: the log shows joins and departures; unknown types are skipped
            }
        }
        return out;
    }

    /** The stop entry of a run that ended without the game stopping, at its last sign of life. */
    private LogBook.ModEvent killed() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("mod", "killed");
        d.put("run", run);
        d.put("unexpected", true);
        d.put("killed", true);
        d.put("since", runStart);
        long at = runLast;
        run = null;
        // The log's own entry for it is dated by the last line it has, which may be a little later.
        return new LogBook.ModEvent(event(at, LogBook.STOPPED, null, "Stopped without saying so", d), LogBook.STOPPED,
            120_000, 15 * 60_000, x -> x.detail().containsKey("unexpected"), false);
    }

    private static LogBook.ModEvent plain(long time, String kind, String player, String type, Map<String, Object> e,
                                          String... fields) {
        return LogBook.ModEvent.of(event(time, kind, player, type, detail(type, e, fields)));
    }

    private static LogBook.ModEvent twin(LogBook.Event e, String kind, long before, long after,
                                         Predicate<LogBook.Event> matches) {
        return new LogBook.ModEvent(e, kind, before, after, matches, false);
    }

    private static LogBook.Event event(long time, String kind, String player, String text, Map<String, Object> detail) {
        return new LogBook.Event(0, time, kind, player, text, detail);
    }

    /** The fields of an event the page uses, and "mod", its type. Times become ms. */
    private static Map<String, Object> detail(String type, Map<String, Object> e, String... fields) {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("mod", type);
        for (String f : fields) {
            Object v = e.get(f);
            if (v == null) continue;
            if ((f.equals("until")) && v instanceof String s) v = ServerFiles.time(s);
            if (f.equals("restartAt") && v instanceof Number n) v = n.longValue() * 1000;
            d.put(f, v);
        }
        return d;
    }

    /** The log's reason code (see {@link LogBook#why}) for the mod's. */
    static String why(String reason) {
        if (reason == null) return LogBook.OTHER;
        return switch (reason.toLowerCase(Locale.ROOT)) {
            case "not-whitelisted" -> LogBook.WHITELIST;
            case "no-neoforge" -> LogBook.NO_NEOFORGE;
            case "channels" -> LogBook.MODS;
            case "incompatible" -> LogBook.VERSION;
            case "banned" -> LogBook.BANNED;
            case "unverified" -> LogBook.VERIFY;
            default -> LogBook.OTHER;
        };
    }
}
