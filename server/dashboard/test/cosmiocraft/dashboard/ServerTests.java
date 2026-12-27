package cosmiocraft.dashboard;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.cert.CertPathBuilder;
import java.security.cert.PKIXBuilderParameters;
import java.security.cert.TrustAnchor;
import java.security.cert.X509CertSelector;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Properties;
import java.util.Set;
import java.util.zip.CRC32;
import java.util.zip.Deflater;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import javax.net.ssl.CertPathTrustManagerParameters;
import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLException;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLServerSocket;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManagerFactory;

/**
 * Tests of the Health and Server pages' parts: tick times by dimension and their history, tracking, the history start,
 * the server-list message and icon, the certificate authority and its certificates, and the sessions. Tests.main runs
 * them with its own runner.
 */
final class ServerTests {
    private ServerTests() {}

    interface Runner {
        void test(String name, Tests.Body body);
    }

    static void all(Path root, Runner r) {
        r.test("Tick times by dimension, and metrics.tsv from before them", () -> metrics(root.resolve("metrics")));
        r.test("The disk's free room once a day, and the days it lasts", () -> disk(root.resolve("disk")));
        r.test("The note for players who join: once each, again after a change, and kept in its file",
            () -> joinNote(root.resolve("join-note")));
        r.test("A crash's cause by the pack's rules: those with advice for a server, and the mods folder against the release",
            () -> crashRules(root.resolve("crash-rules")));
        r.test("A chart's points: every sample of a day, the highest of each ten minutes of a week", ServerTests::chartPoints);
        r.test("Dimension names from the mods' language files", () -> dimensions(root.resolve("dimensions")));
        r.test("neoforge track answers, and their units", ServerTests::tracking);
        r.test("The history start leaves earlier history out, and deletes nothing", () -> historyStart(root.resolve("history")));
        r.test("The motd is written with escapes, keeping comments and order", () -> motdWriter(root.resolve("motd")));
        r.test("The motd check", ServerTests::motdCheck);
        r.test("The motd's versions: the pack's, Minecraft's and NeoForge's, also behind formatting codes", ServerTests::motdVersions);
        r.test("The default motd is the release's own line with the release's versions", () -> motdDefault(root.resolve("motd-default")));
        r.test("The web server closes a request that doesn't arrive, and connections past its limit", ServerTests::webLimits);
        r.test("Server settings: limits, defaults, and a change the running game takes or not", () -> settings(root.resolve("settings")));
        r.test("Only a whole 64 x 64 PNG becomes the icon", () -> icon(root.resolve("icon")));
        r.test("A certificate chain from the dashboard's own authority", ServerTests::chain);
        r.test("The dashboard's certificate files, renewal and the owner's own", () -> tls(root.resolve("tls")));
        r.test("Sessions are listed and ended", () -> sessions(root.resolve("sessions")));
    }

    /**
     * The JDK reads its web server's limits once, at the server's first use, and no other test opens one: this is that
     * first use, as in the dashboard. The request time is given beforehand, as a start line's -D would (and short,
     * to keep the test short); the connection limit is the dashboard's own.
     */
    private static void webLimits() throws Exception {
        System.setProperty("sun.net.httpserver.maxReqTime", "2");
        InetAddress loopback = InetAddress.getByAddress(new byte[] {127, 0, 0, 1});
        com.sun.net.httpserver.HttpServer server = Web.open(new InetSocketAddress(loopback, 0), null);
        same("2", System.getProperty("sun.net.httpserver.maxReqTime"));
        same(Web.MAX_CONNECTIONS, System.getProperty("jdk.httpserver.maxConnections"));
        same("200", Web.MAX_CONNECTIONS);
        same("30", Web.MAX_REQUEST_SECONDS);
        server.createContext("/", x -> {
            x.sendResponseHeaders(204, -1);
            x.close();
        });
        server.start();
        int port = server.getAddress().getPort();
        byte[] whole = "GET / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII);
        List<Socket> held = new ArrayList<>();
        try {
            same("answered", webAnswer(loopback, port, whole, 5000));
            // As many connections as the limit, each silent; the next one is closed without an answer.
            int limit = Integer.parseInt(Web.MAX_CONNECTIONS);
            for (int i = 0; i < limit; i++) held.add(webConnect(loopback, port));
            same("closed", webAnswer(loopback, port, whole, 5000));
            for (Socket s : held) s.close();
            held.clear();
            // Once they are gone, requests are answered again.
            String again = "closed";
            for (int tries = 0; tries < 100 && !again.equals("answered"); tries++) {
                Thread.sleep(50);
                again = webAnswer(loopback, port, whole, 5000);
            }
            same("answered", again);
            // A request that starts and never ends is closed, here after the 2 seconds given.
            long before = System.nanoTime();
            same("closed", webAnswer(loopback, port, "GET / HTTP/1.1\r\n".getBytes(StandardCharsets.US_ASCII), 20_000));
            long took = (System.nanoTime() - before) / 1_000_000;
            yes(took >= 1000, "not before its time: " + took + " ms");
        } finally {
            for (Socket s : held) s.close();
            server.stop(0);
        }
    }

    /** A connection to the test's web server; the listener's queue may be full for a moment, so with more than one try. */
    private static Socket webConnect(InetAddress host, int port) throws Exception {
        for (int tries = 0; ; tries++) {
            Socket s = new Socket();
            try {
                s.connect(new InetSocketAddress(host, port), 5000);
                return s;
            } catch (IOException e) {
                s.close();
                if (tries >= 20) throw e;
                Thread.sleep(50);
            }
        }
    }

    /** Sends these bytes and waits: "answered", "closed" (no answer, the connection ended) or "silent" (still open). */
    private static String webAnswer(InetAddress host, int port, byte[] request, int waitMs) throws Exception {
        try (Socket s = webConnect(host, port)) {
            s.setSoTimeout(waitMs);
            try {
                s.getOutputStream().write(request);
                s.getOutputStream().flush();
                return s.getInputStream().read() >= 0 ? "answered" : "closed";
            } catch (java.net.SocketTimeoutException e) {
                return "silent";
            } catch (IOException e) {
                return "closed";
            }
        }
    }

    private static void same(Object want, Object got) {
        if (!Objects.equals(want, got)) throw new AssertionError("wanted <" + want + ">, got <" + got + ">");
    }

    private static void yes(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }

    private static void refused(String code, Tests.Body body) throws Exception {
        try {
            body.run();
        } catch (RequestError e) {
            same(code, e.problem().code());
            return;
        }
        throw new AssertionError("not refused: wanted " + code);
    }

    // ---- Health -------------------------------------------------------------------------------------------------

