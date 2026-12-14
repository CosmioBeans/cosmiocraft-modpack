package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Tests of the /cosmiocraft commands as the dashboard sees them: the request and answer files shared with
 * CosmioCraft server tools, the warning before a stop or restart in control.json, and who asked in the records.
 * Tests.main runs them with its own runner.
 */
final class CommandTests {
    private CommandTests() {}

    private static final String ID = "0f8e5a2c-1111-4222-8333-944445555666";

    static void all(Path root, ServerTests.Runner r) {
        r.test("Commands: a request is taken once and answered in order", () -> requests(root.resolve("cmd-requests")));
        r.test("Commands: requests run one at a time, in the order typed", () -> order(root.resolve("cmd-order")));
        r.test("Commands: old, answered and foreign requests are left alone", () -> stale(root.resolve("cmd-stale")));
        r.test("Commands: running.json while the dashboard runs", () -> heartbeat(root.resolve("cmd-running")));
        r.test("Commands: who asked goes into the record", () -> who(root.resolve("cmd-who")));
        r.test("Commands: control.json keeps the plan and the warning apart", () -> controlFile(root.resolve("cmd-control")));
        r.test("Commands: the warning is in control.json until the stop or its call-off", () -> warning(root.resolve("cmd-warning")));
        r.test("Commands: sizes and backup kinds", CommandTests::values);
    }

    private static void requests(Path server) throws Exception {
        Path data = server.resolve("cosmiocraft").resolve("dashboard");
        List<Requests.Request> seen = Collections.synchronizedList(new ArrayList<>());
        Requests requests = new Requests(server, data, (request, reply) -> {
            seen.add(request);
            reply.send(false, Requests.Line.of("backup.begins"));
            reply.send(true, Requests.Line.of("backup.done", "world-x.tar.gz", "1.2 GB"));
        });
        writeRequest(server, ID, System.currentTimeMillis(), "backup", "{}", "{\"via\":\"game\",\"name\":\"CosmioBeans\"}");
        requests.poll();
        requests.poll();
        Path first = data.resolve("answers").resolve(ID + "-1.json");
        Path second = data.resolve("answers").resolve(ID + "-2.json");
        waitFor(second);
        same(1, seen.size());
        same("backup", seen.get(0).action());
        same("game:CosmioBeans", seen.get(0).from());
        Map<String, Object> a = Json.object(Json.parse(Files.readString(first)));
        same(false, a.get("final"));
        same(1L, Json.number(a.get("n")));
        Map<String, Object> b = Json.object(Json.parse(Files.readString(second)));
        same(true, b.get("final"));
        Map<String, Object> line = Json.object(Json.array(b.get("lines")).get(0));
        same("backup.done", line.get("key"));
        same(List.of("world-x.tar.gz", "1.2 GB"), line.get("values"));

        // A refusal ends the request with the problem's code and English text.
        Requests refusing = new Requests(server, data, (request, reply) -> {
            throw new RequestError("world.online", "Players are online: 2.", "count", 2);
        });
        String other = "1f8e5a2c-1111-4222-8333-944445555666";
        writeRequest(server, other, System.currentTimeMillis(), "restore", "{\"name\":\"w\",\"confirm\":true}",
            "{\"via\":\"console\"}");
        refusing.poll();
        Path refused = data.resolve("answers").resolve(other + "-1.json");
        waitFor(refused);
        Map<String, Object> answer = Json.object(Json.parse(Files.readString(refused)));
        same(false, answer.get("ok"));
        same(true, answer.get("final"));
        same("world.online", Json.object(answer.get("problem")).get("code"));
        same(2L, Json.number(Json.object(Json.object(answer.get("problem")).get("args")).get("count")));
    }

