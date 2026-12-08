package cosmiocraft.dashboard;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.UnknownHostException;
import java.net.spi.InetAddressResolver;
import java.net.spi.InetAddressResolver.LookupPolicy;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/**
 * The dashboard's tests, with no test library: tools/build-dashboard.py runs them before it packs the jar. Each one
 * works in a folder of its own under the system's temporary folder, and never touches a real server.
 */
public final class Tests {
    private Tests() {}

    private static int passed;
    private static int failed;

    interface Body {
        void run() throws Exception;
    }

    public static void main(String[] args) throws IOException {
        Path root = Files.createTempDirectory("dashboard-tests");
        try {
            test("JSON reads and writes, and keeps markup out of pages", Tests::json);
            test("SNBT from FTB Quests and FTB Teams", Tests::snbt);
            test("Where a player left the game, from their .dat file", () -> savedPlace(root.resolve("place")));
            test("Commands lose control characters and the slash", Tests::cleanCommand);
            test("RCON: log in, an answer in two packets, and a refused password", Tests::rcon);
            test("The log becomes a logbook", () -> logbook(root.resolve("log")));
            test("Why a join was refused", Tests::why);
            test("Accounts from UUIDs, and offline UUIDs", Tests::accounts);
            test("neoforge tps answers", Tests::ticks);
            test("A world backup is a tar.gz with a checksum, and old ones go", () -> backups(root.resolve("backup")));
            test("Passwords and sessions", () -> auth(root.resolve("auth")));
            test("server.properties lines are changed in place", Tests::properties);
            test("Names are looked up, addresses never are", Tests::noReverseLookups);
        } finally {
            remove(root);
        }
        System.out.println(passed + " passed, " + failed + " failed");
        System.exit(failed == 0 ? 0 : 1);
    }

    private static void test(String name, Body body) {
        try {
            body.run();
            passed++;
            System.out.println("ok    " + name);
        } catch (Throwable t) {
            failed++;
            System.out.println("FAIL  " + name + ": " + t);
            t.printStackTrace(System.out);
        }
    }

    private static void same(Object want, Object got) {
        if (!Objects.equals(want, got)) throw new AssertionError("wanted <" + want + ">, got <" + got + ">");
    }

    private static void yes(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }

    private static void remove(Path folder) throws IOException {
        if (!Files.exists(folder)) return;
        try (Stream<Path> all = Files.walk(folder)) {
            for (Path p : all.sorted(Comparator.reverseOrder()).toList()) Files.delete(p);
        }
    }

    // ---- the parsers ---------------------------------------------------------------------------------------------

    private static void json() {
        Map<String, Object> m = Json.object(Json.parse("{\"a\": [1, 2.5, \"x<y\"], \"b\": null, \"c\": true, \"d\": \"\\u00e9\"}"));
        same(3, Json.array(m.get("a")).size());
        same(2.5, Json.array(m.get("a")).get(1));
        same(null, m.get("b"));
        same(true, m.get("c"));
        same("\u00e9", m.get("d"));
        String out = Json.write(m);
        yes(!out.contains("<"), "a < in JSON could end a script block: " + out);
        same(m, Json.parse(out));
        try {
            Json.parse("{\"a\": }");
            throw new AssertionError("broken JSON was read");
        } catch (Json.JsonException expected) {
            // refused
        }
    }

    private static void snbt() {
        Map<String, Object> m = Json.object(Snbt.parse("""
            {
            \tcompleted: {
            \t\t"0A1B2C3D4E5F6071": 1733500000000L
            \t\t"1111111111111111": 1733500000001L
            \t}
            \tname: "Night Shift"
            \tranks: { "a3c1": "owner", "b4d2": "member" }
            \tnumbers: [I; 1, 2, 3]
            \tsmall: 1b
            }
            """));
        same(2, Json.object(m.get("completed")).size());
        same(1733500000000L, Json.object(m.get("completed")).get("0A1B2C3D4E5F6071"));
        same("Night Shift", m.get("name"));
        same(3, Json.array(m.get("numbers")).size());
        same("owner", Json.object(m.get("ranks")).get("a3c1"));
    }