    private static void crashRules(Path server) throws IOException {
        String rules = """
            {"format": 1, "rules": [
              {"id": "shaders", "text": ["shaderpack"], "fix": "shaders-off",
               "title": {"en": "Shader Crash"}, "advice": {"en": "For the game on a player's computer."}},
              {"id": "added-jar-conflict", "text": ["mod loading|mixin|crash"], "named_added_jar": true,
               "title": {"en": "Incompatible Mod Added by Hand", "es": "Mod incompatible"},
               "advice": {"en": "The app's advice."}, "server_advice": {"en": "The server's advice.", "es": "El consejo."}},
              {"id": "missing-pinned-jar", "text": ["requires|dependenc"], "missing_pinned_jar": true,
               "title": {"en": "Pack Mod Missing"}, "advice": {"en": "a"}, "server_advice": {"en": "Run the installer."}},
              {"id": "out-of-memory", "text": ["java\\\\.lang\\\\.OutOfMemoryError: (?:Java heap space|GC overhead limit exceeded)"],
               "title": {"en": "Out of Memory"}, "advice": {"en": "a"}, "server_advice": {"en": "Raise -Xmx."}},
              {"id": "bad-pattern", "text": ["(unclosed"], "title": {"en": "T"}, "advice": {"en": "a"}, "server_advice": {"en": "s"}},
              {"id": "no-english", "text": ["x"], "title": {"en": "T"}, "advice": {"en": "a"}, "server_advice": {"es": "s"}},
              {"id": "no-condition", "title": {"en": "T"}, "advice": {"en": "a"}, "server_advice": {"en": "s"}}
            ]}""";
        // Only the rules with advice for a server, and of those the ones that can be read.
        List<CrashRules.Rule> read = CrashRules.read(rules);
        List<String> ids = new ArrayList<>();
        for (CrashRules.Rule r : read) ids.add(r.id());
        same(List.of("added-jar-conflict", "missing-pinned-jar", "out-of-memory"), ids);
        same(List.of(), CrashRules.read("{\"format\": 2, \"rules\": []}"));
        same(List.of(), CrashRules.read("not JSON"));

        CrashRules.Jars none = new CrashRules.Jars(List.of(), List.of());
        CrashRules.Jars added = new CrashRules.Jars(List.of("extra-mod-1.0.jar", "Other.jar"), List.of());
        String modList = "\t\textra-mod-1.0.jar                  |Extra Mod                     |extra                         |1.0\n";
        // Capitals aside, and the advice is the server's.
        CrashRules.Cause memory = CrashRules.match(read, "java.lang.outofmemoryerror: Java heap space\n\tat x", none);
        same("out-of-memory", memory.id());
        same(Map.of("en", "Raise -Xmx."), memory.advice());
        same(null, memory.toJson().get("jars"));
        // A jar the mod list names is only loaded: the crash has to name it elsewhere.
        same(null, CrashRules.match(read, "Mod loading has failed\n" + modList, added));
        CrashRules.Cause conflict = CrashRules.match(read, "Mixin apply failed\n\tat extra-mod-1.0.jar//Extra.run\n" + modList, added);
        same("added-jar-conflict", conflict.id());
        same(List.of("extra-mod-1.0.jar"), conflict.jars());
        same(Map.of("en", "The server's advice.", "es", "El consejo."), conflict.toJson().get("advice"));
        // The first rule that matches wins; a rule about missing jars needs one missing.
        same(null, CrashRules.match(read, "Mod X requires Y", none));
        same(List.of("a.jar", "b.jar"),
            CrashRules.match(read, "Mod X requires Y", new CrashRules.Jars(List.of(), List.of("b.jar", "a.jar"))).jars());
        same(null, CrashRules.match(read, "java.lang.NullPointerException", added));

        // The mods folder against the release's list; without the list nothing is known.
        Files.createDirectories(server.resolve("mods"));
        Files.writeString(server.resolve("mods/kept-1.jar"), "");
        Files.writeString(server.resolve("mods/own.jar"), "");
        Files.writeString(server.resolve("mods/readme.txt"), "");
        same(none, CrashRules.jars(server));
        Path pack = Files.createDirectories(server.resolve("cosmiocraft/release/pack"));
        Files.writeString(pack.resolve("server-mods.tsv"), "kept-1.jar\thash\t1\turl\tKept\ngone-2.jar\thash\t2\turl\tGone\n");
        same(new CrashRules.Jars(List.of("own.jar"), List.of("gone-2.jar")), CrashRules.jars(server));

        // A report's cause through the release's own file, and none without the file.
        CrashRules live = new CrashRules(server);
        same(null, live.cause("crash-1.txt", 1, () -> "Mod X requires Y"));
        Files.writeString(pack.resolve("crash-rules.json"), rules);
        same("missing-pinned-jar", live.cause("crash-2.txt", 1, () -> "Mod X requires Y").get("id"));
        same(List.of("gone-2.jar"), live.cause("crash-2.txt", 1, () -> "another text is not read while the answer is kept").get("jars"));
        same(null, live.cause("crash-3.txt", 1, () -> "nothing known"));
    }

    private static void joinNote(Path data) throws Exception {
        Files.createDirectories(data);
        List<String> sent = new ArrayList<>();
        String[] answer = {""};
        boolean[] down = {false};
        JoinNote.Game game = command -> {
            if (down[0]) throw new IOException("no RCON");
            sent.add(command);
            return answer[0];
        };
        JoinNote note = new JoinNote(data, game);
        same("", note.toJson().get("text"));
        same(false, note.joined("Ana"));
        same(0, sent.size());

        // One line: line breaks and runs of spaces become one space; too long a note is refused.
        note.set("  The Nether resets\non  Sunday. ");
        same("The Nether resets on Sunday.", note.text());
        same(0, note.toJson().get("shown"));
        try {
            note.set("x".repeat(JoinNote.MOST + 1));
            throw new AssertionError("a note that is too long was taken");
        } catch (RequestError expected) {
            same("The Nether resets on Sunday.", note.text());
        }

        // Each player once, whatever the capitals of the name; the text goes out as JSON, quotes and all.
        same(true, note.joined("Ana"));
        same("tellraw Ana [\"\",{\"text\":\"[Server] \",\"color\":\"gold\"},{\"text\":\"The Nether resets on Sunday.\"}]", sent.get(0));
        same(false, note.joined("ana"));
        same(1, sent.size());
        same(1, note.toJson().get("shown"));
        // A player the game no longer finds, or RCON down: not shown, so the next join tries again.
        answer[0] = "No player was found";
        same(false, note.joined("Ben"));
        down[0] = true;
        same(false, note.joined("Ben"));
        down[0] = false;
        answer[0] = "";
        same(true, note.joined("Ben"));
        // A name that could be more than a name is never put in a command.
        same(false, note.joined("@a"));
        same(false, note.joined("Cy run say hi"));
        same(null, JoinNote.command("a b", "text"));
        yes(JoinNote.command(".Bedrock_Player", "say \"hi\"").endsWith("{\"text\":\"say \\\"hi\\\"\"}]"), "quotes are escaped");

        // Kept in its file: a restarted dashboard shows it to nobody twice. The same text again changes nothing.
        JoinNote again = new JoinNote(data, game);
        same("The Nether resets on Sunday.", again.text());
        same(2, again.toJson().get("shown"));
        again.set("The Nether resets on Sunday.");
        same(false, again.joined("Ana"));
        // A changed note is for everyone again; an empty one is no note.
        again.set("The End opens on Friday.");
        same(0, again.toJson().get("shown"));
        same(true, again.joined("Ana"));
        again.set("");
        same(false, again.joined("Dee"));
        same(null, again.toJson().get("since"));
    }

