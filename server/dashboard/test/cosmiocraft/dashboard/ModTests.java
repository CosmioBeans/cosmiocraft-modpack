package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.zip.GZIPOutputStream;

/**
 * Tests of what the dashboard reads from CosmioCraft server tools, the server mod: its event lines into the logbook
 * (without telling anything twice), state.json and how fresh it is, control.json and the planned restart, the world's
 * records and Common Works, held logins. Tests.main runs them with its own runner.
 */
final class ModTests {
    private ModTests() {}

    private static final ZoneId UTC = ZoneId.of("UTC");
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("ddMMMyyyy HH:mm:ss.SSS", Locale.ENGLISH);
    private static final String MAIN = "[Server thread/INFO] [net.minecraft.server.MinecraftServer/]: ";
    private static final String LOGIN = "[Server thread/INFO] [net.minecraft.server.network.ServerLoginPacketListenerImpl/]: ";
    private static final String LAUNCH = "[main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: ModLauncher running: args [--launchTarget, forgeserver]";
    private static final String DONE = "[Server thread/INFO] [net.minecraft.server.dedicated.DedicatedServer/]: Done (48.123s)! For help, type \"help\"";
    private static final String WHITELIST = "You are not white-listed on this server!";

    static void all(Path root, ServerTests.Runner r) {
        r.test("Server mod: event lines, other versions and damaged lines", ModTests::eventLines);
        r.test("Server mod: the log and the event files tell each thing once", () -> history(root.resolve("mod-history")));
        r.test("Server mod: one entry whichever tells it first", () -> live(root.resolve("mod-live")));
        r.test("Server mod: a run without a stop ended when the game was gone", () -> killed(root.resolve("mod-killed")));
        r.test("Server mod: a lag and pregeneration progress stay one entry", () -> collapse(root.resolve("mod-collapse")));
        r.test("Server mod: state.json fresh, paused, stale, stopped or unreadable", () -> state(root.resolve("mod-state")));
        r.test("Server mod: control.json is written whole", () -> control(root.resolve("mod-control")));
        r.test("Server mod: Common Works thresholds, records and scores", () -> works(root.resolve("mod-works")));
        r.test("Server mod: a planned restart begins on time and is cleared after", () -> plan(root.resolve("mod-plan")));
        r.test("Server mod: held logins need attention, the hold's refusals don't", () -> held(root.resolve("mod-held")));
        r.test("Server mod: tick times and places from state.json", () -> fromState(root.resolve("mod-ticks")));
    }

    // ---- helpers ------------------------------------------------------------------------------------------------

    private static void same(Object want, Object got) {
        if (!Objects.equals(want, got)) throw new AssertionError("wanted <" + want + ">, got <" + got + ">");
    }

    private static void yes(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }

    /** A log line's date and time, as the game writes them. */
    private static String stamp(long ms) {
        return "[" + STAMP.format(Instant.ofEpochMilli(ms).atZone(UTC)) + "] ";
    }

    private static String iso(long ms) {
        return Instant.ofEpochMilli(ms).toString();
    }

    private static String day(long ms) {
        return Instant.ofEpochMilli(ms).atZone(UTC).toLocalDate().toString();
    }

