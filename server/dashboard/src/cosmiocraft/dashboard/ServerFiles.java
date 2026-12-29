package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.function.UnaryOperator;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The files of CosmioCraft server tools, a server-side mod, in {@code <server>/cosmiocraft/server-mod/}: state.json
 * (the server's state, rewritten every 10 s), the event files (read by {@link ModLog}) and control.json, which the
 * dashboard writes (a planned restart, the maintenance flag, the warning before a stop or restart and the next
 * scheduled backup's time; the mod reads it
 * every 5 s and shows the players the countdown), and rules.json (the game rules with their defaults, rewritten when
 * one changes). The world's own records are in {@code <world>/cosmiocraft/}: world.json, records.json and works.json.
 * Every file and event has "v", the version of its format: the dashboard reads version 1 and skips anything else.
 * Without the mod none of these files exist, and every page works from the log and the console as before.
 */
public final class ServerFiles {
    static final int VERSION = 1;
    /** state.json is rewritten every 10 s: one whose time is older than this is stale. */
    static final long FRESH_MS = 60_000;
    /** Heartbeats come every 60 s: one newer than this means the server still runs. */
    static final long HEARTBEAT_MS = 150_000;
    static final Pattern EVENTS = Pattern.compile("events-(\\d{4}-\\d{2}-\\d{2})\\.jsonl");
    private static final String CONFIG = "cosmiocraft_server-common.toml";
    private static final List<Integer> THRESHOLDS = List.of(100, 250, 500, 1000, 2500);

    private final Path folder;
    private final Path config;
    private final Supplier<Path> world;
    private final Map<Path, Cached> cache = new HashMap<>();

    /** A file as last read: its JSON (null when unreadable or of another version) and the file's size and time. */
    private record Cached(Object key, Map<String, Object> json) {}

    /**
     * state.json: time (when it was written), stopped (when the server stopped, else 0), heartbeat (the run's last
     * heartbeat, else 0), and the whole file.
     */
    public record State(Map<String, Object> json, long time, long stopped, long heartbeat) {
        /** Written in the last minute by a server that runs. */
        public boolean fresh(long now) {
            return stopped == 0 && now - time <= FRESH_MS;
        }

        public List<Object> list(String name) {
            return Json.array(json.get(name));
        }

        public Map<String, Object> object(String name) {
            return Json.object(json.get(name));
        }

        /**
         * The overworld's clock: "day", the first being 1 as the game's pause menu counts it, and "timeOfDay", the
         * ticks into that day (0 is six in the morning; a mod before 0.3.8 doesn't write them). Empty where the
         * file has no day.
         */
        public Map<String, Object> worldClock() {
            Map<String, Object> m = new LinkedHashMap<>();
            Map<String, Object> world = object("world");
            if (!(world.get("day") instanceof Number day) || day.longValue() < 0) return m;
            m.put("day", day.longValue() + 1);
            if (world.get("timeOfDay") instanceof Number ticks && ticks.longValue() >= 0 && ticks.longValue() < 24000) {
                m.put("timeOfDay", ticks.longValue());
            }
            return m;
        }
    }

    /**
     * control.json: when the dashboard will restart the server (ms, or null), the maintenance flag, the warning
     * under way before a stop or restart (or null), and when the next scheduled backup is made (ms, or null).
     */
    public record Control(Long restartAt, boolean maintenance, Warning warning, Long backupAt) {
        static final Control NONE = new Control(null, false, null, null);

        public Control(Long restartAt, boolean maintenance) {
            this(restartAt, maintenance, null, null);
        }

        public Control(Long restartAt, boolean maintenance, Warning warning) {
            this(restartAt, maintenance, warning, null);
        }

        Control withRestartAt(Long at) {
            return new Control(at, maintenance, warning, backupAt);
        }

        Control withMaintenance(boolean on) {
            return new Control(restartAt, on, warning, backupAt);
        }

        Control withWarning(Warning w) {
            return new Control(restartAt, maintenance, w, backupAt);
        }

        Control withBackupAt(Long at) {
            return new Control(restartAt, maintenance, warning, at);
        }
    }

    /** A stop or restart the players are being warned about: kind "stop" or "restart", and when it happens (ms). */
    public record Warning(String kind, long at) {}

    public ServerFiles(Path server, Supplier<Path> world) {
        this.folder = server.resolve("cosmiocraft").resolve("server-mod");
        this.config = server.resolve("config").resolve(CONFIG);
        this.world = world;
    }

    Path folder() {
        return folder;
    }

    /** Whether the mod has written anything: state.json or an event file. */
    public boolean present() {
        if (Files.isRegularFile(folder.resolve("state.json"))) return true;
        return !eventFiles(folder).isEmpty();
    }

    /** state.json as the mod last wrote it; null when there is none, or it is unreadable or of another version. */
    public State state() {
        Map<String, Object> json = read(folder.resolve("state.json"));
        if (json == null) return null;
        long time = time(json.get("time"));
        if (time < 0) return null;
        return new State(json, time, Math.max(0, time(json.get("stopped"))), Math.max(0, time(json.get("heartbeat"))));
    }

    /**
     * How the mod's files stand, for the pages: "status" is absent (the mod has written nothing), unreadable
     * (state.json is damaged or of another version), fresh, stopped (the server stopped and said so), paused (state.json
     * is old but heartbeats still arrive: saving is off, for a backup), or stale (neither: the server stopped without
     * saying so, or hangs). With the times known: "time" (state.json's), "stopped" and "heartbeat" (the newest one in
     * the event files or in state.json).
     */
    public Map<String, Object> status(long lastHeartbeat, long now) {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean stateFile = Files.isRegularFile(folder.resolve("state.json"));
        State s = state();
        long heartbeat = Math.max(lastHeartbeat, s == null ? 0 : s.heartbeat());
        String status;
        if (s == null) status = stateFile ? "unreadable" : present() ? "stale" : "absent";
        else if (s.stopped() > 0) status = "stopped";
        else if (s.fresh(now)) status = "fresh";
        else if (heartbeat > s.time() && now - heartbeat <= HEARTBEAT_MS) status = "paused";
        else status = "stale";
        m.put("status", status);
        if (s != null) {
            m.put("time", s.time());
            if (s.stopped() > 0) m.put("stopped", s.stopped());
            m.put("mod", Json.string(s.json().get("mod")));
        }
        if (heartbeat > 0) m.put("heartbeat", heartbeat);
        return m;
    }

    // ---- rules.json -----------------------------------------------------------------------------------------------

    /** A game rule: kind (bool, number or other), its value and its default, as the game writes them. */
    public record Rule(String name, String kind, String value, String def) {}

    /** rules.json: the server run it is from, when it was written, and the rules by name. */
    public record Rules(String run, long time, Map<String, Rule> rules) {}

    /** The game rules as the mod last wrote them; null without the file (server tools before 0.2.2). */
    public Rules rules() {
        Map<String, Object> json = read(folder.resolve("rules.json"));
        if (json == null) return null;
        Map<String, Rule> out = new LinkedHashMap<>();
        for (Object o : Json.array(json.get("rules"))) {
            Map<String, Object> r = Json.object(o);
            if (r.get("name") instanceof String name && r.get("value") instanceof String value
                && r.get("default") instanceof String def) {
                String kind = Json.string(r.get("kind"));
                out.put(name, new Rule(name, kind == null ? GameRules.kind(value) : kind, value, def));
            }
        }
        return new Rules(Json.string(json.get("run")), time(json.get("time")), out);
    }

    /** Whether state.json is fresh and from this run of the server. */
    boolean current(String run) {
        State s = state();
        return run != null && s != null && s.fresh(System.currentTimeMillis()) && run.equals(s.json().get("run"));
    }

    // ---- control.json ---------------------------------------------------------------------------------------------

    /** The planned restart and the maintenance flag as control.json has them; none when it is missing or unreadable. */
    public Control control() {
        Map<String, Object> json = read(folder.resolve("control.json"));
        if (json == null) return Control.NONE;
        Long at = json.get("restartAt") instanceof Number n ? n.longValue() * 1000 : null;
        Warning warning = null;
        Map<String, Object> w = Json.object(json.get("warning"));
        if (w.get("at") instanceof Number n && ("stop".equals(w.get("kind")) || "restart".equals(w.get("kind")))) {
            warning = new Warning((String) w.get("kind"), n.longValue() * 1000);
        }
        Long backupAt = json.get("backupAt") instanceof Number n ? n.longValue() * 1000 : null;
        return new Control(at, Boolean.TRUE.equals(json.get("maintenance")), warning, backupAt);
    }

    /**
     * Puts the time of the next scheduled backup into control.json (ms, or null for none), where the mod reads it for
     * the players. The file holds whole seconds. Without the mod's folder nothing is written: nobody would read it.
     */
    public void noteBackupAt(Long at) throws IOException {
        if (!Files.isDirectory(folder)) return;
        Long seconds = at == null ? null : Math.floorDiv(at, 1000) * 1000;
        updateControl(c -> c.withBackupAt(seconds));
    }

    /**
     * Reads, changes and writes control.json under one lock, so the restart plan and a warning under way never undo
     * each other's change. Returns the new contents.
     */
    public synchronized Control updateControl(UnaryOperator<Control> change) throws IOException {
        Control now = control();
        Control next = change.apply(now);
        if (!next.equals(now)) writeControl(next);
        return next;
    }

    /** Writes control.json whole: a new file moved over the old one, so the mod never reads half of it. */
    public synchronized void writeControl(Control c) throws IOException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("v", VERSION);
        m.put("restartAt", c.restartAt() == null ? null : Math.floorDiv(c.restartAt(), 1000));
        m.put("maintenance", c.maintenance());
        if (c.warning() != null) {
            Map<String, Object> w = new LinkedHashMap<>();
            w.put("kind", c.warning().kind());
            w.put("at", Math.floorDiv(c.warning().at(), 1000));
            m.put("warning", w);
        }
        if (c.backupAt() != null) m.put("backupAt", Math.floorDiv(c.backupAt(), 1000));
        Files.createDirectories(folder);
        Path file = folder.resolve("control.json");
        Path tmp = folder.resolve("control.json.tmp");
        Files.writeString(tmp, Json.pretty(m), StandardCharsets.UTF_8);
        FileReplace.move(tmp, file);
        synchronized (cache) {
            cache.remove(file);
        }
    }

    // ---- the world's records --------------------------------------------------------------------------------------

    /** One of the world's files (world.json, records.json, works.json) in version 1, or null. */
    public Map<String, Object> worldFile(String name) {
        return read(world.get().resolve("cosmiocraft").resolve(name));
    }

    /**
     * The thresholds of every Common Works goal, from the mod's settings: "shared" (commonWorks.thresholds) and
     * "goals" (commonWorks.goalThresholds, by goal); the mod's defaults where the file has none.
     */
    public Map<String, Object> thresholds() {
        List<Integer> shared = THRESHOLDS;
        Map<String, List<Integer>> goals = new LinkedHashMap<>();
        try {
            String section = "";
            for (String raw : Files.readAllLines(config, StandardCharsets.UTF_8)) {
                String line = raw.strip();
                if (line.startsWith("[")) section = line;
                if (!section.equals("[commonWorks]")) continue;
                int eq = line.indexOf('=');
                if (eq < 0) continue;
                String key = line.substring(0, eq).strip();
                String value = line.substring(eq + 1).strip();
                if (key.equals("thresholds")) {
                    List<Integer> read = numbers(value);
                    if (read != null) shared = read;
                } else if (key.equals("goalThresholds")) {
                    Matcher m = Pattern.compile("\"([^\"=\\s]+)=(\\d+(?:,\\d+)*)\"").matcher(value);
                    while (m.find()) goals.put(m.group(1), numbers("[" + m.group(2) + "]"));
                }
            }
        } catch (IOException ignored) {
            // the mod's defaults
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("shared", shared);
        out.put("goals", goals);
        return out;
    }

    private static List<Integer> numbers(String array) {
        String inner = array.strip();
        if (!inner.startsWith("[") || !inner.endsWith("]")) return null;
        List<Integer> out = new ArrayList<>();
        for (String part : inner.substring(1, inner.length() - 1).split(",")) {
            if (part.isBlank()) continue;
            try {
                out.add(Integer.parseInt(part.strip()));
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return out;
    }

    // ---- plumbing ---------------------------------------------------------------------------------------------------

    /** The event files in a folder, oldest first: {date, path}. */
    static List<Path> eventFiles(Path folder) {
        List<Path> out = new ArrayList<>();
        if (!Files.isDirectory(folder)) return out;
        try (DirectoryStream<Path> dir = Files.newDirectoryStream(folder, "events-*.jsonl")) {
            for (Path p : dir) if (EVENTS.matcher(p.getFileName().toString()).matches()) out.add(p);
        } catch (IOException ignored) {
            // none, then
        }
        out.sort((a, b) -> a.getFileName().toString().compareTo(b.getFileName().toString()));
        return out;
    }

    /**
     * A JSON object file in version 1, read again only when its size or time changed. A file being replaced (or one
     * that cannot be read just now) keeps the last reading.
     */
    private Map<String, Object> read(Path file) {
        BasicFileAttributes attrs;
        try {
            attrs = Files.readAttributes(file, BasicFileAttributes.class);
        } catch (IOException e) {
            synchronized (cache) {
                cache.remove(file);
            }
            return null;
        }
        Object key = attrs.size() + "/" + attrs.lastModifiedTime().toMillis();
        synchronized (cache) {
            Cached c = cache.get(file);
            if (c != null && c.key().equals(key)) return c.json();
        }
        Map<String, Object> json;
        try {
            json = parse(Files.readString(file, StandardCharsets.UTF_8));
        } catch (IOException e) {
            synchronized (cache) {
                Cached c = cache.get(file);
                return c == null ? null : c.json();
            }
        }
        synchronized (cache) {
            cache.put(file, new Cached(key, json));
        }
        return json;
    }

    /** A file's or an event's JSON object when it is version 1; null otherwise. */
    static Map<String, Object> parse(String text) {
        try {
            Map<String, Object> m = Json.object(Json.parse(text));
            return m.get("v") instanceof Number n && n.doubleValue() == VERSION ? m : null;
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** A time as the mod writes it (ISO-8601 with its offset) in ms; -1 when missing or unreadable. */
    static long time(Object value) {
        if (!(value instanceof String s)) return -1;
        try {
            return OffsetDateTime.parse(s).toInstant().toEpochMilli();
        } catch (DateTimeParseException e) {
            return -1;
        }
    }
}