    private static void chartPoints() {
        long t = 1_800_000_000_000L - 1_800_000_000_000L % HealthPage.WEEK_STEP;
        List<Metrics.Sample> samples = List.of(
            new Metrics.Sample(t, 1, 20, 12.0, 1000, 0.10),
            new Metrics.Sample(t + 60_000, 3, 20, 48.0, -1, -1),
            new Metrics.Sample(t + 120_000, 2, 20, -1, 3000, 0.40),
            new Metrics.Sample(t + HealthPage.WEEK_STEP, 0, 20, 5.0, 2000, 0.05),
            new Metrics.Sample(t + HealthPage.WEEK_STEP + 60_000, 0, 20, 6.0, -1, -1));
        // A day: every sample; a measure that was not read is left out, and a tick time not read stays -1.
        List<Map<String, Object>> day = HealthPage.points(samples, null, 60_000);
        same(5, day.size());
        same(Map.of("players", 1, "mspt", 12.0, "time", t, "memory", 1000L, "cpu", 0.10), day.get(0));
        same(Map.of("players", 3, "mspt", 48.0, "time", t + 60_000), day.get(1));
        same(-1.0, day.get(2).get("mspt"));
        // A week: one point for each ten minutes, at its last sample, with the highest of each measure.
        List<Map<String, Object>> week = HealthPage.points(samples, null, HealthPage.WEEK_STEP);
        same(2, week.size());
        same(Map.of("players", 3, "mspt", 48.0, "time", t + 120_000, "memory", 3000L, "cpu", 0.40), week.get(0));
        same(Map.of("players", 0, "mspt", 6.0, "time", t + HealthPage.WEEK_STEP + 60_000, "memory", 2000L, "cpu", 0.05),
            week.get(1));
        // A dimension's key gives that dimension's tick time; a sample without it has none.
        same(-1.0, HealthPage.points(samples, "minecraft:the_nether", 60_000).get(0).get("mspt"));
        same(List.of(), HealthPage.points(List.of(), null, HealthPage.WEEK_STEP));
    }