    private static void savedPlace(Path server) throws IOException {
        Path world = server.resolve("world");
        Files.createDirectories(world.resolve("playerdata"));
        String uuid = UUID.randomUUID().toString();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(new GZIPOutputStream(bytes))) {
            out.writeByte(10);
            out.writeUTF("");
            out.writeByte(9);
            out.writeUTF("Pos");
            out.writeByte(6);
            out.writeInt(3);
            out.writeDouble(10.7);
            out.writeDouble(64.0);
            out.writeDouble(-3.2);
            out.writeByte(8);
            out.writeUTF("Dimension");
            out.writeUTF("minecraft:the_nether");
            out.writeByte(3);
            out.writeUTF("DataVersion");
            out.writeInt(3955);
            out.writeByte(0);
        }
        Files.write(world.resolve("playerdata").resolve(uuid + ".dat"), bytes.toByteArray());
        Players players = new Players(server, world, null);
        same(new Players.Place("minecraft:the_nether", 11, 64, -3), players.savedPlace(uuid));
        same("Nether", Players.placeName("minecraft:the_nether"));
        same(null, players.savedPlace(UUID.randomUUID().toString()));
    }

    private static void cleanCommand() {
        same("say hi there", Rcon.cleanCommand("/say hi\nthere"));
        same("list", Rcon.cleanCommand("  //list  "));
        same("", Rcon.cleanCommand("\u0007"));
        same("Steve joined", Rcon.strip("\u00a7eSteve joined"));
    }

    // ---- RCON, against a stand-in console -------------------------------------------------------------------

    private static void rcon() throws Exception {
        try (ServerSocket listener = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            Thread console = Thread.ofVirtual().start(() -> standInConsole(listener, "right"));
            int port = listener.getLocalPort();
            Rcon good = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right"));
            same("There are 0 of a max of 20 players online: ", good.run("list"));
            same("Set the time to 1000", good.run("time set day"));
            good.close();
            Rcon bad = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "wrong"));
            try {
                bad.run("list");
                throw new AssertionError("a wrong password was let in");
            } catch (Rcon.RconException e) {
                same("rcon.password", e.code());
            }
            Rcon off = new Rcon(() -> null);
            try {
                off.run("list");
                throw new AssertionError("ran a command with RCON off");
            } catch (Rcon.RconException e) {
                same("rcon.off", e.code());
            }
            console.interrupt();
        }
    }

    /**
     * Answers like the game: a login, commands (the list answer in two packets), and 200 as "Unknown request". Like
     * the game's RconClient, it takes one read of at most 1460 bytes as one packet and hangs up when the read holds
     * more than that. The pause before each read lets packets sent back to back arrive together, as they often do on
     * a real server.
     */
    private static void standInConsole(ServerSocket listener, String password) {
        byte[] buf = new byte[1460];
        while (!listener.isClosed()) {
            try (Socket s = listener.accept()) {
                InputStream in = s.getInputStream();
                OutputStream out = s.getOutputStream();
                while (true) {
                    Thread.sleep(20);
                    int read = in.read(buf, 0, buf.length);
                    if (read < 10) break;
                    ByteBuffer b = ByteBuffer.wrap(buf, 0, read).order(ByteOrder.LITTLE_ENDIAN);
                    int length = b.getInt();
                    if (length != read - 4) break;   // more than one packet in the read: the game hangs up
                    int id = b.getInt();
                    int type = b.getInt();
                    String body = new String(buf, 12, length - 10, StandardCharsets.UTF_8);
                    if (type == 3) {
                        packet(out, body.equals(password) ? id : -1, 2, "");
                    } else if (type == 2 && body.equals("list")) {
                        packet(out, id, 0, "There are 0 of a max ");
                        packet(out, id, 0, "of 20 players online: ");
                    } else if (type == 2) {
                        packet(out, id, 0, "\u00a7fSet the time to 1000");
                    } else {
                        packet(out, id, 0, "Unknown request c8");
                    }
                }
            } catch (IOException e) {
                // the client hung up: wait for the next
            } catch (InterruptedException e) {
                return;
            }
        }
    }

    private static void packet(OutputStream out, int id, int type, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ByteBuffer b = ByteBuffer.allocate(14 + bytes.length).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(10 + bytes.length).putInt(id).putInt(type).put(bytes).put((byte) 0).put((byte) 0);
        out.write(b.array());
        out.flush();
    }

    // ---- the logbook ---------------------------------------------------------------------------------------------

    private static void logbook(Path server) throws IOException {
        Files.createDirectories(server.resolve("logs"));
        String day = "06Dec2026 ";
        String main = "[Server thread/INFO] [net.minecraft.server.MinecraftServer/]: ";
        String list = "[Server thread/INFO] [net.minecraft.server.players.PlayerList/]: ";
        String login = "[Server thread/INFO] [net.minecraft.server.network.ServerLoginPacketListenerImpl/]: ";
        List<String> lines = List.of(
            "[" + day + "09:00:10.000] [Server thread/INFO] [net.minecraft.server.dedicated.DedicatedServer/]: Done (48.123s)! For help, type \"help\"",
            "[" + day + "09:05:00.000] " + list + "Alexandra_Rios[/203.0.113.5:50000] logged in with entity id 1 at (1.0, 64.0, 2.0)",
            "[" + day + "09:05:00.100] " + main + "Alexandra_Rios joined the game",
            "[" + day + "09:06:00.000] " + main + "<Alexandra_Rios> hello",
            "[" + day + "09:07:00.000] " + login + "Ferret_99 (/198.51.100.2:1234) lost connection: You are not white-listed on this server!",
            "[" + day + "09:08:00.000] " + login + "com.mojang.authlib.GameProfile@1a2b3c[id=0b0e9a6a-53b8-3ad5-9d0d-1b2a6e3f0c11,name=Tomasz_W,properties={}] lost connection: You are trying to connect to a server that is running NeoForge, but you are not. Please install NeoForge Version: 21.1.267 to connect to this server.",
            "[" + day + "09:09:00.000] " + login + "/192.0.2.77:61467 lost connection: Internal Exception: io.netty.handler.codec.DecoderException: java.io.IOException: Packet login/serverbound/minecraft:hello (ServerboundHelloPacket) was larger than I expected",
            "[" + day + "09:10:00.000] [Server thread/WARN] [net.minecraft.server.MinecraftServer/]: Can't keep up! Is the server overloaded? Running 5000ms or 100 ticks behind",
            "[" + day + "09:11:00.000] " + main + "Alexandra_Rios has made the advancement [Stone Age]",
            "[" + day + "09:12:00.000] " + main + "Alexandra_Rios fell from a high place",
            "[" + day + "09:13:00.000] " + main + "Alexandra_Rios left the game",
            "[" + day + "09:14:00.000] " + main + "Stopping server");
        Files.write(server.resolve("logs").resolve("latest.log"), lines, StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        List<String> kinds = new ArrayList<>();
        List<LogBook.Event> events = log.eventsBefore(0, 100);
        for (LogBook.Event e : events) kinds.add(e.kind());
        same(List.of("stopped", "left", "death", "advancement", "lag", "scanner", "refused", "refused", "chat", "joined", "started"), kinds);
        same("203.0.113.5", events.get(9).detail().get("address"));
        same("neoforge", events.get(6).detail().get("why"));
        same("Tomasz_W", events.get(6).player());
        same("whitelist", events.get(7).detail().get("why"));
        same("198.51.100.2", events.get(7).detail().get("address"));
        same("192.0.2.77", events.get(5).detail().get("address"));
        same(5000L, events.get(4).detail().get("ms"));
        same(12, log.linesAfter(0, 100).size());
        yes(log.online().isEmpty(), "nobody is online after the server stopped");
        same(null, log.startedAt());
    }

    private static void why() {
        same("whitelist", LogBook.why("You are not white-listed on this server!"));
        same("neoforge", LogBook.why("You are trying to connect to a server that is running NeoForge, but you are not."));
        same("version", LogBook.why("Outdated client! Please use 1.21.1"));
        same("banned", LogBook.why("You are banned from this server."));
        same("verify", LogBook.why("Failed to verify username!"));
        same("mods", LogBook.why("Mismatched mod channel list"));
        same("other", LogBook.why("Timed out"));
    }

    private static void accounts() {
        same(UUID.nameUUIDFromBytes("OfflinePlayer:Steve".getBytes(StandardCharsets.UTF_8)), Players.offlineUuid("Steve"));
        same("none", Players.account(Players.offlineUuid("Steve").toString()));
        same("microsoft", Players.account(UUID.randomUUID().toString()));
        same("unknown", Players.account("not a uuid"));
    }

    private static void ticks() {
        List<Metrics.Tick> t = Metrics.parseTps("""
            minecraft:overworld: 20.000 TPS (3.700 ms/tick)
            minecraft:the_nether: 19,500 TPS (51,200 ms/tick)
            Overall: 20.000 TPS (5.432 ms/tick)
            """);
        same(3, t.size());
        same("minecraft:the_nether", t.get(1).where());
        same(51.2, t.get(1).mspt());
        same("Overall", t.get(2).where());
        same(5.432, t.get(2).mspt());
    }

    // ---- backups -------------------------------------------------------------------------------------------------

    private static void backups(Path server) throws IOException {
        Path world = server.resolve("world");
        Files.createDirectories(world.resolve("region"));
        Files.writeString(server.resolve("server.properties"), "level-name=world\n");
        Files.writeString(server.resolve("whitelist.json"), "[]\n");
        Files.writeString(world.resolve("level.dat"), "level");
        Files.writeString(world.resolve("session.lock"), "lock");
        String longName = "a".repeat(120) + ".mca";
        Files.writeString(world.resolve("region").resolve(longName), "region");
        Files.createDirectories(server.resolve("cosmiocraft"));
        Files.writeString(server.resolve("cosmiocraft").resolve("dashboard.conf"), "KEEP_WORLD_BACKUPS=2\n");
        Config config = new Config(server);
        Backups backups = new Backups(config, ZoneId.of("UTC"), "world");
        Files.createDirectories(config.worldBackups);
        Files.writeString(config.worldBackups.resolve("world-2020-01-01-0000.tar.gz"), "old");
        Files.writeString(config.worldBackups.resolve("world-2020-01-02-0000.tar.gz"), "old");
        Files.writeString(config.worldBackups.resolve("notes.txt"), "not a backup");

        List<String> commands = new ArrayList<>();
        Backups.Backup b = backups.make(c -> {
            commands.add(c);
            return c.startsWith("save-all") ? "Saved the game" : "";
        }, true);
        same(List.of("save-off", "save-all flush", "save-on"), commands);
        List<String> names = tarNames(b.path());
        yes(names.contains("world/level.dat"), "the world is in it: " + names);
        yes(names.contains("world/region/" + longName), "long names survive: " + names);
        yes(names.contains("server.properties") && names.contains("whitelist.json"), "the settings are in it: " + names);
        yes(!names.contains("world/session.lock"), "session.lock is left out");
        String sum = Files.readString(b.path().resolveSibling(b.name() + ".sha256"));
        yes(sum.matches("[0-9a-f]{64}  " + b.name().replace(".", "\\.") + "\n"), "a sha256sum line: " + sum);
        List<String> left = new ArrayList<>();
        try (Stream<Path> files = Files.list(config.worldBackups)) {
            files.forEach(p -> left.add(p.getFileName().toString()));
        }
        yes(!left.contains("world-2020-01-01-0000.tar.gz"), "the oldest backup went: " + left);
        yes(left.contains("world-2020-01-02-0000.tar.gz"), "the newest old one stayed: " + left);
        yes(left.contains("notes.txt"), "files that aren't backups stay: " + left);
        same(b.time(), backups.newestWorldBackup());
        same(null, backups.lastError());

        try {
            backups.make(c -> {
                throw new IOException("the console went away");
            }, true);
            throw new AssertionError("a backup without a save went ahead");
        } catch (IOException expected) {
            yes(backups.lastError() != null, "the failure is remembered");
        }
    }

    /** The names in a tar.gz, with GNU long names put back together. */
    private static List<String> tarNames(Path file) throws IOException {
        List<String> names = new ArrayList<>();
        try (InputStream in = new GZIPInputStream(Files.newInputStream(file))) {
            String longName = null;
            while (true) {
                byte[] header = in.readNBytes(512);
                if (header.length < 512 || header[0] == 0) break;
                String name = field(header, 0, 100);
                String prefix = field(header, 345, 155);
                long size = Long.parseLong(field(header, 124, 12).trim(), 8);
                byte type = header[156];
                byte[] data = in.readNBytes((int) ((size + 511) / 512 * 512));
                if (type == 'L') {
                    longName = new String(data, 0, (int) size, StandardCharsets.UTF_8).replace("\0", "");
                    continue;
                }
                String full = longName != null ? longName : prefix.isEmpty() ? name : prefix + "/" + name;
                longName = null;
                if (type != '5') names.add(full);
            }
        }
        return names;
    }

    private static String field(byte[] header, int at, int length) {
        int end = at;
        while (end < at + length && header[end] != 0) end++;
        return new String(header, at, end - at, StandardCharsets.UTF_8);
    }

    // ---- logging in ----------------------------------------------------------------------------------------------

    private static void auth(Path data) throws IOException {
        Files.createDirectories(data);
        Auth auth = new Auth(data);
        yes(!auth.hasPassword(), "no password at first");
        auth.setPassword("a long test password".toCharArray());
        yes(auth.hasPassword(), "a password once set");
        yes(auth.check("a long test password".toCharArray()), "the right password works");
        yes(!auth.check("a long test passwore".toCharArray()), "a wrong one doesn't");
        yes(!Files.readString(data.resolve("password")).contains("a long test password"), "only a hash is kept");
        String token = auth.open();
        yes(auth.valid(token), "a new session is valid");
        yes(!auth.valid(token + "x"), "another token isn't");
        yes(!auth.valid(null), "no token isn't");
        auth.close(token);
        yes(!auth.valid(token), "a closed session isn't");
        String again = auth.open();
        auth.setPassword("another long password".toCharArray());
        yes(!auth.valid(again), "a new password ends every session");

        for (int i = 0; i < 5; i++) auth.failed("192.0.2.1");
        yes(auth.waitFor("192.0.2.1") > 0, "five wrong passwords mean a wait");
        same(0L, auth.waitFor("192.0.2.2"));
        auth.succeeded("192.0.2.1");
        same(0L, auth.waitFor("192.0.2.1"));
    }

    private static void properties() {
        List<String> lines = new ArrayList<>(List.of("#Minecraft server properties", "enable-rcon=false", "motd=Hi"));
        yes(Main.setProperty(lines, "enable-rcon", "true"), "a changed value");
        yes(!Main.setProperty(lines, "enable-rcon", "true"), "the same value again changes nothing");
        yes(Main.setProperty(lines, "rcon.port", "25575"), "a new value");
        same(List.of("#Minecraft server properties", "enable-rcon=true", "motd=Hi", "rcon.port=25575"), lines);
    }

    private static void noReverseLookups() throws IOException {
        InetAddress found = InetAddress.getByAddress("server.test", new byte[] {127, 0, 0, 1});
        InetAddressResolver names = new InetAddressResolver() {
            @Override
            public Stream<InetAddress> lookupByName(String host, LookupPolicy policy) {
                return Stream.of(found);
            }

            @Override
            public String lookupByAddress(byte[] address) {
                throw new AssertionError("the reverse lookup reached the resolver");
            }
        };
        InetAddressResolver r = NoReverseLookups.around(names);
        same(List.of(found), r.lookupByName("server.test", LookupPolicy.of(LookupPolicy.IPV4)).toList());
        try {
            r.lookupByAddress(new byte[] {(byte) 192, (byte) 168, 8, 10});
            throw new AssertionError("a reverse lookup answered");
        } catch (UnknownHostException expected) {
            // the address stays an address
        }
    }
}