    /** One event line: {"v":1,"time":...,"type":...} and the fields given as name, value pairs. */
    private static String event(long ms, String type, Object... fields) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("v", 1);
        m.put("time", iso(ms));
        m.put("type", type);
        for (int i = 0; i + 1 < fields.length; i += 2) m.put((String) fields[i], fields[i + 1]);
        return Json.write(m);
    }

    private static Path modFolder(Path server) throws IOException {
        Path folder = server.resolve("cosmiocraft").resolve("server-mod");
        Files.createDirectories(folder);
        return folder;
    }

    private static void append(Path file, List<String> lines) throws IOException {
        Files.createDirectories(file.getParent());
        Files.write(file, lines, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    private static List<String> kinds(LogBook log) {
        List<String> out = new ArrayList<>();
        for (LogBook.Event e : log.newest(100)) out.add(e.kind());
        return out;
    }

    private static LogBook.Event first(LogBook log, String kind) {
        for (LogBook.Event e : log.newest(100)) if (e.kind().equals(kind)) return e;
        throw new AssertionError("no " + kind + " entry in " + kinds(log));
    }

    // ---- event lines --------------------------------------------------------------------------------------------

    private static void eventLines() {
        LogBook log = new LogBook(Path.of("."), UTC);
        ModLog mod = new ModLog(Path.of("missing"), log, UTC);
        long t = 1_800_000_000_000L;
        same(List.of(), mod.take(""));
        same(List.of(), mod.take("{not json"));
        same(List.of(), mod.take("{\"v\":2,\"time\":\"" + iso(t) + "\",\"type\":\"throttle\"}"));
        same(List.of(), mod.take("{\"v\":1,\"type\":\"throttle\"}"));
        same(List.of(), mod.take(event(t, "something-new", "x", 1)));
        same(List.of(), mod.take(event(t, "join", "name", "Ferret_99")));
        same(List.of(), mod.take(event(t, "refused", "name", "Ferret_99", "reason", "timeout")));
        same(0L, mod.lastHeartbeat());
        same(List.of(), mod.take(event(t, "heartbeat", "run", "r1", "uptimeSeconds", 60)));
        same(t, mod.lastHeartbeat());

        // The times of a join add no entry; Health asks for them.
        same(List.of(), mod.joinTimes(0));
        same(List.of(), mod.take(event(t, "join-time", "name", "Ferret_99", "uuid", "u1", "loginMs", 3012.5,
            "worstTickMs", 3050.25)));
        same(List.of(), mod.take(event(t + 5000, "join-time", "name", "Tomasz_W", "uuid", "u2", "loginMs", null,
            "worstTickMs", 61)));
        same(List.of(), mod.take(event(t + 6000, "join-time", "name", "Ferret_99")));
        same(List.of(), mod.take(event(t + 7000, "join-time", "worstTickMs", 50)));
        same(List.of(new ModLog.JoinTime(t, "Ferret_99", 3012.5, 3050.25), new ModLog.JoinTime(t + 5000, "Tomasz_W", -1, 61)),
            mod.joinTimes(0));
        same(List.of(new ModLog.JoinTime(t + 5000, "Tomasz_W", -1, 61)), mod.joinTimes(t + 1));
        same(Map.of("time", t, "name", "Ferret_99", "loginMs", 3012.5, "worstTickMs", 3050.25),
            mod.joinTimes(0).get(0).toJson());
        same(Map.of("time", t + 5000, "name", "Tomasz_W", "worstTickMs", 61.0), mod.joinTimes(0).get(1).toJson());
        for (int i = 0; i < 250; i++) mod.take(event(t + 10_000 + i, "join-time", "name", "Ferret_99", "worstTickMs", 50));
        same(200, mod.joinTimes(0).size());
        same(t + 10_050, mod.joinTimes(0).get(0).time());

        List<LogBook.ModEvent> refused = mod.take(event(t, "refused", "name", "Tomasz_W", "address", "203.0.113.4",
            "reason", "channels", "text", "Mismatched mod channel list", "mods", List.of("Create", "Supplementaries")));
        same(1, refused.size());
        LogBook.ModEvent r = refused.get(0);
        same(LogBook.REFUSED, r.event().kind());
        same(LogBook.REFUSED, r.twin());
        same("Tomasz_W", r.event().player());
        same(t, r.event().time());
        same("mods", r.event().detail().get("why"));
        same("channels", r.event().detail().get("reason"));
        same(List.of("Create", "Supplementaries"), r.event().detail().get("mods"));
        same("refused", r.event().detail().get("mod"));

        LogBook.ModEvent scan = mod.take(event(t, "refused", "address", "192.0.2.9", "reason", "throttled",
            "text", "Too many attempts")).get(0);
        same(LogBook.SCANNER, scan.event().kind());
        same("192.0.2.9", scan.event().detail().get("address"));

        LogBook.ModEvent throttle = mod.take(event(t, "throttle", "address", "192.0.2.9", "refusals", 5,
            "until", iso(t + 900_000))).get(0);
        same(LogBook.THROTTLE, throttle.event().kind());
        same(t + 900_000, throttle.event().detail().get("until"));

        LogBook.ModEvent countdown = mod.take(event(t, "countdown", "restartAt", 1_800_000_600L, "minutes", 10,
            "players", 3)).get(0);
        same(1_800_000_600_000L, countdown.event().detail().get("restartAt"));

        same(LogBook.CHAPTER, mod.take(event(t, "chapter", "chapter", "0A1B2C3D4E5F6071", "title", "Getting started",
            "party", Map.of("id", "x", "name", "The Diggers"), "members", List.of("A_1"), "first", true))
            .get(0).event().kind());
        same(ModLog.why("not-whitelisted"), LogBook.WHITELIST);
        same(ModLog.why("no-neoforge"), LogBook.NO_NEOFORGE);
        same(ModLog.why("hold"), LogBook.OTHER);
    }

    // ---- the log and the mod together -----------------------------------------------------------------------------

    private static void history(Path server) throws IOException {
        long t0 = System.currentTimeMillis() - 3 * 3_600_000L;
        append(server.resolve("logs").resolve("latest.log"), List.of(
            stamp(t0) + LAUNCH,
            stamp(t0 + 10_000) + DONE,
            stamp(t0 + 400_000) + LOGIN + "Ferret_99 (/198.51.100.2:1234) lost connection: " + WHITELIST,
            stamp(t0 + 600_000) + MAIN + "Alexandra_Rios has made the advancement [Stone Age]",
            stamp(t0 + 800_000) + MAIN + "Stopping server"));
        Path folder = modFolder(server);
        append(folder.resolve("events-" + day(t0) + ".jsonl"), List.of(
            event(t0 + 10_400, "run-start", "run", "r1", "pack", "1.4.0", "mod", "1.0.0", "minecraft", "1.21.1"),
            event(t0 + 70_000, "heartbeat", "run", "r1"),
            event(t0 + 400_050, "refused", "name", "Ferret_99", "address", "198.51.100.2", "reason", "not-whitelisted",
                "text", WHITELIST),
            event(t0 + 430_000, "refused", "address", "192.0.2.9", "reason", "throttled", "text", "Too many attempts"),
            event(t0 + 431_000, "throttle", "address", "192.0.2.9", "refusals", 5, "until", iso(t0 + 1_331_000)),
            event(t0 + 480_000, "first-arrival", "name", "Alexandra_Rios", "dimension", "minecraft:the_nether"),
            event(t0 + 600_020, "advancement", "id", "cosmiocraft:stone_age", "title", "Stone Age",
                "name", "Alexandra_Rios", "first", true),
            event(t0 + 700_000, "refused", "name", "Slow_1", "reason", "timeout"),
            "{\"v\":2,\"time\":\"" + iso(t0 + 710_000) + "\",\"type\":\"throttle\"}",
            "garbage",
            event(t0 + 820_000, "run-stop", "run", "r1", "uptimeSeconds", 810, "clean", true)));

        LogBook log = new LogBook(server, UTC);
        log.loadHistory();
        new ModLog(folder, log, UTC).loadHistory();
        same(List.of("stopped", "advancement", "first", "throttle", "scanner", "refused", "started"), kinds(log));
        LogBook.Event started = first(log, LogBook.STARTED);
        same("1.4.0", started.detail().get("pack"));
        same(48.123, started.detail().get("seconds"));
        same(t0 + 10_000, started.time());
        LogBook.Event refused = first(log, LogBook.REFUSED);
        same("whitelist", refused.detail().get("why"));
        same("not-whitelisted", refused.detail().get("reason"));
        same(WHITELIST, refused.text());
        same(true, first(log, LogBook.ADVANCEMENT).detail().get("first"));
        same("Stone Age", first(log, LogBook.ADVANCEMENT).text());
        same(true, first(log, LogBook.STOPPED).detail().get("clean"));
        same(null, first(log, LogBook.STOPPED).detail().get("unexpected"));

        // The connection attempts have the mod's reasons, by address.
        same("not-whitelisted", log.attempts().list("Ferret_99", null, 10).get(0).reason());
        same(Map.of("not-whitelisted", 1), log.attempts().address("198.51.100.2").get("reasons"));
        same(Map.of("throttled", 1), log.attempts().address("192.0.2.9").get("reasons"));
        same(1, log.attempts().address("192.0.2.9").get("scans"));
    }

    private static void live(Path server) throws IOException {
        Path folder = modFolder(server);
        Files.createDirectories(server.resolve("logs"));
        LogBook log = new LogBook(server, UTC);
        log.loadHistory();
        ModLog mod = new ModLog(folder, log, UTC);
        mod.loadHistory();
        List<LogBook.Event> sent = new ArrayList<>();
        log.listen(o -> {
            if (o instanceof LogBook.Event e) sent.add(e);
        });
        long t0 = System.currentTimeMillis() - 600_000;
        Path latest = server.resolve("logs").resolve("latest.log");
        Path events = folder.resolve("events-" + day(t0) + ".jsonl");

        // The log first, then the mod.
        append(latest, List.of(stamp(t0) + LAUNCH, stamp(t0 + 10_000) + DONE,
            stamp(t0 + 60_000) + LOGIN + "Ferret_99 (/198.51.100.2:1234) lost connection: " + WHITELIST));
        log.poll();
        append(events, List.of(event(t0 + 10_300, "run-start", "run", "r1", "pack", "1.4.0"),
            event(t0 + 60_020, "refused", "name", "Ferret_99", "address", "198.51.100.2", "reason", "not-whitelisted",
                "text", WHITELIST)));
        mod.poll();
        same(List.of("refused", "started"), kinds(log));
        same("not-whitelisted", first(log, LogBook.REFUSED).detail().get("reason"));
        same("1.4.0", first(log, LogBook.STARTED).detail().get("pack"));

        // The mod first, then the log: the page gets the log's words in the place of the mod's entry.
        append(events, List.of(event(t0 + 120_000, "advancement", "id", "cosmiocraft:stone_age", "title", "Stone Age",
            "name", "Alexandra_Rios", "first", true)));
        mod.poll();
        long seq = sent.get(sent.size() - 1).seq();
        same(LogBook.ADVANCEMENT, sent.get(sent.size() - 1).kind());
        append(latest, List.of(stamp(t0 + 120_010) + MAIN + "Alexandra_Rios has made the advancement [Stone Age]"));
        log.poll();
        same(List.of("advancement", "refused", "started"), kinds(log));
        LogBook.Event advancement = first(log, LogBook.ADVANCEMENT);
        same(seq, advancement.seq());
        same(seq, sent.get(sent.size() - 1).seq());
        same("made the advancement", advancement.detail().get("how"));
        same(true, advancement.detail().get("first"));

        // An approval from the dashboard: one entry, the dashboard's, with the mod's fields.
        log.note(LogBook.DASHBOARD, "Ferret_99", "Approved the held login of Ferret_99", Map.of("what", "approve"));
        append(events, List.of(event(System.currentTimeMillis(), "hold-approved", "name", "Ferret_99",
            "address", "203.0.113.50", "by", "Rcon")));
        mod.poll();
        same(List.of("dashboard", "advancement", "refused", "started"), kinds(log));
        same("203.0.113.50", first(log, LogBook.DASHBOARD).detail().get("address"));
        // From the game's console instead: an entry of its own.
        append(events, List.of(event(System.currentTimeMillis(), "hold-approved", "name", "Tomasz_W",
            "address", "203.0.113.51", "by", "Server")));
        mod.poll();
        same(LogBook.APPROVED, kinds(log).get(0));
    }

    private static void killed(Path server) throws IOException {
        long t0 = System.currentTimeMillis() - 2 * 3_600_000L;
        long t1 = t0 + 3_600_000;
        Path logs = server.resolve("logs");
        Files.createDirectories(logs);
        // The first run: started, then nothing more after 30 minutes. The second: started again.
        try (OutputStream out = new GZIPOutputStream(Files.newOutputStream(logs.resolve(day(t0) + "-1.log.gz")))) {
            out.write(String.join("\n", stamp(t0) + LAUNCH, stamp(t0 + 60_000) + DONE,
                stamp(t0 + 1_800_000) + MAIN + "<Alexandra_Rios> back soon", "").getBytes(StandardCharsets.UTF_8));
        }
        Path latest = logs.resolve("latest.log");
        append(latest, List.of(stamp(t1) + LAUNCH, stamp(t1 + 60_000) + DONE));
        Path folder = modFolder(server);
        append(folder.resolve("events-" + day(t0) + ".jsonl"), List.of(
            event(t0 + 60_300, "run-start", "run", "r1"),
            event(t0 + 1_770_000, "heartbeat", "run", "r1"),
            event(t1 + 60_200, "run-start", "run", "r2")));
        LogBook log = new LogBook(server, UTC);
        log.loadHistory();
        ModLog mod = new ModLog(folder, log, UTC);
        mod.loadHistory();
        same(List.of("started", "stopped", "chat", "started"), kinds(log));
        LogBook.Event stopped = first(log, LogBook.STOPPED);
        same(true, stopped.detail().get("unexpected"));
        same(true, stopped.detail().get("killed"));
        same(t0 + 60_300, stopped.detail().get("since"));

        // The second run goes quiet, and the game is gone: it ended at its last sign of life.
        yes(mod.runQuiet(System.currentTimeMillis()), "the second run has been quiet for an hour");
        mod.endRun();
        yes(!mod.runQuiet(System.currentTimeMillis()), "a run ends once");
        same(List.of("stopped", "started", "stopped", "chat", "started"), kinds(log));
        same(true, first(log, LogBook.STOPPED).detail().get("killed"));
        // The game starts again: the log says the run before ended without a stop, and that is the same entry.
        Files.delete(latest);
        append(latest, List.of(stamp(System.currentTimeMillis()) + LAUNCH));
        log.poll();
        same(List.of("stopped", "started", "stopped", "chat", "started"), kinds(log));
        same(true, first(log, LogBook.STOPPED).detail().get("killed"));
    }

    private static void collapse(Path server) throws IOException {
        long t0 = System.currentTimeMillis() - 3_600_000L;
        Path folder = modFolder(server);
        Path events = folder.resolve("events-" + day(t0) + ".jsonl");
        append(events, List.of(
            event(t0, "lag", "dimension", "minecraft:overworld", "meanMs", 72.5, "worstMs", 140.0, "seconds", 10, "players", 2),
            event(t0 + 50_000, "lag-end", "dimension", "minecraft:overworld", "meanMs", 40.1, "worstMs", 180.0,
                "seconds", 60, "players", 2),
            event(t0 + 100_000, "pregen-progress", "world", "minecraft:overworld", "chunks", 100, "percent", 1.0, "rate", 20.0),
            event(t0 + 160_000, "pregen-progress", "world", "minecraft:overworld", "chunks", 1300, "percent", 13.0, "rate", 20.0),
            event(t0 + 220_000, "pregen-progress", "world", "minecraft:overworld", "chunks", 2500, "percent", 25.0, "rate", 20.0)));
        Files.createDirectories(server.resolve("logs"));
        LogBook log = new LogBook(server, UTC);
        log.loadHistory();
        ModLog mod = new ModLog(folder, log, UTC);
        mod.loadHistory();
        same(List.of("pregen", "lagging"), kinds(log));
        LogBook.Event lag = first(log, LogBook.LAGGING);
        same(t0, lag.time());
        same(60L, Json.number(lag.detail().get("seconds")));
        same(180.0, lag.detail().get("worstMs"));
        same(t0 + 50_000, lag.detail().get("ended"));
        LogBook.Event pregen = first(log, LogBook.PREGEN);
        same(t0 + 100_000, pregen.time());
        same(2500L, Json.number(pregen.detail().get("chunks")));
        same(t0 + 220_000, pregen.detail().get("at"));

        // Live: progress goes on in the same entry; the end of the task is an entry of its own.
        append(events, List.of(
            event(t0 + 280_000, "pregen-progress", "world", "minecraft:overworld", "chunks", 3700, "percent", 37.0),
            event(t0 + 300_000, "pregen-done", "world", "minecraft:overworld", "chunks", 10_000, "percent", 100.0),
            event(t0 + 400_000, "lag", "dimension", "minecraft:the_nether", "meanMs", 60.0, "worstMs", 90.0, "seconds", 10),
            event(t0 + 420_000, "lag-end", "dimension", "minecraft:the_nether", "meanMs", 30.0, "worstMs", 95.0, "seconds", 30)));
        mod.poll();
        same(List.of("lagging", "pregen", "pregen", "lagging"), kinds(log));
        same(3700L, Json.number(log.newest(100).get(2).detail().get("chunks")));
        same(t0 + 420_000, first(log, LogBook.LAGGING).detail().get("ended"));
    }

    // ---- state.json and control.json ------------------------------------------------------------------------------

    private static ServerFiles stateFiles(Path server, Map<String, Object> state) throws IOException {
        Path folder = modFolder(server);
        if (state != null) Files.writeString(folder.resolve("state.json"), Json.write(state), StandardCharsets.UTF_8);
        return new ServerFiles(server, () -> server.resolve("world"));
    }

    private static Map<String, Object> stateJson(long time, Object... more) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("v", 1);
        m.put("time", iso(time));
        m.put("run", "r1");
        m.put("mod", "1.0.0");
        for (int i = 0; i + 1 < more.length; i += 2) m.put((String) more[i], more[i + 1]);
        return m;
    }

    private static void state(Path root) throws IOException {
        long now = System.currentTimeMillis();
        Files.createDirectories(root.resolve("none"));
        same("absent", new ServerFiles(root.resolve("none"), () -> root).status(0, now).get("status"));
        same(false, new ServerFiles(root.resolve("none"), () -> root).present());

        ServerFiles fresh = stateFiles(root.resolve("fresh"), stateJson(now - 5_000));
        same("fresh", fresh.status(0, now).get("status"));
        yes(fresh.present(), "state.json is the mod's");
        yes(fresh.state().fresh(now), "written five seconds ago");
        same("1.0.0", fresh.status(0, now).get("mod"));

        // Old, but heartbeats still arrive: saving is off for a backup.
        ServerFiles paused = stateFiles(root.resolve("paused"), stateJson(now - 300_000));
        same("paused", paused.status(now - 30_000, now).get("status"));
        same("stale", paused.status(now - 600_000, now).get("status"));
        same("stale", paused.status(0, now).get("status"));
        ServerFiles withHeartbeat = stateFiles(root.resolve("heartbeat"), stateJson(now - 300_000, "heartbeat", iso(now - 20_000)));
        same("paused", withHeartbeat.status(0, now).get("status"));

        ServerFiles stopped = stateFiles(root.resolve("stopped"), stateJson(now - 5_000, "stopped", iso(now - 5_000)));
        same("stopped", stopped.status(0, now).get("status"));
        yes(!stopped.state().fresh(now), "a stopped server's state is not fresh");

        Map<String, Object> later = stateJson(now);
        later.put("v", 2);
        ServerFiles other = stateFiles(root.resolve("other"), later);
        same("unreadable", other.status(0, now).get("status"));
        same(null, other.state());

        ServerFiles damaged = stateFiles(root.resolve("damaged"), null);
        Files.writeString(modFolder(root.resolve("damaged")).resolve("state.json"), "{\"v\":1,\"time\":", StandardCharsets.UTF_8);
        same("unreadable", damaged.status(0, now).get("status"));

        same(Instant.parse("2026-12-13T09:00:10.200Z").toEpochMilli(), ServerFiles.time("2026-12-13T10:00:10.200+01:00"));
        same(-1L, ServerFiles.time("yesterday"));
        same(-1L, ServerFiles.time(null));
    }

    private static void control(Path server) throws IOException {
        ServerFiles files = stateFiles(server, null);
        same(ServerFiles.Control.NONE, files.control());
        files.writeControl(new ServerFiles.Control(1_900_000_000_500L, true));
        Path file = modFolder(server).resolve("control.json");
        Map<String, Object> written = Json.object(Json.parse(Files.readString(file)));
        same(1L, Json.number(written.get("v")));
        same(1_900_000_000L, Json.number(written.get("restartAt")));
        same(true, written.get("maintenance"));
        same(new ServerFiles.Control(1_900_000_000_000L, true), files.control());
        yes(!Files.exists(file.resolveSibling("control.json.tmp")), "no temporary file is left");
        yes(!written.containsKey("backupAt"), "no backup time without a schedule");
        // The next scheduled backup's time is kept beside the plan, in whole seconds, and a change of the plan keeps it.
        files.noteBackupAt(1_900_000_600_700L);
        written = Json.object(Json.parse(Files.readString(file)));
        same(1_900_000_600L, Json.number(written.get("backupAt")));
        same(1_900_000_000L, Json.number(written.get("restartAt")));
        files.updateControl(c -> c.withRestartAt(null));
        same(new ServerFiles.Control(null, true, null, 1_900_000_600_000L), files.control());
        files.noteBackupAt(null);
        same(new ServerFiles.Control(null, true), files.control());
        files.writeControl(new ServerFiles.Control(null, false));
        written = Json.object(Json.parse(Files.readString(file)));
        yes(written.containsKey("restartAt") && written.get("restartAt") == null, "restartAt is written as null");
        same(ServerFiles.Control.NONE, files.control());
        // The mod's event files make it present; control.json, the dashboard's own, does not.
        yes(!files.present(), "control.json alone is not the mod");
        append(modFolder(server).resolve("events-2026-12-13.jsonl"), List.of(event(0, "heartbeat")));
        yes(files.present(), "an event file is the mod's");
    }

    // ---- the world's records ------------------------------------------------------------------------------------

    private static void works(Path server) throws IOException {
        Path world = server.resolve("world");
        ServerFiles files = new ServerFiles(server, () -> world);
        same(List.of(100, 250, 500, 1000, 2500), files.thresholds().get("shared"));
        same(Map.of(), files.thresholds().get("goals"));
        same(null, PlayersPage.records(files));
        same(null, PlayersPage.works(files));

        Files.createDirectories(server.resolve("config"));
        Files.writeString(server.resolve("config").resolve("cosmiocraft_server-common.toml"), String.join("\n",
            "[milestones]", "\tannounceFirsts = true",
            "[commonWorks]", "\t#Thresholds of every goal", "\tthresholds = [10, 20]",
            "\tgoalThresholds = [\"bridge=5,15\", \"tower=1\"]",
            "[pregeneration]", "\tthresholds = [999]", ""), StandardCharsets.UTF_8);
        same(List.of(10, 20), files.thresholds().get("shared"));
        same(Map.of("bridge", List.of(5, 15), "tower", List.of(1)), files.thresholds().get("goals"));

        long t = 1_800_000_000_000L;
        Path records = world.resolve("cosmiocraft");
        Files.createDirectories(records);
        Files.writeString(records.resolve("records.json"), Json.write(Map.of("v", 1,
            "dimensions", Map.of("minecraft:the_nether", Map.of("name", "Alexandra_Rios", "uuid", "u1", "time", iso(t + 2_000)),
                "minecraft:the_end", Map.of("name", "Tomasz_W", "uuid", "u2", "time", iso(t + 9_000))),
            "advancements", Map.of("cosmiocraft:stone_age", Map.of("title", "Stone Age", "name", "Ferret_99", "uuid", "u3",
                "time", iso(t + 1_000))),
            "chapters", List.of(
                Map.of("chapter", "0a1b2c3d4e5f6071", "title", "Getting started", "party", Map.of("id", "p1", "name", "The Diggers"),
                    "members", List.of("Ferret_99"), "time", iso(t + 5_000), "first", true),
                Map.of("chapter", "0A1B2C3D4E5F6071", "title", "Getting started", "party", Map.of("id", "p2", "name", "Night Shift"),
                    "members", List.of("Tomasz_W"), "time", iso(t + 7_000), "first", false)))), StandardCharsets.UTF_8);
        Map<String, Object> r = PlayersPage.records(files);
        List<Object> dims = Json.array(r.get("dimensions"));
        same("minecraft:the_nether", Json.object(dims.get(0)).get("id"));
        same("Tomasz_W", Json.object(dims.get(1)).get("name"));
        same("Stone Age", Json.object(Json.array(r.get("advancements")).get(0)).get("title"));
        List<Object> chapters = Json.array(r.get("chapters"));
        same(1, chapters.size());
        same("The Diggers", Json.object(chapters.get(0)).get("party"));
        same(2, Json.object(chapters.get(0)).get("parties"));
        same("0A1B2C3D4E5F6071", Json.object(chapters.get(0)).get("id"));

        Files.writeString(records.resolve("works.json"), Json.write(Map.of("v", 1,
            "goals", Map.of("bridge", Map.of("reached", Map.of("5", iso(t)))))), StandardCharsets.UTF_8);
        List<Map<String, Object>> w = PlayersPage.works(files);
        same(1, w.size());
        same(null, w.get(0).get("score"));
        same(List.of(5, 15), w.get(0).get("thresholds"));
        same(Map.of("5", t), w.get(0).get("reached"));
        stateFiles(server, stateJson(System.currentTimeMillis(), "works", Map.of("bridge", 12, "mill", 3)));
        w = PlayersPage.works(files);
        same(List.of("bridge", "mill"), List.of(w.get(0).get("goal"), w.get(1).get("goal")));
        same(12L, w.get(0).get("score"));
        same(List.of(10, 20), w.get(1).get("thresholds"));
    }

    // ---- the planned restart ------------------------------------------------------------------------------------

    private static final class FakeServer implements RestartPlan.Server {
        boolean running = true;
        boolean busy;
        boolean backingUp;
        String outcome;
        Long startedAt;
        int restarts;
        /** Another start or stop, a world job or the updater is at work: a restart is refused. */
        boolean refuses;

        @Override
        public boolean running() {
            return running;
        }

        @Override
        public boolean canRestart() {
            return true;
        }

        @Override
        public Long startedAt() {
            return startedAt;
        }

        @Override
        public void restart(Control.Notices notices) throws RequestError {
            if (refuses) throw new RequestError("control.busy", "A start, stop or restart is already in progress.");
            restarts++;
            busy = true;
        }

        @Override
        public boolean busy() {
            return busy;
        }

        @Override
        public boolean backingUp() {
            return backingUp;
        }

        @Override
        public String outcome() {
            return outcome;
        }
    }

    private static void plan(Path server) throws IOException, RequestError {
        ServerFiles files = stateFiles(server, null);
        Files.createDirectories(server.resolve("data"));
        LogBook log = new LogBook(server, UTC);
        ActionNotes notes = new ActionNotes(server.resolve("data"), log);
        FakeServer game = new FakeServer();
        RestartPlan plan = new RestartPlan(files, notes, 60, game);
        long now = System.currentTimeMillis();
        for (long at : new long[] {now + 30_000, now + 8 * 24 * 3_600_000L}) {
            try {
                plan.plan(at, null, "203.0.113.1");
                throw new AssertionError("planned at an impossible time");
            } catch (RequestError e) {
                yes(Set.of("plan.soon", "plan.far").contains(e.problem().code()), e.problem().code());
            }
        }
        long at = (now / 1000 + 600) * 1000;
        plan.plan(at, null, "203.0.113.1");
        same(at, files.control().restartAt());
        same("restartPlanned", first(log, LogBook.DASHBOARD).detail().get("what"));
        same(at, plan.toJson().get("restartAt"));
        same(at - 60_000, plan.toJson().get("begins"));

        plan.tick(now);
        same(0, game.restarts);
        plan.tick(at - 60_000);
        same(1, game.restarts);
        same(true, plan.toJson().get("begun"));
        plan.tick(at);
        same(1, game.restarts);
        // The restart is done, but the server is not back yet.
        game.busy = false;
        game.outcome = "done";
        game.startedAt = at - 3_600_000;
        plan.tick(at + 30_000);
        same(at, files.control().restartAt());
        game.startedAt = at + 50_000;
        plan.tick(at + 60_000);
        same(null, files.control().restartAt());
        same(false, plan.toJson().containsKey("restartAt"));

        // Called off before it begins; the maintenance flag stays as it was.
        plan.maintenance(true, null);
        plan.plan(at, null, null);
        yes(plan.cancel(null), "a plan that has not begun can be called off");
        same(new ServerFiles.Control(null, true), files.control());
        same("restartUnplanned", first(log, LogBook.DASHBOARD).detail().get("what"));

        // The server is not running at the time: nothing to restart. One reading isn't proof (heavy lag), three are.
        plan.plan(at, null, null);
        game.running = false;
        plan.tick(at - 30_000);
        same(at, files.control().restartAt());
        plan.tick(at - 25_000);
        plan.tick(at - 20_000);
        same(1, game.restarts);
        same(null, files.control().restartAt());
        same("restartSkipped", first(log, LogBook.DASHBOARD).detail().get("what"));

        // The dashboard was not running at the time.
        files.writeControl(new ServerFiles.Control(now - 600_000, true));
        plan.load(now);
        same(new ServerFiles.Control(null, true), files.control());
        same("restartMissed", first(log, LogBook.DASHBOARD).detail().get("what"));

        // Cancelled during the warning, from the Logbook: the plan goes too.
        game.running = true;
        plan.plan(at, null, null);
        plan.tick(at - 10_000);
        same(2, game.restarts);
        game.busy = false;
        game.outcome = "cancelled";
        plan.tick(at - 5_000);
        same(null, files.control().restartAt());

        // A world backup at the restart time holds the restart back, however long it takes: the game must not stop
        // while the backup reads the world.
        plan.plan(at, null, null);
        game.backingUp = true;
        plan.tick(at - 60_000);
        plan.tick(at + 20 * 60_000);
        same(2, game.restarts);
        same(at, files.control().restartAt());
        game.backingUp = false;
        plan.tick(at + 21 * 60_000);
        same(3, game.restarts);

        // Other work refuses the restart until it is too late: the plan is given up, and the Logbook says why. It is
        // not a restart the dashboard missed.
        game.busy = false;
        game.outcome = "done";
        game.startedAt = at + 22 * 60_000;
        plan.tick(at + 22 * 60_000);
        same(null, files.control().restartAt());
        plan.plan(at, null, null);
        game.refuses = true;
        plan.tick(at - 60_000);
        plan.tick(at);
        same(at, files.control().restartAt());
        plan.tick(at + RestartPlan.LATE + 1_000);
        same(3, game.restarts);
        same(null, files.control().restartAt());
        same("restartHeldBack", first(log, LogBook.DASHBOARD).detail().get("what"));
        // The next plan starts afresh: a late one without a refusal is a missed one.
        game.refuses = false;
        files.writeControl(new ServerFiles.Control(now - 600_000, true));
        plan.tick(now);
        same("restartMissed", first(log, LogBook.DASHBOARD).detail().get("what"));
    }

    // ---- held logins --------------------------------------------------------------------------------------------

    private static void held(Path server) throws IOException, RequestError {
        long now = System.currentTimeMillis();
        Map<String, Object> connections = Map.of("held", List.of(
            Map.of("name", "Ferret_99", "address", "203.0.113.9", "time", iso(now - 60_000)),
            Map.of("name", "bad name;", "address", "203.0.113.10", "time", iso(now - 60_000))));
        ServerFiles files = stateFiles(server, stateJson(now - 5_000, "connections", connections));
        Map<String, String> accounts = new HashMap<>();
        accounts.put("ferret_99", "none");
        List<Map<String, Object>> items = Attention.held(files.state(), now, accounts, Map.of());
        same(1, items.size());
        same("held", items.get(0).get("kind"));
        same("Ferret_99", items.get(0).get("player"));
        same("203.0.113.9", items.get(0).get("address"));
        same("none", items.get(0).get("account"));
        same(now - 60_000, items.get(0).get("time"));
        same(List.of(), Attention.held(files.state(), now + 3_600_000, accounts, Map.of()));
        same(List.of(), Attention.held(null, now, accounts, Map.of()));
        // Approved from the dashboard a moment ago: state.json has not caught up yet.
        Map<String, Long> approved = Attention.approvals(List.of(new LogBook.Event(9, now - 1_000, LogBook.DASHBOARD,
            "Ferret_99", "Approved", Map.of("what", "approve", "address", "203.0.113.9"))));
        same(List.of(), Attention.held(files.state(), now, accounts, approved));
        // An approval named its address: another address held for the same name still waits.
        ServerFiles two = stateFiles(server, stateJson(now - 5_000, "connections", Map.of("held", List.of(
            Map.of("name", "Ferret_99", "address", "203.0.113.9", "time", iso(now - 60_000)),
            Map.of("name", "Ferret_99", "address", "198.51.100.4", "time", iso(now - 30_000))))));
        List<Map<String, Object>> left = Attention.held(two.state(), now, accounts, approved);
        same(1, left.size());
        same("198.51.100.4", left.get(0).get("address"));
        // An approval without an address (from before addresses were named) covered the name.
        same(List.of(), Attention.held(two.state(), now, accounts, Attention.approvals(List.of(new LogBook.Event(9,
            now - 1_000, LogBook.DASHBOARD, "Ferret_99", "Approved", Map.of("what", "approve"))))));

        // The hold's and the throttle's refusals are not "couldn't get in" items; the rest carry the mod's reason.
        List<LogBook.Event> recent = List.of(
            new LogBook.Event(1, now - 9_000, LogBook.REFUSED, "Ferret_99", "Held",
                Map.of("why", "other", "message", "Held", "reason", "hold")),
            new LogBook.Event(2, now - 8_000, LogBook.REFUSED, "Ferret_99", "Throttled",
                Map.of("why", "other", "message", "Throttled", "reason", "throttled")),
            new LogBook.Event(3, now - 7_000, LogBook.REFUSED, "Tomasz_W", "Mismatched mod channel list",
                Map.of("why", "mods", "message", "Mismatched mod channel list", "reason", "channels",
                    "mods", List.of("Create"))),
            new LogBook.Event(4, now - 6_000, LogBook.REFUSED, "Tomasz_W", "Mismatched mod channel list",
                Map.of("why", "mods", "message", "Mismatched mod channel list", "reason", "channels",
                    "mods", List.of("Create", "Supplementaries"))));
        List<Map<String, Object>> refused = Attention.refusals(recent, Set.of(), new Attempts());
        same(1, refused.size());
        same("Tomasz_W", refused.get(0).get("player"));
        same(2, refused.get(0).get("count"));
        same("channels", refused.get(0).get("reason"));
        same(List.of("Create", "Supplementaries"), refused.get(0).get("mods"));

        // What "cosmiocraft approve" answers.
        same("Approved: Ferret_99 can join from 203.0.113.9.",
            Players.approved("Ferret_99", "Approved: Ferret_99 can join from 203.0.113.9."));
        for (String[] answer : new String[][] {{"No held login for Ferret_99 from 203.0.113.9.", "hold.none"},
            {"Unknown or incomplete command, see below for error", "hold.noMod"},
            {"Incorrect argument for command", "hold.oldMod"},
            {"Logins as Ferret_99 wait from more than one address: 203.0.113.9, 198.51.100.4.", "command.failed"}}) {
            try {
                Players.approved("Ferret_99", answer[0]);
                throw new AssertionError("approved with: " + answer[0]);
            } catch (RequestError e) {
                same(answer[1], e.problem().code());
            }
        }
    }

    private static void fromState(Path server) throws IOException {
        long now = System.currentTimeMillis();
        ServerFiles files = stateFiles(server, stateJson(now,
            "world", Map.of("name", "world", "day", 12, "timeOfDay", 8500, "gameTime", 296500),
            "tick", Map.of("meanMs", 12.5, "worstMs", 40.0),
            "dimensions", List.of(
                Map.of("id", "minecraft:overworld", "meanMs", 10.0, "worstMs", 30.0, "chunks", 900, "entities", 300),
                Map.of("id", "minecraft:the_nether", "meanMs", 80.0, "worstMs", 120.0, "lagging", true)),
            "players", List.of(
                Map.of("name", "Alexandra_Rios", "dimension", "minecraft:the_nether", "x", 10.6, "y", 64.0, "z", -3.2),
                Map.of("name", "Nowhere_1"))));
        List<Metrics.Tick> ticks = HealthPage.ticksFrom(files.state());
        same(3, ticks.size());
        same("minecraft:overworld", ticks.get(0).where());
        same(20.0, ticks.get(0).tps());
        same(12.5, ticks.get(1).tps());
        same(80.0, ticks.get(1).mspt());
        same(Metrics.overall(ticks), ticks.get(2));
        same(12.5, ticks.get(2).mspt());
        Map<String, Players.Place> places = Dashboard.placesFrom(files.state());
        same(1, places.size());
        same(new Players.Place("minecraft:the_nether", 11, 64, -3), places.get("Alexandra_Rios"));
        // The world's clock: the day as the pause menu counts it, the first being 1, and the ticks into it.
        same(Map.of("day", 13L, "timeOfDay", 8500L), files.state().worldClock());
        Path older = server.resolveSibling(server.getFileName() + "-older");
        same(Map.of("day", 1L), stateFiles(older, stateJson(now, "world", Map.of("day", 0, "gameTime", 40))).state().worldClock());
        Path none = server.resolveSibling(server.getFileName() + "-none");
        same(Map.of(), stateFiles(none, stateJson(now, "world", Map.of("name", "world"))).state().worldClock());
    }
}