    private static void disk(Path data) throws IOException {
        Files.createDirectories(data);
        long day = 86_400_000L;
        long gb = 1L << 30;
        long start = 1_800_000_000_000L;
        DiskHistory history = new DiskHistory(data);
        same(-1L, history.daysLeft(40 * gb));
        // Ten days, a gigabyte less each day; a second note on the same day is not kept.
        for (int i = 0; i < 10; i++) {
            history.note(start + i * day, (50 - i) * gb, 100 * gb);
            history.note(start + i * day + 3_600_000, 1, 100 * gb);
        }
        same(10, Files.readAllLines(data.resolve("disk.tsv")).size());
        same(41L, history.daysLeft(41 * gb));
        // Read again from the file, with a damaged line in it.
        Files.writeString(data.resolve("disk.tsv"), Files.readString(data.resolve("disk.tsv")) + "broken\n");
        same(41L, new DiskHistory(data).daysLeft(41 * gb));

        List<DiskHistory.Note> week = new ArrayList<>();
        for (int i = 0; i < 6; i++) week.add(new DiskHistory.Note(start + i * day, (50 - i) * gb, 100 * gb));
        same(-1L, DiskHistory.daysLeft(week, 45 * gb));
        // Room that grows or stays, and a disk that lasts for years, give no figure.
        List<DiskHistory.Note> growing = new ArrayList<>();
        List<DiskHistory.Note> slow = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            growing.add(new DiskHistory.Note(start + i * day, (50 + i) * gb, 100 * gb));
            slow.add(new DiskHistory.Note(start + i * day, 50 * gb - i * 1_000_000L, 100 * gb));
        }
        same(-1L, DiskHistory.daysLeft(growing, 59 * gb));
        same(-1L, DiskHistory.daysLeft(slow, 50 * gb));
        // A disk made larger: the notes of the smaller one say nothing about it.
        List<DiskHistory.Note> larger = new ArrayList<>(week);
        for (int i = 6; i < 16; i++) larger.add(new DiskHistory.Note(start + i * day, (150 - 2L * i) * gb, 200 * gb));
        same(60L, DiskHistory.daysLeft(larger, 120 * gb));
    }

    private static void metrics(Path data) throws IOException {
        Files.createDirectories(data);
        long now = System.currentTimeMillis();
        // A file from before format 2: six fields, no first line.
        Files.writeString(data.resolve("metrics.tsv"), (now - 7_200_000) + "\t2\t20.0\t12.5\t1000\t3.5\n"
            + "broken line\n", StandardCharsets.UTF_8);
        Metrics m = new Metrics(data);
        same(1, m.since(0).size());
        same(0, m.since(0).get(0).dims().length);
        same(Metrics.HEADER, Files.readAllLines(data.resolve("metrics.tsv")).get(0));

        List<Metrics.Tick> ticks = Metrics.parseTps("""
            minecraft:overworld: 20.000 TPS (8.000 ms/tick)
            The Aether: 20.000 TPS (30.500 ms/tick)
            Odd = name: 20.000 TPS (1.000 ms/tick)
            Overall: 19.000 TPS (40.000 ms/tick)
            """);
        Map<String, String> ids = Map.of("The Aether", "aether:the_aether");
        Metrics.Sample s = Metrics.sample(now - 60_000, 3, ticks, w -> ids.getOrDefault(w, w), 2000, 12.5);
        same(40.0, s.mspt());
        same(List.of("minecraft:overworld", "aether:the_aether", "Odd = name"), List.of(s.dims()));
        same(30.5, s.dim("aether:the_aether"));
        same(-1.0, s.dim("minecraft:the_end"));
        m.add(s);
        m.add(Metrics.sample(now - 30_000, 3, Metrics.parseTps("""
            minecraft:overworld: 20.000 TPS (9.500 ms/tick)
            The Aether: 20.000 TPS (2.000 ms/tick)
            Overall: 20.000 TPS (11.500 ms/tick)
            """), w -> ids.getOrDefault(w, w), 2000, 10));

        // Read again from the file: the same samples, and a name with a space and = survives.
        Metrics again = new Metrics(data);
        same(3, again.since(0).size());
        Metrics.Sample back = again.since(0).get(1);
        same(List.of(s.dims()), List.of(back.dims()));
        same(1.0, back.dim("Odd = name"));
        Map<String, Double> worst = again.worst(now - 3_600_000);
        same(9.5, worst.get("minecraft:overworld"));
        same(30.5, worst.get("aether:the_aether"));
        yes(again.recordedFrom(true) <= now - 60_000, "dimension samples reach back to the first one with them");
        yes(again.recordedFrom(false) <= now - 7_200_000, "all samples reach back to the old one");

        // Lag around the first sample: the Aether took most of the tick then; nothing is that close later.
        same("aether:the_aether", again.costliestAround(now - 70_000));
        // After the last sample: from that one, where the overworld took most of the tick.
        same("minecraft:overworld", again.costliestAround(now - 25_000));
        same(null, again.costliestAround(now + 3_600_000));
    }

    private static void dimensions(Path server) throws IOException {
        Path mods = server.resolve("mods");
        Files.createDirectories(mods);
        try (ZipOutputStream zip = new ZipOutputStream(Files.newOutputStream(mods.resolve("example.jar")))) {
            zip.putNextEntry(new ZipEntry("assets/example/lang/en_us.json"));
            zip.write("""
                {"dimension.example.deep_caves": "Deep Caves", "block.example.stone": "Stone",
                 "dimension.example.sky/high": "High Sky"}
                """.getBytes(StandardCharsets.UTF_8));
            zip.closeEntry();
        }
        Dimensions d = new Dimensions(server);
        same("example:deep_caves", d.id("Deep Caves"));
        same("example:sky/high", d.id("High Sky"));
        same("minecraft:overworld", d.id("minecraft:overworld"));
        same(null, d.id("Stone"));
        same("Unknown Place", d.key("Unknown Place"));
    }

    private static void tracking() {
        List<Tracking.Entry> e = Tracking.parse("""
            Entity tracking results:
            minecraft:zombie - minecraft:overworld [120, 64, -35]: 1.250ms
            create:contraption - aether:the_aether [-8, 200, 16]: 512μs
            minecraft:item - minecraft:overworld [0, -60, 0]: 3,5ms
            """);
        same(3, e.size());
        same("minecraft:zombie", e.get(0).type());
        same("minecraft:overworld", e.get(0).dimension());
        same(-35L, e.get(0).z());
        // NeoForge's "ms" is microseconds, its "μs" nanoseconds.
        same(1.25, e.get(0).micros());
        same(0.512, e.get(1).micros());
        same(3.5, e.get(2).micros());
        same(0, Tracking.parse("No data").size());
    }

    private static void historyStart(Path data) throws Exception {
        Files.createDirectories(data);
        HistoryStart h = new HistoryStart(data);
        same(0L, h.get());
        long now = System.currentTimeMillis();
        refused("history.invalid", () -> h.set(now + 3_600_000));
        h.set(now - 1000);
        same(now - 1000, new HistoryStart(data).get());

        LogBook log = new LogBook(data, java.time.ZoneId.of("UTC"));
        List<LogBook.Event> past = new ArrayList<>();
        for (int i = 1; i <= 5; i++) past.add(new LogBook.Event(0, i * 1000L, LogBook.DASHBOARD, null, "e" + i, Map.of()));
        log.addPast(past);
        same(5, log.newest(10).size());
        log.historyStart(3000);
        same(3, log.newest(10).size());
        same(3, log.eventsSince(0).size());
        same(1, log.eventsBefore(4000, 0, 10).size());
        log.historyStart(0);
        same(5, log.newest(10).size());

        Metrics m = new Metrics(data);
        m.add(new Metrics.Sample(now - 120_000, 1, 20, 5, -1, -1));
        m.add(new Metrics.Sample(now - 60_000, 1, 20, 6, -1, -1));
        m.historyStart(now - 90_000);
        same(1, m.since(0).size());
        m.historyStart(0);
        same(2, m.since(0).size());
        yes(Files.isRegularFile(data.resolve("metrics.tsv")), "nothing deleted");

        h.set(0);
        same(0L, new HistoryStart(data).get());
    }

    // ---- the server list ----------------------------------------------------------------------------------------

    private static void motdWriter(Path folder) throws IOException {
        Files.createDirectories(folder);
        Path file = folder.resolve("server.properties");
        String original = "#Minecraft server properties\r\n"
            + "#Sat Dec 05 10:00:00 UTC 2026\r\n"
            + "enable-rcon=false\r\n"
            + "motd=old one\r\n"
            + "level-seed=\r\n"
            + "! a comment of another kind\r\n"
            + "long-value=first \\\r\n"
            + "    second\r\n"
            + "motd=\\u00A76CosmioCraft 1.2.3\r\n"
            + "max-players=20\r\n";
        Files.write(file, original.getBytes(StandardCharsets.ISO_8859_1));
        String motd = "§6CosmioCraft 1.2.3 §rété\n§7  Two\\ = : # ! 世";
        ServerProperties.write(file, new LinkedHashMap<>(Map.of("motd", motd)));
        String written = Files.readString(file, StandardCharsets.ISO_8859_1);
        String[] lines = written.split("\r\n", -1);
        same("", lines[lines.length - 1]);
        same(List.of("#Minecraft server properties", "#Sat Dec 05 10:00:00 UTC 2026", "enable-rcon=false", "motd=old one",
            "level-seed=", "! a comment of another kind", "long-value=first \\", "    second"), List.of(lines).subList(0, 8));
        // The line the game reads, the last motd, is the one changed; only ASCII in it.
        String line = lines[8];
        yes(line.chars().allMatch(c -> c < 0x80), "only ASCII: " + line);
        same("motd=\\u00A76CosmioCraft 1.2.3 \\u00A7r\\u00E9t\\u00E9\\n\\u00A77  Two\\\\ \\= \\: \\# \\! \\u4E16", line);
        same("max-players=20", lines[9]);
        Properties p = ServerProperties.read(file);
        same(motd, p.getProperty("motd"));
        same("first second", p.getProperty("long-value"));
        // The updater's sed still finds the version in the raw line.
        yes(line.matches(".*CosmioCraft [0-9]+\\.[0-9]+\\.[0-9]+.*"), "the updater's token is untouched");

        // A new key goes at the end; a leading space is kept; LF files stay LF; UTF-8 files stay UTF-8.
        Path lf = folder.resolve("lf.properties");
        Files.write(lf, "# café\nmotd=a\n".getBytes(StandardCharsets.UTF_8));
        ServerProperties.write(lf, new LinkedHashMap<>(Map.of("motd", " lead", "new-key", "x")));
        same("# café\nmotd=\\ lead\nnew-key=x\n", Files.readString(lf, StandardCharsets.UTF_8));
        same(" lead", ServerProperties.read(lf).getProperty("motd"));
        same(null, ServerProperties.keyOf(List.of("# x"), 0, 1));
        same("a b", ServerProperties.keyOf(List.of("a\\ b = c"), 0, 1));
    }

    /** The line pack/server.properties gives a new server; tools/test-tools.py holds the pack's file to it. */
    static final String PACK_MOTD = "motd=\\u00A7a\\u00A7lCosmioCraft\\u00A7r \\u00A7f0.0.0\\n\\u00A77Minecraft 0.0.0, NeoForge 0.0.0";

    private static void motdVersions() {
        MotdVersions.Versions v = new MotdVersions.Versions("CosmioCraft", "1.11.0", "1.21.1", "21.1.300");
        List<String> changed = new ArrayList<>();
        // The pack's own line, as the file holds it: every stand-in number becomes the release's.
        same("motd=\\u00A7a\\u00A7lCosmioCraft\\u00A7r \\u00A7f1.11.0\\n\\u00A77Minecraft 1.21.1, NeoForge 21.1.300",
            MotdVersions.stamp(PACK_MOTD, v, changed));
        same(List.of("CosmioCraft 1.11.0", "Minecraft 1.21.1", "NeoForge 21.1.300"), changed);

        // The sign itself, as a hand-written file holds it in ISO 8859-1 or (two bytes, read as ISO 8859-1) in UTF-8.
        same("motd=\u00A7aCosmioCraft\u00A7r \u00A771.11.0 on NeoForge \u00C2\u00A7f21.1.300",
            MotdVersions.stamp("motd=\u00A7aCosmioCraft\u00A7r \u00A771.2.3 on NeoForge \u00C2\u00A7f1.21.1", v, null));
        // As the dashboard holds a message: the sign and a real line break.
        same("\u00A7a\u00A7lCosmioCraft \u00A7r1.11.0\nMinecraft 1.21.1", MotdVersions.stamp("\u00A7a\u00A7lCosmioCraft \u00A7r1.2.3\nMinecraft 1.20", v, null));

        // Nothing is added, a name alone gets no number, and only a number that differs counts as a change.
        changed.clear();
        same("motd=A Minecraft Server", MotdVersions.stamp("motd=A Minecraft Server", v, changed));
        same("motd=CosmioCraft, with NeoForge. 1.2.3", MotdVersions.stamp("motd=CosmioCraft, with NeoForge. 1.2.3", v, changed));
        same("motd=CosmioCraft1.2.3", MotdVersions.stamp("motd=CosmioCraft1.2.3", v, changed));
        same("motd=CosmioCraft 1.11.0.", MotdVersions.stamp("motd=CosmioCraft 1.11.0.", v, changed));
        same(List.of(), changed);
        // Both places that name the pack, and the rest of the line as it was.
        same("motd=CosmioCraft 1.11.0 (CosmioCraft 1.11.0-rc) 1.2.3", MotdVersions.stamp("motd=CosmioCraft 1.2.3 (CosmioCraft 1.3.0-rc) 1.2.3", v, changed));
        same(List.of("CosmioCraft 1.11.0"), changed);

        // A version that is no plain number, such as a test build's, is written nowhere.
        MotdVersions.Versions dev = new MotdVersions.Versions("CosmioCraft", "dev", "1.21.1", "21.1.300-beta");
        same("motd=CosmioCraft 1.2.3, Minecraft 1.21.1, NeoForge 21.1.267",
            MotdVersions.stamp("motd=CosmioCraft 1.2.3, Minecraft 1.21, NeoForge 21.1.267", dev, null));
    }

    private static void motdDefault(Path server) throws Exception {
        Path pack = server.resolve("cosmiocraft").resolve("release").resolve("pack");
        Files.createDirectories(pack);
        Files.writeString(server.resolve("server.properties"), "motd=Ours\n");
        ServerList list = new ServerList(new Config(server), new ServerProperties(server));
        Map<String, Object> release = Json.object(Json.parse(
            "{\"name\":\"CosmioCraft\",\"version\":\"1.11.0\",\"minecraft\":\"1.21.1\",\"neoforge\":{\"version\":\"21.1.300\"}}"));

        // A release without the pack's file, or whose file has no message, has no default.
        same(null, list.defaultMotd(release));
        Files.writeString(pack.resolve("server.properties"), "view-distance=10\n");
        same(null, list.defaultMotd(release));

        // The pack's line with this release's versions, as the page's two fields take it.
        Files.writeString(pack.resolve("server.properties"), "# comment\n" + PACK_MOTD + "\nview-distance=10\n");
        String standard = list.defaultMotd(release);
        same("\u00A7a\u00A7lCosmioCraft\u00A7r \u00A7f1.11.0\n\u00A77Minecraft 1.21.1, NeoForge 21.1.300", standard);
        // Saved, it is the server's message, and the next update finds every version in it.
        list.setMotd(standard);
        same(standard, list.motd());
        String line = Files.readAllLines(server.resolve("server.properties")).stream().filter(l -> l.startsWith("motd=")).findFirst().orElseThrow();
        MotdVersions.Versions next = new MotdVersions.Versions("CosmioCraft", "1.12.0", "1.21.1", "21.1.301");
        List<String> changed = new ArrayList<>();
        yes(MotdVersions.stamp(line, next, changed).contains("CosmioCraft\\u00A7r \\u00A7f1.12.0"), "the saved line is stamped: " + line);
        same(List.of("CosmioCraft 1.12.0", "NeoForge 21.1.301"), changed);

        // An older release's plain line is a default too; a line that could not be saved is none.
        Files.writeString(pack.resolve("server.properties"), "motd=A CosmioCraft server\n");
        same("A CosmioCraft server", list.defaultMotd(release));
        Files.writeString(pack.resolve("server.properties"), "motd=one\\ntwo\\nthree\n");
        same(null, list.defaultMotd(release));
    }

    private static void settings(Path server) throws Exception {
        Path pack = server.resolve("cosmiocraft").resolve("release").resolve("pack");
        Files.createDirectories(pack);
        Files.writeString(pack.resolve("server.properties"), "simulation-distance=8\n");
        Path file = server.resolve("server.properties");
        Files.writeString(file, "#Minecraft server properties\npvp=TRUE\ndifficulty=3\nsimulation-distance=8\nview-distance=2\n"
            + "rcon.password=secret\n");
        ServerProperties properties = new ServerProperties(server);
        GameSettings settings = new GameSettings(server, properties);

        // As the game reads them: case, numbers for names; the pack's defaults before Minecraft's.
        Map<String, Map<String, Object>> by = new LinkedHashMap<>();
        for (Map<String, Object> s : settings.list(false, 1L)) by.put((String) s.get("key"), s);
        same(GameSettings.ALL.size(), by.size());
        same("true", by.get("pvp").get("value"));
        same("hard", by.get("difficulty").get("value"));
        same(true, by.get("difficulty").get("changed"));
        same("8", by.get("simulation-distance").get("default"));
        same(false, by.get("simulation-distance").get("changed"));
        // Below the page's limit, written by hand: shown as it is.
        same("2", by.get("view-distance").get("value"));
        same("20", by.get("max-players").get("value"));

        // The game takes the change at once with the mod's command.
        List<String> commands = new java.util.ArrayList<>();
        Rcon.Console game = c -> {
            commands.add(c);
            return "server.properties read again; changed: pvp";
        };
        same(new GameSettings.Change("pvp", "true", "false", true), settings.set("pvp", "false", true, game));
        same(List.of("cosmiocraft settings reload"), commands);
        same("#Minecraft server properties\npvp=false\ndifficulty=3\nsimulation-distance=8\nview-distance=2\n"
            + "rcon.password=secret\n", Files.readString(file));
        same(null, settings.set("pvp", "false", true, game));
        same(1, commands.size());

        // Without it, or with no answer, the change waits for a start after it.
        same(false, settings.set("max-players", "8", true, c -> "Unknown or incomplete command, see below for error").applied());
        same(true, waiting(settings, "max-players", System.currentTimeMillis() - 60_000));
        same(null, waiting(settings, "max-players", System.currentTimeMillis() + 1000));
        // A game that is gone has nothing left to take over.
        same(false, settings.set("max-players", "9", true, c -> "Unknown or incomplete command").applied());
        yes(settings.list(true, null).stream().noneMatch(s -> s.containsKey("waiting")), "a stopped game clears the mark");
        same(false, settings.set("pvp", "true", true, c -> {
            throw new IOException("no answer");
        }).applied());
        same(false, settings.set("pvp", "false", false, game).applied());
        same(1, commands.size());

        // Only the listed settings, and only values the game takes.
        refused("setting.unknown", () -> settings.set("online-mode", "false", false, game));
        refused("setting.unknown", () -> settings.set(null, "false", false, game));
        refused("setting.value", () -> settings.set("pvp", "yes", false, game));
        refused("setting.value", () -> settings.set("difficulty", "hard\nonline-mode=false", false, game));
        refused("setting.range", () -> settings.set("view-distance", "64", false, game));
        refused("setting.range", () -> settings.set("max-players", "0", false, game));
    }

    private static Object waiting(GameSettings settings, String key, long started) {
        for (Map<String, Object> s : settings.list(false, started)) if (key.equals(s.get("key"))) return s.get("waiting");
        return null;
    }

    private static void motdCheck() throws Exception {
        same("one", ServerList.checkMotd("one\n"));
        same("one\ntwo", ServerList.checkMotd("one\r\ntwo"));
        refused("motd.lines", () -> ServerList.checkMotd("a\nb\nc"));
        refused("motd.invalid", () -> ServerList.checkMotd("a\tb"));
        refused("motd.invalid", () -> ServerList.checkMotd(null));
        refused("motd.long", () -> ServerList.checkMotd("x".repeat(ServerList.LINE_MAX + 1)));
    }

    /** A PNG of this size, made by hand: the signature, a header, one compressed image chunk and the end. */
    static byte[] png(int width, int height) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'});
        ByteArrayOutputStream ihdr = new ByteArrayOutputStream();
        DataOutputStream h = new DataOutputStream(ihdr);
        h.writeInt(width);
        h.writeInt(height);
        h.write(new byte[] {8, 6, 0, 0, 0});
        chunk(out, "IHDR", ihdr.toByteArray());
        byte[] raw = new byte[height * (1 + width * 4)];
        for (int y = 0; y < height; y++) Arrays.fill(raw, y * (1 + width * 4) + 1, (y + 1) * (1 + width * 4), (byte) 0x7f);
        Deflater deflater = new Deflater();
        deflater.setInput(raw);
        deflater.finish();
        byte[] buffer = new byte[raw.length + 64];
        int n = deflater.deflate(buffer);
        deflater.end();
        chunk(out, "IDAT", Arrays.copyOf(buffer, n));
        chunk(out, "IEND", new byte[0]);
        return out.toByteArray();
    }

    private static void chunk(OutputStream out, String type, byte[] data) throws IOException {
        DataOutputStream d = new DataOutputStream(out);
        d.writeInt(data.length);
        byte[] t = type.getBytes(StandardCharsets.US_ASCII);
        d.write(t);
        d.write(data);
        CRC32 crc = new CRC32();
        crc.update(t);
        crc.update(data);
        d.writeInt((int) crc.getValue());
    }

    private static void icon(Path server) throws Exception {
        Files.createDirectories(server.resolve("cosmiocraft"));
        Files.writeString(server.resolve("server.properties"), "motd=A\n");
        byte[] good = png(64, 64);
        ServerList.checkIcon(good);
        refused("icon.size", () -> ServerList.checkIcon(png(32, 32)));
        refused("icon.size", () -> ServerList.checkIcon(png(64, 65)));
        refused("icon.notPng", () -> ServerList.checkIcon("GIF89a and then some more bytes to be long".getBytes(StandardCharsets.US_ASCII)));
        byte[] badCrc = good.clone();
        badCrc[good.length - 20] ^= 1;
        refused("icon.notPng", () -> ServerList.checkIcon(badCrc));
        refused("icon.notPng", () -> ServerList.checkIcon(Arrays.copyOf(good, good.length - 12)));
        byte[] trailing = Arrays.copyOf(good, good.length + 4);
        refused("icon.notPng", () -> ServerList.checkIcon(trailing));
        refused("icon.notPng", () -> ServerList.checkIcon(null));
        refused("icon.large", () -> ServerList.checkIcon(Arrays.copyOf(good, ServerList.ICON_MAX_BYTES + 1)));

        Config config = new Config(server);
        ServerList list = new ServerList(config, new ServerProperties(server));
        Files.write(list.icon(), png(64, 64));
        list.setIcon(good);
        same(Arrays.toString(good), Arrays.toString(Files.readAllBytes(list.icon())));
        try (var backups = Files.list(config.updateBackups)) {
            yes(backups.anyMatch(f -> f.getFileName().toString().startsWith("server-icon.png-")), "the old icon was kept");
        }
        refused("icon.size", () -> list.setIcon(png(16, 16)));
        same(Arrays.toString(good), Arrays.toString(Files.readAllBytes(list.icon())));
        list.setMotd("§aHello\nthere");
        same("§aHello\nthere", ServerProperties.read(server.resolve("server.properties")).getProperty("motd"));
        same("§aHello\nthere", list.motd());
    }

    // ---- certificates -------------------------------------------------------------------------------------------

    private static void chain() throws Exception {
        long now = System.currentTimeMillis();
        List<String> hosts = List.of("localhost", "dashboard.test");
        Certificates.Issued ca = Certificates.authority("Test authority", hosts, now);
        X509Certificate root = ca.certificate();
        same(0, root.getBasicConstraints());
        same(hosts, Certificates.permittedHosts(root));
        root.verify(root.getPublicKey());

        List<InetAddress> addresses = List.of(InetAddress.getByAddress(new byte[] {127, 0, 0, 1}),
            InetAddress.getByAddress(new byte[] {0x20, 0x01, 0x0d, (byte) 0xb8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7}));
        Certificates.Issued server = Certificates.server(ca, "Test dashboard", hosts, addresses, now);
        X509Certificate leaf = server.certificate();
        leaf.verify(root.getPublicKey());
        same(-1, leaf.getBasicConstraints());
        same(List.of("1.3.6.1.5.5.7.3.1"), leaf.getExtendedKeyUsage());
        long days = (leaf.getNotAfter().getTime() - leaf.getNotBefore().getTime()) / Certificates.DAY;
        yes(days <= 825, "at most 825 days: " + days);
        same(List.of("localhost", "dashboard.test", "127.0.0.1", "2001:db8:0:0:0:0:0:7"), Tls.names(leaf));
        yes(leaf.getCriticalExtensionOIDs().containsAll(List.of("2.5.29.15", "2.5.29.19")),
            "key usage and basic constraints are critical");

        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        char[] pass = "test".toCharArray();
        ks.setKeyEntry("dashboard", server.keys().getPrivate(), pass, new X509Certificate[] {leaf, root});
        SSLContext serverContext = Tls.contextFor(ks, pass);

        same("ok", handshake(serverContext, root, "localhost", false));
        same("ok", handshake(serverContext, root, "127.0.0.1", false));
        same("ok", handshake(serverContext, root, "dashboard.test", true));
        yes(!handshake(serverContext, root, "elsewhere.test", false).equals("ok"), "a name the certificate doesn't have");
        Certificates.Issued other = Certificates.authority("Another authority", hosts, now);
        yes(!handshake(serverContext, other.certificate(), "localhost", false).equals("ok"), "an authority not trusted");

        // The name constraint, checked by Java's own PKIX. Java ignores a trust anchor's constraints, so here the same
        // kind of authority sits under a test root: a certificate for a name outside its names fails, its own pass.
        Certificates.Issued testRoot = Certificates.authority("Test root", null, now, null);
        Certificates.Issued under = Certificates.authority("Constrained authority", hosts, now, testRoot);
        Certificates.Issued inside = Certificates.server(under, "Inside", hosts, addresses, now);
        Certificates.Issued outside = Certificates.server(under, "Outside", List.of("outside.test"), List.of(), now);
        Certificates.Issued below = Certificates.server(under, "Below", List.of("a.dashboard.test"), List.of(), now);
        yes(pathValid(testRoot.certificate(), under.certificate(), inside.certificate()), "its own names pass");
        yes(pathValid(testRoot.certificate(), under.certificate(), below.certificate()), "a name under one of them passes");
        yes(!pathValid(testRoot.certificate(), under.certificate(), outside.certificate()), "another name fails");
    }

    /** A TLS handshake on this machine; the client trusts only the given authority and checks the host name. */
    private static String handshake(SSLContext serverContext, X509Certificate trusted, String host, boolean sni) throws Exception {
        KeyStore trust = KeyStore.getInstance("PKCS12");
        trust.load(null, null);
        trust.setCertificateEntry("authority", trusted);
        TrustManagerFactory tmf = TrustManagerFactory.getInstance("PKIX");
        tmf.init(trust);
        SSLContext client = SSLContext.getInstance("TLS");
        client.init(null, tmf.getTrustManagers(), null);
        InetAddress loopback = InetAddress.getByAddress(new byte[] {127, 0, 0, 1});
        try (SSLServerSocket listener = (SSLServerSocket) serverContext.getServerSocketFactory().createServerSocket(0, 1, loopback)) {
            Thread accept = Thread.ofVirtual().start(() -> {
                try (SSLSocket s = (SSLSocket) listener.accept()) {
                    s.setSoTimeout(5000);
                    s.startHandshake();
                    s.getOutputStream().write(42);
                    s.getOutputStream().flush();
                } catch (IOException ignored) {
                    // the client refused it
                }
            });
            try (Socket plain = new Socket()) {
                plain.connect(new InetSocketAddress(loopback, listener.getLocalPort()), 5000);
                plain.setSoTimeout(5000);
                try (SSLSocket s = (SSLSocket) client.getSocketFactory().createSocket(plain, host, listener.getLocalPort(), false)) {
                    SSLParameters p = s.getSSLParameters();
                    p.setEndpointIdentificationAlgorithm("HTTPS");
                    if (sni) p.setServerNames(List.of(new SNIHostName(host)));
                    s.setSSLParameters(p);
                    s.startHandshake();
                    InputStream in = s.getInputStream();
                    return in.read() == 42 ? "ok" : "no data";
                } catch (SSLException e) {
                    return "refused: " + e.getMessage();
                }
            } finally {
                accept.join(5000);
            }
        }
    }

    /** Whether Java's PKIX builds and validates a path from the leaf through the authority to the root. */
    private static boolean pathValid(X509Certificate root, X509Certificate authority, X509Certificate leaf) throws Exception {
        X509CertSelector target = new X509CertSelector();
        target.setCertificate(leaf);
        PKIXBuilderParameters params = new PKIXBuilderParameters(Set.of(new TrustAnchor(root, null)), target);
        params.setRevocationEnabled(false);
        params.addCertStore(java.security.cert.CertStore.getInstance("Collection",
            new java.security.cert.CollectionCertStoreParameters(List.of(authority, leaf))));
        try {
            CertPathBuilder.getInstance("PKIX").build(params);
            return true;
        } catch (java.security.cert.CertPathBuilderException e) {
            return false;
        }
    }

    private static void tls(Path data) throws Exception {
        Files.createDirectories(data);
        Tls tls = new Tls(data);
        List<String> issued = new ArrayList<>();
        tls.onIssue(issued::add);
        SSLContext context = tls.context();
        same(List.of("new"), issued);
        yes(Files.isRegularFile(data.resolve("authority.p12")), "the authority is kept");
        yes(Files.isRegularFile(data.resolve("certificate.p12")), "the certificate is kept");
        Map<String, Object> status = tls.status();
        same(false, status.get("own"));
        @SuppressWarnings("unchecked")
        Map<String, Object> authority = (Map<String, Object>) status.get("authority");
        String fingerprint = (String) authority.get("fingerprint");
        yes(Tls.names(certificate(context)).contains("127.0.0.1"), "the loopback address is named");
        yes(tls.authorityPem().startsWith("-----BEGIN CERTIFICATE-----\n"), "the authority as PEM");
        X509Certificate root = (X509Certificate) java.security.cert.CertificateFactory.getInstance("X.509")
            .generateCertificate(new java.io.ByteArrayInputStream(tls.authorityPem().getBytes(StandardCharsets.US_ASCII)));
        same("ok", handshake(context, root, "localhost", true));

        // Another run of the dashboard: the same authority and certificate, nothing issued.
        Tls again = new Tls(data);
        List<String> issuedAgain = new ArrayList<>();
        again.onIssue(issuedAgain::add);
        again.context();
        again.check();
        same(List.of(), issuedAgain);
        @SuppressWarnings("unchecked")
        Map<String, Object> a2 = (Map<String, Object>) again.status().get("authority");
        same(fingerprint, a2.get("fingerprint"));
        same(status.get("validUntil"), again.status().get("validUntil"));
        X509Certificate leaf = certificate(context);
        same(null, again.reason(leaf, System.currentTimeMillis()));
        same("ending", again.reason(leaf, leaf.getNotAfter().getTime() - 10 * Certificates.DAY));

        // The owner's own certificate in tls.p12 replaces it, and the page says so.
        Certificates.Issued own = Certificates.server(Certificates.authority("Owner CA", List.of("localhost"), 0L + System.currentTimeMillis()),
            "Owner", List.of("localhost"), List.of(), System.currentTimeMillis());
        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, null);
        ks.setKeyEntry("own", own.keys().getPrivate(), "pw".toCharArray(), new X509Certificate[] {own.certificate()});
        try (OutputStream out = Files.newOutputStream(data.resolve("tls.p12"))) {
            ks.store(out, "pw".toCharArray());
        }
        Files.writeString(data.resolve("tls.pass"), "pw\n");
        Tls owned = new Tls(data);
        owned.context();
        same(true, owned.status().get("own"));
        same(null, owned.authorityPem());
        yes(Files.isRegularFile(data.resolve("tls.p12")), "the owner's own file stays");
    }

    /** The certificate a context serves, as a client sees it in a handshake. */
    private static X509Certificate certificate(SSLContext context) throws Exception {
        Map<String, X509Certificate> found = new HashMap<>();
        InetAddress loopback = InetAddress.getByAddress(new byte[] {127, 0, 0, 1});
        try (SSLServerSocket listener = (SSLServerSocket) context.getServerSocketFactory().createServerSocket(0, 1, loopback)) {
            Thread accept = Thread.ofVirtual().start(() -> {
                try (SSLSocket s = (SSLSocket) listener.accept()) {
                    s.setSoTimeout(5000);
                    s.startHandshake();
                } catch (IOException ignored) {
                    // done
                }
            });
            SSLContext trustAll = SSLContext.getInstance("TLS");
            trustAll.init(null, new javax.net.ssl.TrustManager[] {new javax.net.ssl.X509TrustManager() {
                @Override
                public void checkClientTrusted(X509Certificate[] chain, String authType) {
                    // not asked
                }

                @Override
                public void checkServerTrusted(X509Certificate[] chain, String authType) {
                    found.put("leaf", chain[0]);
                }

                @Override
                public X509Certificate[] getAcceptedIssuers() {
                    return new X509Certificate[0];
                }
            }}, null);
            try (SSLSocket s = (SSLSocket) trustAll.getSocketFactory().createSocket(loopback, listener.getLocalPort())) {
                s.setSoTimeout(5000);
                s.startHandshake();
            }
            accept.join(5000);
        }
        return found.get("leaf");
    }

    // ---- sessions -----------------------------------------------------------------------------------------------

    private static void sessions(Path data) throws Exception {
        Files.createDirectories(data);
        Auth auth = new Auth(data);
        String mine = auth.open("192.0.2.10");
        String phone = auth.open("2001:db8::20");
        String old = auth.open("198.51.100.30");
        yes(auth.valid(mine, "192.0.2.11"), "a session in use");
        List<Map<String, Object>> list = auth.list(mine);
        same(3, list.size());
        same(1L, list.stream().filter(s -> Boolean.TRUE.equals(s.get("current"))).count());
        Map<String, Object> current = list.stream().filter(s -> Boolean.TRUE.equals(s.get("current"))).findFirst().orElseThrow();
        same("192.0.2.11", current.get("address"));
        for (Map<String, Object> s : list) {
            String text = s.toString();
            yes(!text.contains(mine) && !text.contains(phone) && !text.contains(old), "no token on the page");
        }
        String phoneId = idOf(auth.list(phone));
        refused("session.current", () -> auth.end(phoneId, phone));
        auth.end(phoneId, mine);
        yes(!auth.valid(phone), "an ended session");
        yes(auth.valid(mine), "the one that ended it");
        refused("session.missing", () -> auth.end(phoneId, mine));

        // The sessions file keeps when and where; a new run of the dashboard reads it.
        Auth reread = new Auth(data);
        same(2, reread.list(mine).size());
        yes(reread.valid(old), "a session survives a restart");
        same(1, reread.endOthers(mine));
        yes(!reread.valid(old), "others ended");
        yes(reread.valid(mine), "this one stays");
        same(0, reread.endOthers(mine));

        // A line from earlier dashboards: a session without its start or address.
        String token = "earlier-dashboard-token";
        Files.writeString(data.resolve("sessions"), Auth.digest(token) + " " + (System.currentTimeMillis() + 60_000) + "\n");
        Auth earlier = new Auth(data);
        yes(earlier.valid(token), "an earlier session line still works");
        same(1, earlier.list(token).size());
    }

    private static String idOf(List<Map<String, Object>> list) {
        for (Map<String, Object> s : list) if (Boolean.TRUE.equals(s.get("current"))) return (String) s.get("id");
        throw new AssertionError("no current session");
    }
}