    private static void order(Path server) throws Exception {
        Path data = server.resolve("cosmiocraft").resolve("dashboard");
        List<String> ran = Collections.synchronizedList(new ArrayList<>());
        AtomicInteger running = new AtomicInteger();
        boolean[] overlap = {false};
        Requests requests = new Requests(server, data, (request, reply) -> {
            if (running.incrementAndGet() > 1) overlap[0] = true;
            try {
                Thread.sleep(30);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            ran.add(request.text("name"));
            running.decrementAndGet();
        });
        long now = System.currentTimeMillis();
        // Ids sort the other way round from the times, as random ids do.
        writeRequest(server, "9a000000-0000-4000-8000-000000000000", now, "x", "{\"name\":\"first\"}", "{\"via\":\"rcon\"}");
        writeRequest(server, "8a000000-0000-4000-8000-000000000000", now + 1, "x", "{\"name\":\"second\"}", "{\"via\":\"rcon\"}");
        writeRequest(server, "7a000000-0000-4000-8000-000000000000", now + 2, "x", "{\"name\":\"third\"}", "{\"via\":\"rcon\"}");
        requests.poll();
        for (int i = 0; i < 50 && ran.size() < 3; i++) Thread.sleep(20);
        same(List.of("first", "second", "third"), ran);
        yes(!overlap[0], "two requests ran at once");
    }

    private static void stale(Path server) throws Exception {
        Path data = server.resolve("cosmiocraft").resolve("dashboard");
        AtomicInteger runs = new AtomicInteger();
        Requests requests = new Requests(server, data, (request, reply) -> runs.incrementAndGet());
        writeRequest(server, ID, System.currentTimeMillis() - 5 * 60_000, "restart", "{\"when\":\"now\"}", "{\"via\":\"console\"}");
        String answered = "2f8e5a2c-1111-4222-8333-944445555666";
        writeRequest(server, answered, System.currentTimeMillis(), "stop", "{\"when\":\"now\"}", "{\"via\":\"console\"}");
        Files.createDirectories(data.resolve("answers"));
        Files.writeString(data.resolve("answers").resolve(answered + "-1.json"), "{}");
        Path requestsFolder = server.resolve("cosmiocraft").resolve("server-mod").resolve("requests");
        Files.writeString(requestsFolder.resolve("..json"), "{}");
        Files.writeString(requestsFolder.resolve("3f8e5a2c-1111-4222-8333-944445555666.json"), "{\"v\":2}");
        Files.writeString(requestsFolder.resolve("4f8e5a2c-1111-4222-8333-944445555666.json"),
            "{\"v\":1,\"id\":\"4f8e5a2c-1111-4222-8333-944445555666\",\"time\":" + System.currentTimeMillis()
                + ",\"action\":\"stop\",\"source\":{\"via\":\"browser\"}}");
        requests.poll();
        Thread.sleep(200);
        same(0, runs.get());
        // A request whose answer was the empty reply still gets one: a request never waits forever.
        Requests silent = new Requests(server, data, (request, reply) -> {});
        String quiet = "5f8e5a2c-1111-4222-8333-944445555666";
        writeRequest(server, quiet, System.currentTimeMillis(), "status", "{}", "{\"via\":\"rcon\"}");
        silent.poll();
        Path end = data.resolve("answers").resolve(quiet + "-1.json");
        waitFor(end);
        same(true, Json.object(Json.parse(Files.readString(end))).get("final"));
    }

    private static void heartbeat(Path server) throws IOException {
        Path data = server.resolve("cosmiocraft").resolve("dashboard");
        Requests requests = new Requests(server, data, (request, reply) -> {});
        long before = System.currentTimeMillis();
        requests.heartbeat(Map.of("backups", List.of("world-a.tar.gz")));
        Map<String, Object> m = Json.object(Json.parse(Files.readString(data.resolve("running.json"))));
        same(1L, Json.number(m.get("v")));
        yes(Json.number(m.get("time")) >= before, "the time is now");
        same(ProcessHandle.current().pid(), Json.number(m.get("pid")));
        same(List.of("world-a.tar.gz"), m.get("backups"));
        requests.stopped();
        yes(!Files.exists(data.resolve("running.json")), "running.json goes at the end");
    }

    private static void who(Path server) throws IOException {
        Path data = server.resolve("cosmiocraft").resolve("dashboard");
        Files.createDirectories(data);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        ActionNotes notes = new ActionNotes(data, log);
        notes.note(null, "stopped", "Server stopped from the dashboard", Map.of("from", "game:CosmioBeans"));
        notes.note(null, "backup", "World backup world-x.tar.gz", Map.of("from", "console:"));
        notes.note(null, "restarted", "Server restarted from the dashboard", Map.of("from", "203.0.113.7"));
        List<LogBook.Event> saved = ActionNotes.read(data.resolve("actions.tsv"), 0);
        same(3, saved.size());
        same("game", saved.get(0).detail().get("via"));
        same("CosmioBeans", saved.get(0).detail().get("by"));
        yes(!saved.get(0).detail().containsKey("from"), "a command has no address");
        same("Server stopped (CosmioBeans in game)", saved.get(0).text());
        same("console", saved.get(1).detail().get("via"));
        yes(!saved.get(1).detail().containsKey("by"), "the console has no name");
        same("World backup world-x.tar.gz (server console)", saved.get(1).text());
        same("203.0.113.7", saved.get(2).detail().get("from"));
        same("Server restarted from the dashboard", saved.get(2).text());
    }

    private static void controlFile(Path server) throws IOException {
        ServerFiles files = new ServerFiles(server, () -> server.resolve("world"));
        files.updateControl(c -> c.withRestartAt(1_900_000_000_000L));
        files.updateControl(c -> c.withWarning(new ServerFiles.Warning("restart", 1_900_000_004_000L)));
        files.updateControl(c -> c.withMaintenance(true));
        same(new ServerFiles.Control(1_900_000_000_000L, true, new ServerFiles.Warning("restart", 1_900_000_004_000L)),
            files.control());
        Map<String, Object> written = Json.object(Json.parse(Files.readString(
            server.resolve("cosmiocraft").resolve("server-mod").resolve("control.json"))));
        same(1_900_000_004L, Json.number(Json.object(written.get("warning")).get("at")));
        files.updateControl(c -> c.withWarning(null));
        same(new ServerFiles.Control(1_900_000_000_000L, true), files.control());
        written = Json.object(Json.parse(Files.readString(
            server.resolve("cosmiocraft").resolve("server-mod").resolve("control.json"))));
        yes(!written.containsKey("warning"), "no warning without one under way");
    }

    /** A stop warns through control.json; with the mod counting down, the dashboard's own chat line stays out. */
    private static void warning(Path server) throws Exception {
        Files.createDirectories(server.resolve("cosmiocraft"));
        Files.writeString(server.resolve("server.properties"), "level-name=world\n");
        Files.writeString(server.resolve("cosmiocraft").resolve("settings.conf"), "WARN_SECONDS=2\n");
        Config config = new Config(server);
        Files.createDirectories(config.data);
        ActionNotes notes = new ActionNotes(config.data, new LogBook(server, ZoneId.of("UTC")));
        ServerFiles files = new ServerFiles(server, () -> server.resolve("world"));
        List<String> commands = Collections.synchronizedList(new ArrayList<>());
        boolean[] mod = {true};
        boolean[] up = {true};
        Control control = new Control(config, c -> {
            commands.add(c);
            if (c.equals("stop")) up[0] = false;
            return "";
        }, notes, new UpdateLock(server), () -> up[0], new Control.Warnings() {
            @Override
            public void set(ServerFiles.Warning warning) throws IOException {
                files.updateControl(c -> c.withWarning(warning));
            }

            @Override
            public boolean shownByMod() {
                return mod[0];
            }
        });
        long asked = System.currentTimeMillis();
        control.begin("stop", true, null, "game:CosmioBeans");
        Thread.sleep(300);
        ServerFiles.Warning w = files.control().warning();
        yes(w != null && w.kind().equals("stop"), "the stop's warning is in control.json: " + files.control());
        yes(Math.abs(w.at() - asked - 2000) < 1500, "the stop is WARN_SECONDS ahead");
        yes(control.cancel("console:"), "the stop is called off");
        waitUntilIdle(control);
        same(null, files.control().warning());
        same(List.of(), commands);

        // A call-off at once, before the warning's thread has begun, still finds the stop.
        control.begin("stop", true, null, null);
        yes(control.cancel(null), "a call-off right after the request");
        yes(!control.busy(), "the call-off returns once the stop has ended");
        same(List.of(), commands);

        mod[0] = false;
        control.begin("stop", true, null, null);
        waitUntilIdle(control);
        same(null, files.control().warning());
        same(List.of("say Server stop in 2 seconds.", "stop"), commands);
        List<LogBook.Event> saved = ActionNotes.read(config.data.resolve("actions.tsv"), 0);
        same("stopCancelled", saved.get(0).detail().get("what"));
        same("console", saved.get(0).detail().get("via"));
        same("stopCancelled", saved.get(1).detail().get("what"));
        same("stopped", saved.get(2).detail().get("what"));
    }

    private static void values() {
        same("512 B", Commands.size(512));
        same("1.5 KB", Commands.size(1536));
        same("3.4 MB", Commands.size(3_565_158));
        same("12 GB", Commands.size(12L * 1024 * 1024 * 1024));
        same("update", Commands.kindOf("cosmiocraft-20261214-040000"));
        same("world", Commands.kindOf("world-2026-12-14_04-00-00.tar.gz"));
        same("world", Commands.kindOf(null));
        same("2026-12-14 04:00", Commands.time(1_797_220_800_000L, ZoneId.of("UTC")));
    }

    // ---- helpers --------------------------------------------------------------------------------------------------

    private static void writeRequest(Path server, String id, long time, String action, String args, String source)
        throws IOException {
        Path folder = server.resolve("cosmiocraft").resolve("server-mod").resolve("requests");
        Files.createDirectories(folder);
        Files.writeString(folder.resolve(id + ".json"), "{\"v\":1,\"id\":\"" + id + "\",\"time\":" + time
            + ",\"action\":\"" + action + "\",\"args\":" + args + ",\"source\":" + source + "}", StandardCharsets.UTF_8);
    }

    private static void waitFor(Path file) throws InterruptedException {
        for (int i = 0; i < 50 && !Files.exists(file); i++) Thread.sleep(50);
        yes(Files.exists(file), "no " + file.getFileName());
    }

    private static void waitUntilIdle(Control control) throws InterruptedException {
        for (int i = 0; i < 100 && control.busy(); i++) Thread.sleep(50);
        yes(!control.busy(), "still busy: " + control.status());
    }

    private static void same(Object want, Object got) {
        if (!Objects.equals(want, got)) throw new AssertionError("wanted <" + want + ">, got <" + got + ">");
    }

    private static void yes(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }
}
