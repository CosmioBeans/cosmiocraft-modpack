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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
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
    private static final List<String> failed = new ArrayList<>();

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
            test("The console's choices: the question and the server mod's answer", Tests::consoleChoices);
            test("Health: the log's warnings and errors say where they begin and how many sources there are",
                Tests::healthProblems);
            test("The service's count of restarts, from systemctl's answer", Tests::serviceRestarts);
            test("The action log drops lines older than two months", () -> actionLog(root.resolve("actions")));
            test("RCON: log in, an answer in two packets, and a refused password", Tests::rcon);
            test("RCON: an answer of 4096 three-byte characters, and no larger", Tests::rconLimit);
            test("RCON: who is online doesn't wait for a slow command", Tests::rconBusy);
            test("RCON: only commands that read are sent again", Tests::rconNoResend);
            test("A command that hangs ends at its time limit", Tests::commandTimeLimit);
            test("The log becomes a logbook", () -> logbook(root.resolve("log")));
            test("The logbook's search: a view's events, a text, and an action by its wording",
                () -> logbookSearch(root.resolve("search")));
            test("A log begun at midnight carries on the run", () -> midnight(root.resolve("midnight")));
            test("Sessions: joins and departures, a stop, a stop nobody told of, and who is online now", Tests::sessions);
            test("The board of records: the three with the most of each, and nobody with nothing", Tests::board);
            test("The game's log files: the newest first, and no other file of the folder", () -> logFiles(root.resolve("logfiles")));
            test("A log begun by the launcher is a new run", () -> restart(root.resolve("restart")));
            test("Midnight and a restart while the log is followed", () -> liveRoll(root.resolve("live")));
            test("The reason for a kick or a ban in its event", Tests::because);
            test("Who is playing, right after a join", () -> onlineAfterJoin(root.resolve("after-join")));
            test("Refusals keep the address of every attempt", () -> refusalAddresses(root.resolve("refusals")));
            test("Attempts from an address a name never joined from are flagged", () -> newAddresses(root.resolve("flagged")));
            test("The game's ban lists, and bans by address", () -> bans(root.resolve("bans")));
            test("Quest titles in the page's language", () -> questTitles(root.resolve("quests")));
            test("Paging through events at the same moment", () -> paging(root.resolve("paging")));
            test("Addresses without their port, IPv4 and IPv6", Tests::addresses);
            test("Why a join was refused", Tests::why);
            test("Accounts from UUIDs, and offline UUIDs", Tests::accounts);
            test("neoforge tps answers", Tests::ticks);
            test("A world backup is a tar.gz with a checksum, and old ones go", () -> backups(root.resolve("backup")));
            test("level.dat: name, seed, spawn, game rules and version", WorldTests::level);
            test("Backups are labeled with their world, without unpacking", () -> WorldTests.labels(root.resolve("labels")));
            test("Attention items are dismissed until something newer happens", () -> dismissed(root.resolve("dismissed")));
            test("Whether a backup holds the current world", WorldTests::sameWorld);
            test("Backups marked to keep outlast pruning", () -> WorldTests.keep(root.resolve("keep")));
            test("A world folder that is a link is backed up", () -> WorldTests.linkedWorld(root.resolve("linked")));
            test("A restore backs up first, and changes nothing when it fails", () -> WorldTests.restore(root.resolve("restore")));
            test("Backups: the settings on the page, deleting one, and what the updater keeps", () -> WorldTests.manage(root.resolve("manage")));
            test("Game rules: values, defaults and changes", () -> WorldTests.rules(root.resolve("rules")));
            test("A new world, and another seed", () -> WorldTests.newWorld(root.resolve("new-world")));
            test("What the World page sends is checked", WorldTests::checks);
            test("A seed and a level name go into server.properties", () -> WorldTests.properties(root.resolve("seed")));
            test("A stopped restore puts the folders back", () -> WorldTests.undo(root.resolve("undo")));
            test("Chunky's progress lines and answers", () -> WorldTests.chunky(root.resolve("chunky")));
            test("Passwords and sessions", () -> auth(root.resolve("auth")));
            test("Sign-in attempts at once from one address", () -> signInRace(root.resolve("race")));
            test("The password changed from the page", () -> passwordChange(root.resolve("change")));
            test("Changes come only from the dashboard's page", Tests::sameSite);
            test("server.properties is read as the game reads it", () -> serverProperties(root.resolve("properties")));
            test("Free memory, ban ends and place names", () -> smallFixes(root.resolve("small")));
            test("A program's memory and processor use", () -> process(root.resolve("process")));
            test("The updater's lock", () -> updateLock(root.resolve("lock")));
            test("A restart waits for the old game to exit", () -> controlRestart(root.resolve("control")));
            test("server.properties lines are changed in place", Tests::properties);
            test("Names are looked up, addresses never are", Tests::noReverseLookups);
            test("A file held open for a moment is still replaced", () -> fileReplace(root.resolve("replace")));
            test("A file is written whole and keeps its permissions", () -> fileWrite(root.resolve("written")));
            test("A whitelist that can't be read is left as it is", () -> unreadableList(root.resolve("unreadable")));
            test("A command that never left isn't recorded, and an error before sign-in has no detail", Tests::smallAnswers);
            ServerTests.all(root, Tests::test);
            ModTests.all(root, Tests::test);
            CommandTests.all(root, Tests::test);
            UpdatePartsTests.all(root, Tests::test);
            UpdateTests.all(root, Tests::test);
        } finally {
            remove(root);
        }
        // By name in the last line too, so that a failure that comes once can still be told from a shortened output.
        System.out.println(passed + " passed, " + failed.size() + " failed"
            + (failed.isEmpty() ? "" : ": " + String.join("; ", failed)));
        System.exit(failed.isEmpty() ? 0 : 1);
    }

    private static void test(String name, Body body) {
        try {
            body.run();
            passed++;
            System.out.println("ok    " + name);
        } catch (Throwable t) {
            failed.add(name);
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

    /**
     * FileReplace: the new file takes the old one's place and the temporary file is gone. On Windows the old file is
     * held open (as antivirus or the search indexer do) for a moment first, and the move waits for it.
     */
    private static void fileReplace(Path folder) throws Exception {
        Files.createDirectories(folder);
        Path target = folder.resolve("server.properties");
        Path temp = folder.resolve("server.properties.dashboard");
        Files.writeString(target, "old");
        Files.writeString(temp, "new");
        // FileInputStream on Windows shares reading and writing but not deleting: the file can't be replaced.
        java.io.FileInputStream held = new java.io.FileInputStream(target.toFile());
        Thread release = new Thread(() -> {
            try {
                Thread.sleep(600);
                held.close();
            } catch (Exception ignored) {
                // the test fails on the content below
            }
        });
        release.start();
        try {
            FileReplace.move(temp, target);
        } finally {
            release.join();
            held.close();
        }
        same("new", Files.readString(target));
        yes(!Files.exists(temp), "the temporary file is gone");
        // A move that fails for good leaves no temporary file behind.
        Path orphan = folder.resolve("orphan.tmp");
        Files.writeString(orphan, "x");
        try {
            FileReplace.move(orphan, folder.resolve("missing").resolve("file"));
            throw new AssertionError("a move into a missing folder must fail");
        } catch (java.nio.file.NoSuchFileException expected) {
            yes(!Files.exists(orphan), "the temporary file of a failed move is deleted");
        }
    }

    /**
     * FileReplace.write: the content is there whole with no new file left beside it, a file keeps its permissions
     * (where there are any), a link still leads to its file, and a file whose folder takes no new file is written.
     */
    private static void fileWrite(Path folder) throws Exception {
        Path file = folder.resolve("deep").resolve("server.properties");
        FileReplace.write(file, "motd=one\n");
        same("motd=one\n", Files.readString(file));
        FileReplace.write(file, "motd=two\n".getBytes(StandardCharsets.ISO_8859_1));
        same("motd=two\n", Files.readString(file));
        Path beside = file.resolveSibling("server.properties" + FileReplace.NEW);
        yes(!Files.exists(beside), "no new file is left beside it");
        // One left by a run that was killed is no obstacle.
        Files.writeString(beside, "half");
        FileReplace.write(file, "motd=three\n");
        same("motd=three\n", Files.readString(file));
        yes(!Files.exists(beside), "the leftover is gone");

        // The dashboard's own writers go through it.
        ConfigEdit.write(file, ConfigEdit.bytes("motd=four\n"));
        same("motd=four\n", Files.readString(file));
        yes(!Files.exists(beside), "no new file after a config edit");

        if (Files.getFileStore(file).supportsFileAttributeView("posix")) {
            // The password in it stays its owner's: the file keeps the permissions it had.
            Files.setPosixFilePermissions(file, java.nio.file.attribute.PosixFilePermissions.fromString("rw-r-----"));
            FileReplace.write(file, "motd=five\n");
            same("rw-r-----", java.nio.file.attribute.PosixFilePermissions.toString(Files.getPosixFilePermissions(file)));
            Files.setPosixFilePermissions(file, java.nio.file.attribute.PosixFilePermissions.fromString("rwxr-xr-x"));
            FileReplace.write(file, "motd=six\n");
            same("rwxr-xr-x", java.nio.file.attribute.PosixFilePermissions.toString(Files.getPosixFilePermissions(file)));
            // A folder that takes no new file: the file is written in place, as before.
            Files.setPosixFilePermissions(file, java.nio.file.attribute.PosixFilePermissions.fromString("rw-r--r--"));
            Files.setPosixFilePermissions(file.getParent(), java.nio.file.attribute.PosixFilePermissions.fromString("r-xr-xr-x"));
            try {
                FileReplace.write(file, "motd=seven\n");
                same("motd=seven\n", Files.readString(file));
            } finally {
                Files.setPosixFilePermissions(file.getParent(), java.nio.file.attribute.PosixFilePermissions.fromString("rwxr-xr-x"));
            }
        }

        Path link = folder.resolve("link.properties");
        try {
            Files.createSymbolicLink(link, file);
        } catch (IOException | UnsupportedOperationException e) {
            System.out.println("      (links can't be made here: " + e + ")");
            return;
        }
        FileReplace.write(link, "motd=linked\n");
        yes(Files.isSymbolicLink(link), "the link is still a link");
        same("motd=linked\n", Files.readString(file));
    }

    /**
     * A list of the game's that the dashboard changes: a damaged one is refused and stays as it is (read as empty and
     * written back, it would lose every entry it still holds); none, an empty file and a good one are lists.
     */
    private static void unreadableList(Path server) throws Exception {
        Files.createDirectories(server);
        Path file = server.resolve("whitelist.json");
        same(List.of(), Players.editable(file));
        Files.writeString(file, " \n");
        same(List.of(), Players.editable(file));
        Files.writeString(file, "[{\"uuid\": \"u\", \"name\": \"Kim_Lee\"}]");
        same(1, Players.editable(file).size());
        Players.editable(file).add("the list can be changed");
        for (String damaged : new String[] {"[{\"uuid\": \"u\", \"name\": \"Kim_Lee\"}", "{\"name\": \"Kim_Lee\"}", "[\"Kim_Lee\"]"}) {
            Files.writeString(file, damaged);
            try {
                Players.editable(file);
                throw new AssertionError("a damaged list was read: " + damaged);
            } catch (RequestError e) {
                same("file.unreadable", e.problem().code());
                same("whitelist.json", e.problem().toJson().get("args") instanceof Map<?, ?> a ? a.get("file") : null);
            }
        }
        // Through the Players page's own action, with the server stopped: refused, and the file is untouched.
        String damaged = "[{\"uuid\": \"u\", \"name\": \"Kim_Lee\"},";
        Files.writeString(file, damaged);
        Players players = new Players(server, () -> server.resolve("world"), new Rcon(() -> null));
        try {
            players.remove("Kim_Lee", false);
            throw new AssertionError("a name was removed from a damaged list");
        } catch (RequestError e) {
            same("file.unreadable", e.problem().code());
        }
        same(damaged, Files.readString(file));
    }

    private static void smallAnswers() {
        // Sent without an answer: it may have run, so the logbook has it. Never sent: it has not.
        yes(ConsolePage.mayHaveRun(new Rcon.RconException("rcon.unknown", "RCON stopped responding.", true)), "sent");
        yes(!ConsolePage.mayHaveRun(new Rcon.RconException("rcon.closed", "RCON refused the connection.", true)), "never sent");
        yes(!ConsolePage.mayHaveRun(new IOException("anything else")), "another error");
        // An internal error names files and classes: only someone signed in gets that.
        RuntimeException e = new IllegalStateException("/srv/minecraft/server/whitelist.json");
        Problem hidden = Web.internal(e, false);
        same("internal.hidden", hidden.code());
        yes(!Json.write(hidden.toJson()).contains("whitelist"), "no detail before sign-in: " + Json.write(hidden.toJson()));
        Problem shown = Web.internal(e, true);
        same("internal", shown.code());
        yes(Json.write(shown.toJson()).contains("whitelist.json"), "the detail for someone signed in");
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
        Players players = new Players(server, () -> world, null);
        same(new Players.Place("minecraft:the_nether", 11, 64, -3), players.savedPlace(uuid));
        same("Nether", Players.placeName("minecraft:the_nether"));
        same(null, players.savedPlace(UUID.randomUUID().toString()));
    }

    private static void consoleChoices() {
        // The spaces at the end decide what is offered: the mark keeps them on the way to the game.
        same("cosmiocraft choices gamemode |", ConsolePage.choicesCommand("gamemode "));
        same("cosmiocraft choices |", ConsolePage.choicesCommand(""));
        same("cosmiocraft choices say a b|", ConsolePage.choicesCommand("say a\nb"));
        same("cosmiocraft choices gamemode |", Rcon.cleanCommand(ConsolePage.choicesCommand("gamemode ")));
        same(null, ConsolePage.choicesCommand("x".repeat(ConsolePage.MOST_TYPED + 1)));
        same(null, ConsolePage.choicesCommand(null));
        // Asking changes nothing: it is sent again on a new connection, and is not waited for long.
        yes(Rcon.readOnly(ConsolePage.choicesCommand("ban ")), "asking for choices reads");
        same(Rcon.CHOICES_ANSWER_MS, Rcon.answerWait(ConsolePage.choicesCommand("save-all")));

        Map<String, Object> read = ConsolePage.choicesAnswer("{\"format\":1,\"start\":9,\"end\":11,\"total\":3,"
            + "\"hints\":[],\"choices\":[[\"creative\"],[\"@a\",\"All players\"],[7],\"survival\"]}\n");
        same("ok", read.get("state"));
        same(9L, read.get("start"));
        same(11L, read.get("end"));
        same(3L, read.get("total"));
        same(List.of(List.of("creative"), List.of("@a", "All players")), read.get("choices"));
        same(List.of(), read.get("hints"));
        yes(!read.containsKey("fault"), "no fault where the game named none");
        Map<String, Object> fault = ConsolePage.choicesAnswer(
            "{\"format\":1,\"start\":4,\"end\":4,\"total\":0,\"hints\":[\"<count>\"],\"fault\":\"Expected integer\"}");
        same(List.of("<count>"), fault.get("hints"));
        same("Expected integer", fault.get("fault"));
        same(List.of(), fault.get("choices"));
        // A server whose mod has no such command answers in words; another format is not read either.
        same(null, ConsolePage.choicesAnswer("Unknown or incomplete command, see below for error"));
        same(null, ConsolePage.choicesAnswer(""));
        same(null, ConsolePage.choicesAnswer("{\"format\":2,\"choices\":[]}"));
        same(null, ConsolePage.choicesAnswer("[1]"));
    }

    @SuppressWarnings("unchecked")
    private static void healthProblems() {
        List<LogBook.Line> lines = new ArrayList<>();
        lines.add(new LogBook.Line(1, 1_000, "INFO", "Server", "Starting"));
        lines.add(new LogBook.Line(2, 2_000, "WARN", "old", "before the history start"));
        for (int i = 0; i < 20; i++) {
            lines.add(new LogBook.Line(3 + i, 5_000 + i, i == 0 ? "ERROR" : "WARN", "mod" + i, "trouble " + i + "\n\tat x"));
        }
        lines.add(new LogBook.Line(30, 6_000, "WARN", "mod7", "again"));

        Map<String, Object> all = HealthPage.problems(lines, 0);
        List<Map<String, Object>> list = (List<Map<String, Object>>) all.get("problems");
        same(HealthPage.PROBLEM_SOURCES, list.size());
        // Every source is counted, also those the list has no place for.
        same(21, all.get("problemSources"));
        // An error weighs ten warnings; among the rest, the source with two warnings is first.
        same("mod0", list.get(0).get("source"));
        same("mod7", list.get(1).get("source"));
        same(2, list.get(1).get("warnings"));
        same("again", list.get(1).get("last"));
        same("trouble 0", list.get(0).get("last"));
        // The counts begin at the oldest line held, or at the history start when that is later.
        same(1_000L, all.get("problemsFrom"));
        Map<String, Object> later = HealthPage.problems(lines, 4_000);
        same(4_000L, later.get("problemsFrom"));
        same(20, later.get("problemSources"));
        Map<String, Object> none = HealthPage.problems(List.of(), 4_000);
        same(0L, none.get("problemsFrom"));
        same(List.of(), none.get("problems"));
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
            Rcon stopping = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right"));
            stopping.run("stop");
            yes(stopping.isQuiet() && stopping.listening(), "quiet after a stop, with the game still there");
            try {
                stopping.run("list");
                throw new AssertionError("a command went to a server that is stopping");
            } catch (Rcon.RconException e) {
                same("rcon.closed", e.code());
            }
            stopping.speak();
            same("There are 0 of a max of 20 players online: ", stopping.run("list"));
            stopping.close();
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
                    } else if (type == 2 && body.equals("data get big")) {
                        // The game's largest packet: 4096 characters, of three bytes each in UTF-8.
                        packet(out, id, 0, "€".repeat(4096));
                    } else if (type == 2 && body.equals("data get toobig")) {
                        packet(out, id, 0, "€".repeat(4097));
                    } else if (type == 2 && body.equals("data get slow")) {
                        Thread.sleep(1500);
                        packet(out, id, 0, "slow");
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

    /** RCON's limits: an answer of 4096 three-byte characters is read, a larger packet is refused. */
    private static void rconLimit() throws Exception {
        try (ServerSocket listener = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            Thread console = Thread.ofVirtual().start(() -> standInConsole(listener, "right"));
            int port = listener.getLocalPort();
            Rcon rcon = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right"));
            same("€".repeat(4096), rcon.run("data get big"));
            try {
                rcon.run("data get toobig");
                throw new AssertionError("a packet over the game's limit was read");
            } catch (Rcon.RconException e) {
                same("rcon.noAnswer", e.code());
            }
            same("There are 0 of a max of 20 players online: ", rcon.run("list"));
            rcon.close();
            console.interrupt();
        }
    }

    /** While a slow command runs, the question of who is online doesn't wait for it. */
    private static void rconBusy() throws Exception {
        try (ServerSocket listener = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            Thread console = Thread.ofVirtual().start(() -> standInConsole(listener, "right"));
            int port = listener.getLocalPort();
            Rcon rcon = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right"));
            same("There are 0 of a max of 20 players online: ", rcon.runIfFree("list", 50));
            String[] slow = new String[1];
            Thread t = Thread.ofPlatform().start(() -> {
                try {
                    slow[0] = rcon.run("data get slow");
                } catch (IOException e) {
                    slow[0] = e.toString();
                }
            });
            Thread.sleep(300);
            long before = System.nanoTime();
            same(null, rcon.runIfFree("list", 50));
            yes(System.nanoTime() - before < 1_000_000_000L, "it didn't wait for the slow command");
            t.join();
            same("slow", slow[0]);
            same("There are 0 of a max of 20 players online: ", rcon.runIfFree("list", 50));
            rcon.close();
            console.interrupt();
        }
    }

    /**
     * A console that takes the command and hangs up without an answer: a command that only reads is sent again on a
     * new connection, one that changes something is not.
     */
    private static void commandTimeLimit() throws Exception {
        boolean windows = System.getProperty("os.name").startsWith("Windows");
        List<String> say = windows ? List.of("cmd", "/c", "echo hello") : List.of("sh", "-c", "echo hello");
        Control.Result r = Control.run(say, 10);
        same(0, r.code());
        same("hello", r.output().strip());
        // Thirty seconds of waiting, with a limit of one.
        List<String> hang = windows ? List.of("cmd", "/c", "ping -n 30 127.0.0.1 >nul") : List.of("sh", "-c", "sleep 30");
        long start = System.nanoTime();
        r = Control.run(hang, 1);
        long took = (System.nanoTime() - start) / 1_000_000;
        same(-1, r.code());
        yes(took < 10_000, "ended at the limit, not when the command ended: " + took + " ms");
        if (!windows) {
            // A child left running with the output open doesn't hold the result back.
            start = System.nanoTime();
            r = Control.run(List.of("sh", "-c", "sleep 30 & echo started"), 10);
            took = (System.nanoTime() - start) / 1_000_000;
            same(0, r.code());
            same("started", r.output().strip());
            yes(took < 5_000, "a background child doesn't hold the result: " + took + " ms");
        }
    }

    private static void rconNoResend() throws Exception {
        List<String> received = java.util.Collections.synchronizedList(new ArrayList<>());
        try (ServerSocket listener = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            Thread console = Thread.ofVirtual().start(() -> {
                byte[] buf = new byte[1460];
                while (!listener.isClosed()) {
                    try (Socket s = listener.accept()) {
                        InputStream in = s.getInputStream();
                        OutputStream out = s.getOutputStream();
                        int read = in.read(buf, 0, buf.length);
                        if (read < 12) continue;
                        int id = ByteBuffer.wrap(buf, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
                        packet(out, id, 2, "");
                        read = in.read(buf, 0, buf.length);
                        if (read >= 14) received.add(new String(buf, 12, read - 14, StandardCharsets.UTF_8));
                    } catch (IOException e) {
                        // next
                    }
                }
            });
            int port = listener.getLocalPort();
            Rcon rcon = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right"));
            try {
                rcon.run("kick Tomasz_W");
                throw new AssertionError("an unanswered kick passed");
            } catch (Rcon.RconException e) {
                same("rcon.unknown", e.code());
            }
            same(List.of("kick Tomasz_W"), new ArrayList<>(received));
            received.clear();
            try {
                rcon.run("list");
                throw new AssertionError("an unanswered list passed");
            } catch (Rcon.RconException e) {
                same("rcon.noAnswer", e.code());
            }
            same(List.of("list", "list"), new ArrayList<>(received));
            console.interrupt();
        }
        yes(Rcon.readOnly("/list"), "list reads");
        same(Rcon.SAVE_ANSWER_MS, Rcon.answerWait("save-all flush"));
        same(Rcon.SAVE_ANSWER_MS, Rcon.answerWait("save-all"));
        same(Rcon.ANSWER_MS, Rcon.answerWait("save-off"));
        same(Rcon.ANSWER_MS, Rcon.answerWait("list"));
        yes(Rcon.readOnly("data get entity Tomasz_W Pos"), "data get reads");
        yes(Rcon.readOnly("neoforge tps"), "neoforge tps reads");
        yes(!Rcon.readOnly("ban Tomasz_W"), "ban changes something");
        yes(!Rcon.readOnly("data merge entity Tomasz_W {}"), "data merge changes something");
        yes(!Rcon.readOnly("list; stop"), "nothing rides along");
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
            // Chat that reads like a refused login stays chat.
            "[" + day + "09:06:30.000] " + main + "<Alexandra_Rios> (/203.0.113.9) lost connection: You are banned",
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
        List<LogBook.Event> events = log.newest(100);
        for (LogBook.Event e : events) kinds.add(e.kind());
        same(List.of("stopped", "left", "death", "advancement", "lag", "scanner", "refused", "refused", "chat", "chat", "joined", "started"), kinds);
        same("Alexandra_Rios", events.get(8).player());
        same("203.0.113.5", events.get(10).detail().get("address"));
        same("neoforge", events.get(6).detail().get("why"));
        same("Tomasz_W", events.get(6).player());
        same("whitelist", events.get(7).detail().get("why"));
        same("198.51.100.2", events.get(7).detail().get("address"));
        same("192.0.2.77", events.get(5).detail().get("address"));
        same(5000L, events.get(4).detail().get("ms"));
        same(13, log.linesAfter(0, 100).size());
        yes(log.online().isEmpty(), "nobody is online after the server stopped");
        same(null, log.startedAt());
    }

    private static void logbookSearch(Path server) throws IOException {
        Files.createDirectories(server.resolve("logs"));
        String day = "06Dec2026 ";
        List<String> lines = List.of(
            "[" + day + "09:00:10.000] " + DONE,
            "[" + day + "09:05:00.000] " + LIST + "Alexandra_Rios[/203.0.113.5:50000] logged in with entity id 1 at (1.0, 64.0, 2.0)",
            "[" + day + "09:05:00.100] " + MAIN + "Alexandra_Rios joined the game",
            "[" + day + "09:06:00.000] " + MAIN + "<Alexandra_Rios> where is the stone quarry",
            "[" + day + "09:07:00.000] " + LOGIN + "Ferret_99 (/198.51.100.2:1234) lost connection: You are not white-listed on this server!",
            "[" + day + "09:11:00.000] " + MAIN + "Alexandra_Rios has made the advancement [Stone Age]",
            "[" + day + "09:12:00.000] " + MAIN + "Alexandra_Rios fell from a high place",
            "[" + day + "09:13:00.000] " + MAIN + "Alexandra_Rios left the game");
        Files.write(server.resolve("logs").resolve("latest.log"), lines, StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        log.note(LogBook.DASHBOARD, null, "Signed in from 203.0.113.7", Map.of("what", "signIn", "from", "203.0.113.7"));
        log.note(LogBook.DASHBOARD, null, "World backup world-x.tar.gz", Map.of("what", "backup", "file", "world-x.tar.gz"));

        same(null, EventFilter.of(null, null, List.of(), List.of(), true));
        same(null, EventFilter.of("all", " ", List.of(), List.of(), true));
        // A view's kinds; an action is the server's unless it is about signing in.
        same(List.of("left", "refused", "joined"), kinds(search(log, "players", null, List.of(), true)));
        same(List.of("death"), kinds(search(log, "deaths", null, List.of(), true)));
        same(List.of("advancement"), kinds(search(log, "quests", null, List.of(), true)));
        same(List.of("dashboard", "started"), kinds(search(log, "server", null, List.of(), true)));
        same("backup", search(log, "server", null, List.of(), true).get(0).detail().get("what"));
        same("signIn", search(log, "signins", null, List.of(), true).get(0).detail().get("what"));
        // A text, whatever its capitals: in an event's own text, its player or a value of its detail.
        same(List.of("advancement", "chat"), kinds(search(log, null, "STONE", List.of(), true)));
        same(List.of("advancement"), kinds(search(log, null, "stone", List.of(), false)));
        same(List.of("refused"), kinds(search(log, null, "ferret", List.of(), true)));
        same(List.of("refused"), kinds(search(log, null, "198.51.100", List.of(), true)));
        same(List.of("dashboard"), kinds(search(log, null, "world-x", List.of(), true)));
        same(List.of("dashboard"), kinds(search(log, null, "203.0.113.7", List.of(), true)));
        // An action's English note is not what the page shows: the page names the actions its wording finds.
        same(List.of(), kinds(search(log, null, "signed in", List.of(), true)));
        same(List.of("dashboard"), kinds(search(log, null, "sesión", List.of("signIn"), true)));
        same(List.of(), kinds(search(log, "players", "sesión", List.of("signIn"), true)));
        // The same for the words the page writes for a kind of event: every event of the kind, within the view.
        same(List.of("left", "joined"),
            kinds(log.eventsBefore(0, 0, 400, EventFilter.of(null, "entró", List.of("joined", "left"), List.of(), true))));
        same(List.of(), kinds(log.eventsBefore(0, 0, 400, EventFilter.of("deaths", "entró", List.of("joined"), List.of(), true))));
        // A kind's name is no action's, and an action's no kind's.
        same(List.of(), kinds(log.eventsBefore(0, 0, 400, EventFilter.of(null, "zzz", List.of("signIn"), List.of("joined"), true))));
        // The code of an action is no text of it.
        same(List.of(), kinds(search(log, null, "signIn", List.of(), true)));
        // A page of a search goes on after its oldest event, among the matches only.
        List<LogBook.Event> all = search(log, null, "alexandra", List.of(), true);
        same(List.of("left", "death", "advancement", "chat", "joined"), kinds(all));
        LogBook.Event third = all.get(2);
        same(List.of("chat", "joined"), kinds(log.eventsBefore(third.time(), third.seq(), 400,
            EventFilter.of(null, "alexandra", List.of(), List.of(), true))));
    }

    private static List<LogBook.Event> search(LogBook log, String view, String text, List<String> actions, boolean chat) {
        return log.eventsBefore(0, 0, 400, EventFilter.of(view, text, List.of(), actions, chat));
    }

    private static final String MAIN = "[Server thread/INFO] [net.minecraft.server.MinecraftServer/]: ";
    private static final String LIST = "[Server thread/INFO] [net.minecraft.server.players.PlayerList/]: ";
    private static final String LOGIN = "[Server thread/INFO] [net.minecraft.server.network.ServerLoginPacketListenerImpl/]: ";
    private static final String LAUNCH = "[main/INFO] [cpw.mods.modlauncher.Launcher/MODLAUNCHER]: ModLauncher running: args [--launchTarget, forgeserver]";
    private static final String DONE = "[Server thread/INFO] [net.minecraft.server.dedicated.DedicatedServer/]: Done (48.123s)! For help, type \"help\"";
    private static final String NEOFORGE = "You are trying to connect to a server that is running NeoForge, but you are not. Please install NeoForge Version: 21.1.267 to connect to this server.";

    /** A line's date and time as the game writes them, some days ago. */
    private static String at(int daysAgo, String time) {
        LocalDate day = LocalDate.now(ZoneId.of("UTC")).minusDays(daysAgo);
        return "[" + day.format(DateTimeFormatter.ofPattern("ddMMMyyyy", Locale.ENGLISH)) + " " + time + "] ";
    }

    private static long millis(int daysAgo, String time) {
        return LocalDateTime.of(LocalDate.now(ZoneId.of("UTC")).minusDays(daysAgo), LocalTime.parse(time))
            .toInstant(ZoneOffset.UTC).toEpochMilli();
    }

    /** One of the game's dated archives of the log. */
    private static void archive(Path logs, int daysAgo, int n, List<String> lines) throws IOException {
        Files.createDirectories(logs);
        String name = LocalDate.now(ZoneId.of("UTC")).minusDays(daysAgo) + "-" + n + ".log.gz";
        try (OutputStream out = new GZIPOutputStream(Files.newOutputStream(logs.resolve(name)))) {
            out.write((String.join("\n", lines) + "\n").getBytes(StandardCharsets.UTF_8));
        }
    }

    private static void board() {
        List<Map<String, Object>> players = List.of(
            Map.of("name", "Ana", "playSeconds", 7200L, "metres", 900L, "mobKills", 0L, "deaths", 2L),
            Map.of("name", "ben", "playSeconds", 7200L, "metres", 5000L, "mobKills", 12L, "deaths", 0L),
            Map.of("name", "Cy", "playSeconds", 60L, "metres", 10L, "deaths", 0L),
            Map.of("name", "Dee", "playSeconds", 9000L, "metres", 1L, "deaths", 0L),
            Map.of("name", "Never Joined"));
        Map<String, Object> quests = Map.of("total", 300, "teams", List.of(
            Map.of("name", "Miners", "party", true, "members", List.of("Ana", "ben"), "done", 40),
            Map.of("name", "", "party", false, "members", List.of("Cy"), "done", 55),
            Map.of("name", "Idle", "party", true, "members", List.of("Dee"), "done", 0)));
        List<Map<String, Object>> board = PlayersPage.board(players, quests);
        List<Object> records = new ArrayList<>();
        for (Map<String, Object> b : board) records.add(b.get("record"));
        same(List.of("playSeconds", "metres", "mobKills", "deaths", "quests"), records);
        // Three at most, the most first; the same amount in the order of the names, capitals aside.
        same(List.of(Map.of("name", "Dee", "value", 9000L), Map.of("name", "Ana", "value", 7200L), Map.of("name", "ben", "value", 7200L)),
            board.get(0).get("top"));
        same(List.of(Map.of("name", "ben", "value", 5000L), Map.of("name", "Ana", "value", 900L), Map.of("name", "Cy", "value", 10L)),
            board.get(1).get("top"));
        // Nobody with nothing: one player has killed a mob, one has died.
        same(List.of(Map.of("name", "ben", "value", 12L)), board.get(2).get("top"));
        same(List.of(Map.of("name", "Ana", "value", 2L)), board.get(3).get("top"));
        // A party by its name, a player alone by theirs.
        same(List.of(Map.of("name", "Cy", "value", 55L), Map.of("name", "Miners", "value", 40L)), board.get(4).get("top"));
        // A record nobody has anything of is left out; so is the quest book where there is none.
        same(List.of(), PlayersPage.board(List.of(Map.of("name", "Ana", "playSeconds", 0L)), null));
    }

    private static void sessions() {
        long h = 3_600_000L;
        long from = 100 * h;
        long now = from + 48 * h;
        long[] seq = {0};
        java.util.function.BiFunction<Long, String[], LogBook.Event> at = (time, what) -> new LogBook.Event(++seq[0], time,
            what[0], what.length > 1 ? what[1] : null, "",
            what.length > 2 ? Map.<String, Object>of("since", Long.parseLong(what[2])) : Map.<String, Object>of());
        List<LogBook.Event> events = new ArrayList<>();
        // Ana was online before the span began: her departure tells since when, and the span cuts it.
        events.add(at.apply(from + h, new String[] {LogBook.LEFT, "Ana", String.valueOf(from - 5 * h)}));
        // Ben joins and leaves; Ana joins and the server stops with her online.
        events.add(at.apply(from + 2 * h, new String[] {LogBook.JOINED, "Ben"}));
        events.add(at.apply(from + 3 * h, new String[] {LogBook.LEFT, "Ben"}));
        events.add(at.apply(from + 4 * h, new String[] {LogBook.JOINED, "Ana"}));
        events.add(at.apply(from + 6 * h, new String[] {LogBook.STOPPED}));
        events.add(at.apply(from + 7 * h, new String[] {LogBook.STARTED}));
        // Cy joins; the process is ended without a word. The stop is told of at the next start, ten hours later.
        events.add(at.apply(from + 8 * h, new String[] {LogBook.JOINED, "Cy"}));
        events.add(at.apply(from + 9 * h, new String[] {LogBook.DEATH, "Cy"}));
        events.add(new LogBook.Event(++seq[0], from + 19 * h, LogBook.STOPPED, null, "", Map.of("unexpected", true)));
        events.add(at.apply(from + 19 * h, new String[] {LogBook.STARTED}));
        // Ben is online now, since two hours ago; Dee's join has no departure and she is not online: left out.
        events.add(at.apply(from + 40 * h, new String[] {LogBook.JOINED, "Dee"}));
        events.add(at.apply(from + 46 * h, new String[] {LogBook.JOINED, "Ben"}));
        List<Map<String, Object>> read = Sessions.of(events, from, now, Map.of("Ben", from + 46 * h));

        List<String> names = new ArrayList<>();
        for (Map<String, Object> p : read) names.add((String) p.get("name"));
        // The most time first: Ana 1 + 2 hours, Ben 1 + 2, Cy 1.
        same(List.of("Ana", "Ben", "Cy"), names);
        same(3 * h, read.get(0).get("total"));
        same(List.of(Map.of("from", from, "to", from + h), Map.of("from", from + 4 * h, "to", from + 6 * h)),
            read.get(0).get("sessions"));
        same(List.of(Map.of("from", from + 2 * h, "to", from + 3 * h), Map.of("from", from + 46 * h, "to", now, "open", true)),
            read.get(1).get("sessions"));
        // The end nobody told of is the last event before it, not the next start.
        same(List.of(Map.of("from", from + 8 * h, "to", from + 9 * h)), read.get(2).get("sessions"));
        same(List.of(), Sessions.of(List.of(), from, now, Map.of()));
        // Online since before the span: the session starts at the span's start.
        same(List.of(Map.of("from", from, "to", now, "open", true)),
            Sessions.of(List.of(), from, now, Map.of("Ana", from - h)).get(0).get("sessions"));
    }

    private static void logFiles(Path server) throws IOException {
        LogFiles files = new LogFiles(server);
        same(List.of(), files.list());
        same(null, files.find(LogFiles.LATEST));
        Path logs = server.resolve("logs");
        archive(logs, 2, 1, List.of("two days ago"));
        archive(logs, 1, 1, List.of("yesterday, first"));
        archive(logs, 1, 2, List.of("yesterday, second"));
        archive(logs, 1, 10, List.of("yesterday, tenth"));
        Files.writeString(logs.resolve("latest.log"), "today\n");
        Files.writeString(logs.resolve("debug.log"), "not listed\n");
        Files.writeString(logs.resolve("notes-1.log.gz"), "not one of the game's\n");
        Files.createDirectories(logs.resolve("2026-01-01-1.log.gz"));
        String yesterday = LocalDate.now(ZoneId.of("UTC")).minusDays(1).toString();
        String before = LocalDate.now(ZoneId.of("UTC")).minusDays(2).toString();
        List<String> names = new ArrayList<>();
        for (LogFiles.LogFile f : files.list()) names.add(f.name());
        // By day, then by the part's number, not by the name's letters.
        same(List.of("latest.log", yesterday + "-10.log.gz", yesterday + "-2.log.gz", yesterday + "-1.log.gz",
            before + "-1.log.gz"), names);
        LogFiles.LogFile second = files.list().get(2);
        same(yesterday, second.day());
        same(2, second.part());
        same(null, files.list().get(0).toJson().get("day"));
        // Only the game's logs are found: no other file, no folder, no path out of the logs folder.
        for (String name : new String[] {"debug.log", "notes-1.log.gz", "2026-01-01-1.log.gz", "../server.properties",
            "..\\server.properties", "logs/latest.log", "", null}) {
            same(null, files.find(name));
        }
        // An archive's text is unpacked; to keep, the file is sent as it is.
        Path packed = files.find(yesterday + "-2.log.gz");
        ByteArrayOutputStream text = new ByteArrayOutputStream();
        LogFiles.text(packed, text);
        same("yesterday, second\n", text.toString(StandardCharsets.UTF_8));
        ByteArrayOutputStream kept = new ByteArrayOutputStream();
        LogFiles.copy(packed, kept);
        same(Files.size(packed), (long) kept.size());
        ByteArrayOutputStream now = new ByteArrayOutputStream();
        LogFiles.text(files.find("latest.log"), now);
        same("today\n", now.toString(StandardCharsets.UTF_8));
    }

    private static List<String> kinds(List<LogBook.Event> events) {
        List<String> out = new ArrayList<>();
        for (LogBook.Event e : events) out.add(e.kind());
        return out;
    }

    /**
     * The game starts a new log at midnight while it runs. Two archives split at midnight and a latest.log are one
     * run: nobody's session ends and the server didn't stop.
     */
    private static void midnight(Path server) throws IOException {
        Path logs = server.resolve("logs");
        archive(logs, 3, 1, List.of(
            at(3, "22:00:00.000") + LAUNCH,
            at(3, "22:01:00.000") + DONE,
            at(3, "23:30:00.000") + LIST + "Kim_Lee[/203.0.113.7:50000] logged in with entity id 1 at (1.0, 64.0, 2.0)",
            at(3, "23:30:00.100") + MAIN + "Kim_Lee joined the game",
            at(3, "23:40:00.000") + MAIN + "Ana_Souza joined the game"));
        archive(logs, 2, 1, List.of(
            at(2, "00:00:01.000") + MAIN + "<Kim_Lee> still here",
            at(2, "12:00:00.000") + MAIN + "Kim_Lee has made the advancement [Stone Age]"));
        Files.write(logs.resolve("latest.log"), List.of(
            at(1, "00:00:02.000") + MAIN + "<Kim_Lee> past midnight again",
            at(1, "01:00:00.000") + MAIN + "Kim_Lee left the game"), StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        List<LogBook.Event> events = log.newest(100);
        same(List.of("left", "chat", "advancement", "chat", "joined", "joined", "started"), kinds(events));
        same(millis(3, "23:30:00.100"), events.get(0).detail().get("since"));
        same(millis(3, "22:01:00.000"), log.startedAt());
        same(Map.of("Ana_Souza", millis(3, "23:40:00.000")), log.online());
    }

    /** A new log that starts with the launcher is a new run: the run before it ended without a stop. */
    private static void restart(Path server) throws IOException {
        Path logs = server.resolve("logs");
        archive(logs, 3, 1, List.of(
            at(3, "22:00:00.000") + LAUNCH,
            at(3, "22:01:00.000") + DONE,
            at(3, "23:30:00.000") + MAIN + "Kim_Lee joined the game"));
        Files.write(logs.resolve("latest.log"), List.of(
            at(2, "08:00:00.000") + LAUNCH,
            at(2, "08:01:00.000") + DONE), StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        List<LogBook.Event> events = log.newest(100);
        same(List.of("started", "stopped", "joined", "started"), kinds(events));
        same(true, events.get(1).detail().get("unexpected"));
        same(millis(3, "23:30:00.000"), events.get(1).time());
        yes(log.online().isEmpty(), "nobody from the old run is online");
        same(millis(2, "08:01:00.000"), log.startedAt());
    }

    private static void because() {
        Map<String, Object> detail = new java.util.HashMap<>();
        same("", PlayersPage.because(null, detail));
        same("", PlayersPage.because("  ", detail));
        same(Map.of(), detail);
        same(": griefing at spawn", PlayersPage.because("griefing\nat spawn", detail));
        same(Map.of("reason", "griefing at spawn"), detail);
    }

    /** The game is asked who is playing again right after a join, though it answered a moment before it. */
    private static void onlineAfterJoin(Path server) throws Exception {
        Path logs = server.resolve("logs");
        Files.createDirectories(logs);
        Path latest = logs.resolve("latest.log");
        Files.writeString(server.resolve("server.properties"), "level-name=world\n");
        Files.write(latest, List.of(at(1, "09:00:00.000") + LAUNCH, at(1, "09:01:00.000") + DONE), StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        Config config = new Config(server);
        Files.createDirectories(config.data);
        String[] answer = {"There are 0 of a max of 20 players online: "};
        try (ServerSocket listener = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            Thread console = Thread.ofVirtual().start(() -> listConsole(listener, answer));
            int port = listener.getLocalPort();
            Rcon rcon = new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right"));
            UpdateLock update = new UpdateLock(server);
            Control control = new Control(config, c -> "", new ActionNotes(config.data, log), update, () -> true);
            ServerState state = new ServerState(rcon, new ServerProperties(server), new Machine(server), control, log, update);
            same(0, state.online().count());
            answer[0] = "There are 1 of a max of 20 players online: Ana_Souza";
            same(0, state.online().count());
            Files.writeString(latest, at(1, "09:02:00.000") + MAIN + "Ana_Souza joined the game\n", StandardCharsets.UTF_8,
                java.nio.file.StandardOpenOption.APPEND);
            log.poll();
            same(List.of("Ana_Souza"), state.online().names());
            console.interrupt();
        }
    }

    /** A console that takes any login and answers every command with what {@code answer} holds. */
    private static void listConsole(ServerSocket listener, String[] answer) {
        byte[] buf = new byte[1460];
        while (!listener.isClosed()) {
            try (Socket s = listener.accept()) {
                InputStream in = s.getInputStream();
                int read;
                while ((read = in.read(buf, 0, buf.length)) >= 12) {
                    ByteBuffer b = ByteBuffer.wrap(buf, 4, 8).order(ByteOrder.LITTLE_ENDIAN);
                    int id = b.getInt();
                    int type = b.getInt();
                    packet(s.getOutputStream(), id, type == 3 ? 2 : 0, type == 3 ? "" : type == 2 ? answer[0] : "Unknown request c8");
                }
            } catch (IOException e) {
                // the client hung up: wait for the next
            }
        }
    }

    /** The same, while the dashboard follows latest.log: at midnight sessions go on; at a new run they end. */
    private static void liveRoll(Path server) throws IOException {
        Path logs = server.resolve("logs");
        Files.createDirectories(logs);
        Path latest = logs.resolve("latest.log");
        Files.write(latest, List.of(
            at(2, "22:00:00.000") + LAUNCH,
            at(2, "22:01:00.000") + DONE,
            at(2, "23:30:00.000") + MAIN + "Ana_Souza joined the game"), StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        List<Object> heard = java.util.Collections.synchronizedList(new ArrayList<>());
        log.listen(heard::add);
        // Midnight: the game archives the log and begins a shorter one.
        // (Each file is shorter than the one before, as a new file is when the dashboard next looks.)
        Files.write(latest, List.of(
            at(1, "00:00:01.000") + MAIN + "<Ana_Souza> hi there, it is midnight",
            at(1, "00:00:02.000") + MAIN + "<Ana_Souza> and the log has begun again",
            at(1, "00:00:03.000") + MAIN + "<Ana_Souza> but the server has not"), StandardCharsets.UTF_8);
        log.poll();
        same(List.of("chat", "chat", "chat", "joined", "started"), kinds(log.newest(100)));
        same(Map.of("Ana_Souza", millis(2, "23:30:00.000")), log.online());
        // A new run.
        Files.write(latest, List.of(at(1, "09:00:00.000") + LAUNCH), StandardCharsets.UTF_8);
        log.poll();
        same(List.of("stopped", "chat", "chat", "chat", "joined", "started"), kinds(log.newest(100)));
        yes(log.online().isEmpty(), "the new run has nobody online");
        yes(heard.stream().anyMatch(o -> o instanceof LogBook.Event e && e.kind().equals("stopped")), "the stop reached the page");
    }

    /**
     * Refusals keep the address of each attempt: a client without NeoForge is refused by its profile, with no
     * address, and the address is on its own "lost connection" line just before or after.
     */
    private static void refusalAddresses(Path server) throws IOException {
        Path logs = server.resolve("logs");
        Files.createDirectories(logs);
        String profile = "com.mojang.authlib.GameProfile@1a2b3c[id=0b0e9a6a-53b8-3ad5-9d0d-1b2a6e3f0c11,name=Tomasz_W,properties={}] lost connection: ";
        Files.write(logs.resolve("latest.log"), List.of(
            at(1, "09:00:00.000") + DONE,
            at(1, "10:00:00.000") + LOGIN + profile + NEOFORGE,
            at(1, "10:00:00.500") + LOGIN + "Tomasz_W (/198.51.100.9:5555) lost connection: Disconnected",
            at(1, "10:05:00.000") + LOGIN + "Tomasz_W (/198.51.100.10:5555) lost connection: Disconnected",
            at(1, "10:05:00.400") + LOGIN + profile + NEOFORGE,
            at(1, "10:10:00.000") + LOGIN + profile + NEOFORGE,
            at(1, "10:20:00.000") + LIST + "Kim_Lee[/[2001:db8:0:0:0:0:0:1]:5000] logged in with entity id 7 at (1.0, 64.0, 2.0)",
            at(1, "10:20:00.100") + MAIN + "Kim_Lee joined the game",
            at(1, "10:30:00.000") + LOGIN + "Wanderer (/192.0.2.50:4000) lost connection: Disconnected",
            at(1, "10:40:00.000") + LOGIN + "Ferret_99 (/198.51.100.2:1234) lost connection: You are not white-listed on this server!",
            at(1, "10:41:00.000") + LOGIN + "Ferret_99 (/198.51.100.3:1234) lost connection: You are not white-listed on this server!"),
            StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        List<LogBook.Event> events = log.newest(100);
        same(List.of("refused", "refused", "joined", "refused", "refused", "refused", "started"), kinds(events));
        same(null, events.get(3).detail().get("address"));
        same("198.51.100.10", events.get(4).detail().get("address"));
        same("198.51.100.9", events.get(5).detail().get("address"));
        same("2001:db8:0:0:0:0:0:1", events.get(2).detail().get("address"));

        Attempts attempts = log.attempts();
        Map<String, Object> tomasz = attempts.name("tomasz_w");
        same(3, tomasz.get("refusedCount"));
        List<String> from = new ArrayList<>();
        for (Object o : Json.array(tomasz.get("refused"))) from.add((String) Json.object(o).get("address"));
        same(java.util.Arrays.asList(null, "198.51.100.10", "198.51.100.9"), from);
        Map<String, Object> nine = attempts.address("198.51.100.9");
        same(1, nine.get("refused"));
        same("Tomasz_W", Json.object(Json.array(nine.get("names")).get(0)).get("name"));
        Map<String, Object> kim = attempts.name("Kim_Lee");
        same("2001:db8:0:0:0:0:0:1", Json.object(Json.array(kim.get("joinedFrom")).get(0)).get("address"));
        yes(attempts.joinedFrom("Kim_Lee", "2001:db8:0:0:0:0:0:1"), "Kim joined from there");
        // A login that ended without a refusal counts once nothing claims it.
        same(1, attempts.address("192.0.2.50").get("disconnected"));
        same(null, attempts.address("203.0.113.99"));
        Json.write(attempts.toJson(10));

        // Needs Attention: one item per name and reason, with every address.
        List<Map<String, Object>> needs = Attention.refusals(log.eventsSince(0), java.util.Set.of(), attempts);
        same(2, needs.size());
        Map<String, Object> neo = needs.get(0);
        same("Tomasz_W", neo.get("player"));
        same(3, neo.get("count"));
        List<String> addresses = new ArrayList<>();
        for (Object o : Json.array(neo.get("addresses"))) addresses.add((String) Json.object(o).get("address"));
        same(List.of("198.51.100.10", "198.51.100.9"), addresses);
        same(2, Json.array(needs.get(1).get("addresses")).size());
        yes(Attention.refusals(log.eventsSince(0), java.util.Set.of("ferret_99"), attempts).stream()
            .noneMatch(r -> r.get("player").equals("Ferret_99")), "a name on the whitelist now is no longer listed");
    }

    /**
     * A name that has joined before is flagged when it comes from an address it never joined from: its refusals,
     * its first join from there (not the joins after it), and a refusal whose address a later line gives. A name that
     * never joined is never flagged. "Needs Attention" lists the flagged attempts by name, without addresses banned
     * now, and the refusal items leave them out.
     */
    private static void newAddresses(Path server) throws IOException {
        Path logs = server.resolve("logs");
        Files.createDirectories(logs);
        String profile = "com.mojang.authlib.GameProfile@1a2b3c[id=5d2c1f40-4a1e-3c67-9e0f-6a7b8c9d0e1f,name=Kim_Lee,properties={}] lost connection: ";
        String whitelist = " lost connection: You are not white-listed on this server!";
        Files.write(logs.resolve("latest.log"), List.of(
            at(1, "09:00:00.000") + DONE,
            at(1, "09:05:00.000") + LIST + "Kim_Lee[/203.0.113.7:50000] logged in with entity id 1 at (1.0, 64.0, 2.0)",
            at(1, "09:05:00.100") + MAIN + "Kim_Lee joined the game",
            at(1, "09:30:00.000") + MAIN + "Kim_Lee left the game",
            at(1, "10:00:00.000") + LOGIN + "Kim_Lee (/198.51.100.9:5555)" + whitelist,
            at(1, "10:05:00.000") + LOGIN + "Tomasz_W (/198.51.100.9:5556)" + whitelist,
            at(1, "10:10:00.000") + LIST + "Kim_Lee[/198.51.100.9:5557] logged in with entity id 2 at (1.0, 64.0, 2.0)",
            at(1, "10:10:00.100") + MAIN + "Kim_Lee joined the game",
            at(1, "10:20:00.000") + MAIN + "Kim_Lee left the game",
            at(1, "10:30:00.000") + LIST + "Kim_Lee[/198.51.100.9:5558] logged in with entity id 3 at (1.0, 64.0, 2.0)",
            at(1, "10:30:00.100") + MAIN + "Kim_Lee joined the game",
            at(1, "10:40:00.000") + MAIN + "Kim_Lee left the game",
            at(1, "11:00:00.000") + LOGIN + profile + NEOFORGE,
            at(1, "11:00:00.500") + LOGIN + "Kim_Lee (/192.0.2.60:4000) lost connection: Disconnected",
            at(1, "11:10:00.000") + LOGIN + "Kim_Lee (/203.0.113.7:5559)" + whitelist),
            StandardCharsets.UTF_8);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        log.loadHistory();
        Attempts attempts = log.attempts();

        List<String> seen = new ArrayList<>();
        for (Attempts.Attempt a : attempts.list(null, null, 100)) {
            seen.add(a.name() + " " + a.address() + " " + a.outcome() + (a.newAddress() ? " new" : ""));
        }
        same(List.of(
            "Kim_Lee 203.0.113.7 refused",
            "Kim_Lee 192.0.2.60 refused new",
            "Kim_Lee 198.51.100.9 joined",
            "Kim_Lee 198.51.100.9 joined new",
            "Tomasz_W 198.51.100.9 refused",
            "Kim_Lee 198.51.100.9 refused new",
            "Kim_Lee 203.0.113.7 joined"), seen);
        same(3, attempts.list("kim_lee", "198.51.100.9", 100).size());
        same(1, attempts.list("Tomasz_W", null, 100).size());
        same(2, attempts.address("198.51.100.9").get("flagged"));
        same(3, attempts.name("Kim_Lee").get("flagged"));
        same(6, attempts.name("Kim_Lee").get("attempts"));
        same(0, attempts.name("Tomasz_W").get("flagged"));
        same(7, Json.array(attempts.toJson(100).get("attempts")).size());

        // Needs Attention: one item for the name, newest address first, with what became of the attempts.
        List<Map<String, Object>> items = Attention.newAddresses(attempts.flaggedSince(0), java.util.Set.of(),
            Map.of("kim_lee", "none"));
        same(1, items.size());
        Map<String, Object> kim = items.get(0);
        same("new-address", kim.get("kind"));
        same("Kim_Lee", kim.get("player"));
        same("none", kim.get("account"));
        same(3, kim.get("count"));
        same(1, kim.get("joins"));
        same(millis(1, "11:00:00.000"), kim.get("time"));
        same(List.of("whitelist", "neoforge"), kim.get("reasons"));
        List<String> from = new ArrayList<>();
        for (Object o : Json.array(kim.get("addresses"))) from.add(Json.object(o).get("address") + " " + Json.object(o).get("count"));
        same(List.of("192.0.2.60 1", "198.51.100.9 2"), from);
        // An address banned now is dealt with.
        List<Map<String, Object>> unbanned = Attention.newAddresses(attempts.flaggedSince(0),
            java.util.Set.of("198.51.100.9"), Map.of());
        same(1, unbanned.size());
        same(1, unbanned.get(0).get("count"));
        same(null, unbanned.get(0).get("account"));
        same(0, Attention.newAddresses(attempts.flaggedSince(millis(1, "11:00:00.001")), java.util.Set.of(), Map.of()).size());

        // The refusal items leave out what the new-address item has: Kim_Lee's refusal without NeoForge.
        List<String> refused = new ArrayList<>();
        for (Map<String, Object> r : Attention.refusals(log.eventsSince(0), java.util.Set.of(), attempts)) {
            refused.add(r.get("player") + " " + r.get("why") + " " + r.get("count"));
        }
        same(List.of("Tomasz_W whitelist 1", "Kim_Lee whitelist 1"), refused);
    }

    /**
     * The ban lists as the game writes them, newest first, with their dates read; each name's profile from the
     * game's lists; and bans by address, which send only an address to the game, never a name.
     */
    private static void bans(Path server) throws Exception {
        Files.createDirectories(server);
        String offline = Players.offlineUuid("Tomasz_W").toString();
        String microsoft = "4f8c2a1e-9b7d-4e3f-8a6b-1c2d3e4f5a6b";
        Files.writeString(server.resolve("banned-players.json"), """
            [
              {"uuid": "%s", "name": "Tomasz_W", "created": "2026-12-01 10:00:00 +0000", "source": "Server",
               "expires": "forever", "reason": "Banned by an operator."},
              {"uuid": "%s", "name": "Kim_Lee", "created": "2026-12-03 18:30:00 +0100", "source": "Rcon",
               "expires": "2026-12-31 18:00:00 +0000", "reason": "Griefing"}
            ]
            """.formatted(offline, microsoft));
        Files.writeString(server.resolve("banned-ips.json"), """
            [
              {"ip": "198.51.100.9", "created": "2026-12-04 21:17:00 +0000", "source": "Rcon", "expires": "forever",
               "reason": "Banned by an operator."},
              {"ip": "192.0.2.60", "created": "not a date", "source": "Server", "expires": "forever", "reason": "Scans"}
            ]
            """);
        Files.writeString(server.resolve("whitelist.json"), "[{\"uuid\": \"" + offline + "\", \"name\": \"Tomasz_W\"}]");
        Files.writeString(server.resolve("usercache.json"), "[{\"uuid\": \"" + microsoft + "\", \"name\": \"Tomasz_W\"},"
            + " {\"uuid\": \"" + microsoft + "\", \"name\": \"Kim_Lee\"}]");

        List<String> sent = java.util.Collections.synchronizedList(new ArrayList<>());
        try (ServerSocket listener = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            Thread console = Thread.ofVirtual().start(() -> banConsole(listener, sent));
            int port = listener.getLocalPort();
            Players players = new Players(server, () -> server.resolve("world"), new Rcon(() -> new Rcon.Login("127.0.0.1", port, "right")));

            Map<String, Object> bans = players.bans();
            List<Object> people = Json.array(bans.get("players"));
            same(2, people.size());
            Map<String, Object> kim = Json.object(people.get(0));
            same("Kim_Lee", kim.get("name"));
            same("microsoft", kim.get("account"));
            same("Rcon", kim.get("source"));
            same("Griefing", kim.get("reason"));
            same(LocalDateTime.of(2026, 12, 3, 17, 30).toInstant(ZoneOffset.UTC).toEpochMilli(), kim.get("created"));
            same(LocalDateTime.of(2026, 12, 31, 18, 0).toInstant(ZoneOffset.UTC).toEpochMilli(), kim.get("expires"));
            Map<String, Object> tomasz = Json.object(people.get(1));
            same("none", tomasz.get("account"));
            same(null, tomasz.get("expires"));
            List<Object> ips = Json.array(bans.get("addresses"));
            same("198.51.100.9", Json.object(ips.get(0)).get("address"));
            same(LocalDateTime.of(2026, 12, 4, 21, 17).toInstant(ZoneOffset.UTC).toEpochMilli(), Json.object(ips.get(0)).get("created"));
            same(null, Json.object(ips.get(1)).get("created"));
            same(java.util.Set.of("198.51.100.9", "192.0.2.60"), players.bannedAddressSet());
            Json.write(bans);

            // The whitelist's profile wins over the name cache's.
            same("none", players.accountsByName().get("tomasz_w"));
            same("microsoft", players.accountsByName().get("kim_lee"));
            same(null, players.accountsByName().get("ferret_99"));

            // Bans by address.
            Players.Done done = players.address("203.0.113.7", "ban", "scanning\nagain", true);
            same("address.banned", done.code());
            same("203.0.113.7", done.name());
            same("Banned IP 203.0.113.7: scanning again", done.answer());
            refused(() -> players.address("198.51.100.9", "ban", null, true), "address.alreadyBanned");
            same("address.pardoned", players.address("198.51.100.9", "pardon", null, true).code());
            same("address.pardoned", players.address("2001:db8:0:0:0:0:0:1", "pardon", null, true).code());
            refused(() -> players.address("192.0.2.1", "pardon", null, true), "address.notBanned");
            refused(() -> players.address("Tomasz_W", "ban", null, true), "address.invalid");
            refused(() -> players.address("Tomasz_W", "pardon", null, true), "address.invalid");
            refused(() -> players.address("2001:db8::1", "ban", null, true), "address.ipv6");
            refused(() -> players.address("203.0.113.8", "ban", null, false), "server.stopped");
            refused(() -> players.address("203.0.113.8", "kick", null, true), "action.unknown");
            same(List.of("ban-ip 203.0.113.7 scanning again", "ban-ip 198.51.100.9", "pardon-ip 198.51.100.9",
                "pardon-ip 2001:db8:0:0:0:0:0:1", "pardon-ip 192.0.2.1"), new ArrayList<>(sent));
            console.interrupt();
        }

        yes(Players.isIpv4("203.0.113.7"), "an IPv4 address");
        yes(Players.isIpv4("0.0.0.0"), "zeros");
        yes(!Players.isIpv4("203.0.113.07"), "a leading zero, which the game refuses");
        yes(!Players.isIpv4("256.1.1.1"), "a part over 255");
        yes(!Players.isIpv4("203.0.113"), "three parts");
        yes(!Players.isIpv4("Tomasz_W"), "a name");
        yes(Players.isAddress("2001:db8::1"), "a short IPv6 address");
        yes(Players.isAddress("2001:db8:0:0:0:0:0:1"), "a long IPv6 address");
        yes(!Players.isAddress("2001:db8::1::2"), "two gaps");
        yes(!Players.isAddress(".:"), "dots and a colon");
        yes(!Players.isAddress("server.test"), "a host name");
        yes(!Players.isAddress("Tomasz_W"), "a name");
    }

    interface Throwing {
        void run() throws Exception;
    }

    private static void refused(Throwing body, String code) throws Exception {
        try {
            body.run();
            throw new AssertionError("not refused: wanted " + code);
        } catch (RequestError e) {
            same(code, e.problem().code());
        }
    }

    /** A console that answers ban-ip and pardon-ip as the game does, and keeps every command it gets. */
    private static void banConsole(ServerSocket listener, List<String> sent) {
        byte[] buf = new byte[1460];
        java.util.Set<String> banned = new java.util.HashSet<>(List.of("198.51.100.9", "2001:db8:0:0:0:0:0:1"));
        while (!listener.isClosed()) {
            try (Socket s = listener.accept()) {
                InputStream in = s.getInputStream();
                OutputStream out = s.getOutputStream();
                while (true) {
                    int read = in.read(buf, 0, buf.length);
                    if (read < 14) break;
                    ByteBuffer b = ByteBuffer.wrap(buf, 0, read).order(ByteOrder.LITTLE_ENDIAN);
                    int length = b.getInt();
                    int id = b.getInt();
                    int type = b.getInt();
                    String body = new String(buf, 12, length - 10, StandardCharsets.UTF_8);
                    if (type == 3) {
                        packet(out, id, 2, "");
                        continue;
                    }
                    if (type != 2) {
                        // The client's end-of-answer marker.
                        packet(out, id, 0, "Unknown request c8");
                        continue;
                    }
                    sent.add(body);
                    String[] w = body.split(" ", 3);
                    String answer;
                    if (w[0].equals("ban-ip")) {
                        answer = banned.add(w[1]) ? "Banned IP " + w[1] + ": " + (w.length > 2 ? w[2] : "Banned by an operator.")
                            : "Nothing changed. That IP is already banned";
                    } else if (w[0].equals("pardon-ip")) {
                        answer = banned.remove(w[1]) ? "Unbanned IP " + w[1] : "Nothing changed. That IP isn't banned";
                    } else {
                        answer = "Unknown or incomplete command";
                    }
                    packet(out, id, 0, answer);
                }
            } catch (IOException e) {
                // the client hung up: wait for the next
            }
        }
    }

    /**
     * The quest book's titles: English from en_us, and a language's own where its locale's file has them, key by key.
     * A language the book has no file for, and English itself, get English.
     */
    private static void questTitles(Path server) throws IOException {
        Path quests = server.resolve("config").resolve("ftbquests").resolve("quests");
        Files.createDirectories(quests.resolve("chapters"));
        Files.createDirectories(quests.resolve("lang"));
        Files.writeString(quests.resolve("chapter_groups.snbt"), "{ chapter_groups: [ { id: \"1A00000000000001\" } ] }\n");
        Files.writeString(quests.resolve("chapters").resolve("first.snbt"), """
            { id: "0C00000000000001", group: "1A00000000000001", order_index: 0, filename: "first",
              quests: [ { id: "0D00000000000001" } { id: "0D00000000000002" } ] }
            """);
        Files.writeString(quests.resolve("chapters").resolve("space.snbt"), """
            { id: "0C00000000000002", group: "1A00000000000001", order_index: 1, filename: "space",
              quests: [ { id: "0D00000000000003" } ] }
            """);
        Files.writeString(quests.resolve("lang").resolve("en_us.snbt"), """
            {
            \t"chapter.0C00000000000001.title": "Getting started"
            \t"chapter.0C00000000000002.title": "Space"
            \t"chapter_group.1A00000000000001.title": "Basics"
            \t"quest.0D00000000000001.title": "A first tool"
            \t"quest.0D00000000000001.quest_desc": ["Line one", "Line two"]
            }
            """);
        Files.writeString(quests.resolve("lang").resolve("de_de.snbt"), """
            {
            \t"chapter.0C00000000000001.title": "Erste Schritte"
            \t"chapter_group.1A00000000000001.title": "Grundlagen"
            \t"quest.0D00000000000001.title": "Ein erstes Werkzeug"
            }
            """);
        Files.writeString(quests.resolve("lang").resolve("zh_cn.snbt"), "{ \"chapter.0C00000000000002.title\": \"太空\" }\n");
        Quests q = new Quests(server, () -> server.resolve("world"));

        same(List.of("Erste Schritte/Grundlagen", "Space/Grundlagen"), titles(q.summary(Map.of(), "de")));
        same(List.of("Getting started/Basics", "太空/Basics"), titles(q.summary(Map.of(), "zh-Hans")));
        same(List.of("Getting started/Basics", "Space/Basics"), titles(q.summary(Map.of(), "pt-BR")));
        same(List.of("Getting started/Basics", "Space/Basics"), titles(q.summary(Map.of(), "en")));
        same(List.of("Getting started/Basics", "Space/Basics"), titles(q.summary(Map.of())));
        same(3, q.summary(Map.of(), "de").get("total"));
        same("Ein erstes Werkzeug", q.lang("de_de").get("quest.0D00000000000001.title"));
        same(null, q.lang("de_de").get("quest.0D00000000000001.quest_desc"));

        same("de_de", Quests.locale("de"));
        same("pt_br", Quests.locale("pt-BR"));
        same("zh_cn", Quests.locale("zh-Hans"));
        same("es_es", Quests.locale("es"));
        same("en_us", Quests.locale("en"));
        same("en_us", Quests.locale("xx"));
        same("en_us", Quests.locale(null));
    }

    private static List<String> titles(Map<String, Object> summary) {
        List<String> out = new ArrayList<>();
        for (Object c : Json.array(summary.get("chapters"))) out.add(Json.object(c).get("title") + "/" + Json.object(c).get("group"));
        return out;
    }

    /** Paging through the logbook never skips events that happened at the same moment. */
    private static void paging(Path server) {
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        List<LogBook.Event> past = new ArrayList<>();
        for (int i = 0; i < 5; i++) past.add(new LogBook.Event(0, 1000, LogBook.DASHBOARD, null, "a" + i, Map.of()));
        for (int i = 0; i < 2; i++) past.add(new LogBook.Event(0, 2000, LogBook.DASHBOARD, null, "b" + i, Map.of()));
        log.addPast(past);
        java.util.Set<String> seen = new java.util.HashSet<>();
        List<LogBook.Event> page = log.newest(3);
        int pages = 0;
        while (!page.isEmpty() && pages++ < 10) {
            for (LogBook.Event e : page) yes(seen.add(e.text()), "seen twice: " + e.text());
            LogBook.Event oldest = page.get(page.size() - 1);
            page = log.eventsBefore(oldest.time(), oldest.seq(), 3);
        }
        same(7, seen.size());
        // An event the dashboard no longer keeps: by time, then.
        same(5, log.eventsBefore(2000, 999_999, 10).size());
    }

    private static void addresses() {
        same("203.0.113.7", Net.withoutPort("/203.0.113.7:51234"));
        same("203.0.113.7", Net.withoutPort("203.0.113.7"));
        same("2001:db8:0:0:0:0:0:1", Net.withoutPort("/[2001:db8:0:0:0:0:0:1]:51234"));
        same("2001:db8::1", Net.withoutPort("2001:db8::1"));
        same(null, Net.withoutPort(null));
        same(null, Net.withoutPort(" "));
    }

    /** server.properties is read as the game reads it: UTF-8, or ISO-8859-1 when it isn't valid UTF-8. */
    private static void serverProperties(Path folder) throws IOException {
        Files.createDirectories(folder);
        Path file = folder.resolve("server.properties");
        Files.write(file, "motd=Café Nord\nlevel-name=../elsewhere\n".getBytes(StandardCharsets.UTF_8));
        same("Café Nord", ServerProperties.read(file).getProperty("motd"));
        Files.write(file, "motd=Café Nord\n".getBytes(StandardCharsets.ISO_8859_1));
        same("Café Nord", ServerProperties.read(file).getProperty("motd"));
        Files.write(file, "motd=Caf\\u00e9 Nord\n".getBytes(StandardCharsets.US_ASCII));
        same("Café Nord", ServerProperties.read(file).getProperty("motd"));
        Files.write(file, "level-name=../elsewhere\n".getBytes(StandardCharsets.US_ASCII));
        same("world", new ServerProperties(folder).worldName());
        same(0, ServerProperties.read(folder.resolve("missing")).size());
    }

    private static void smallFixes(Path folder) throws IOException {
        Files.createDirectories(folder);
        Path meminfo = folder.resolve("meminfo");
        Files.writeString(meminfo, "MemTotal:       16000000 kB\nMemFree:          100000 kB\nMemAvailable:    8000000 kB\n");
        same(8000000L * 1024, Machine.memAvailable(meminfo));
        same(-1L, Machine.memAvailable(folder.resolve("none")));
        same(LocalDateTime.of(2026, 12, 31, 18, 0).toInstant(ZoneOffset.UTC).toEpochMilli(),
            Players.banEnd("2026-12-31 18:00:00 +0000"));
        same(null, Players.banEnd("forever"));
        same(null, Players.banEnd("soon"));
        same("Mars Orbit", Players.placeName("northstar:mars_orbit"));
    }

    /** The updater's lock: nothing starts, stops or backs up while it holds it, and a stale one doesn't count. */
    private static void updateLock(Path server) throws IOException {
        Files.createDirectories(server);
        UpdateLock lock = new UpdateLock(server);
        yes(!lock.running(), "no lock, no update");
        Path folder = server.resolve("cosmiocraft").resolve("lock");
        Files.createDirectories(folder);
        yes(lock.running(), "a lock without a pid counts while it is new");
        Files.writeString(folder.resolve("pid"), ProcessHandle.current().pid() + "\n");
        yes(lock.running(), "a lock whose process runs");
        try {
            lock.refuse();
            throw new AssertionError("an action went ahead during an update");
        } catch (RequestError e) {
            same("update.running", e.problem().code());
        }
        long gone = 4_000_000_000L;
        while (ProcessHandle.of(gone).isPresent()) gone++;
        Files.writeString(folder.resolve("pid"), gone + "\n");
        yes(!lock.running(), "a lock whose process has gone is stale");

        // After a power cut another program has the updater's number: the mark under the number tells them apart.
        long me = ProcessHandle.current().pid();
        String mark = UpdateLock.mark(ProcessHandle.current());
        yes(mark != null && mark.matches("(boot|start):\\S+"), "this process has a mark: " + mark);
        same(mark, UpdateLock.mark(ProcessHandle.current()));
        Files.writeString(folder.resolve("pid"), me + "\n" + mark + "\n");
        yes(lock.running(), "a lock with this process's number and mark");
        String other = mark.startsWith("boot:") ? "boot:00000000-0000-0000-0000-000000000000:1" : "start:1";
        Files.writeString(folder.resolve("pid"), me + "\n" + other + "\n");
        yes(!lock.running(), "a lock with this process's number and another process's mark is stale");
        same(UpdateLock.Taken.TAKEN_OVER, lock.take());
        List<String> written = Files.readAllLines(folder.resolve("pid"));
        same(List.of(String.valueOf(me), mark), written);
        same(me, lock.holder());
        yes(lock.running(), "the lock is this process's now");
        same(UpdateLock.Taken.BUSY, new UpdateLock(server).take());
        // A mark of a kind this system doesn't have says nothing: the number decides, as for a script's lock.
        Files.writeString(folder.resolve("pid"), me + "\n" + (mark.startsWith("boot:") ? "start:1" : "boot:x:1") + "\n");
        yes(lock.running(), "a mark of another kind leaves the number to decide");
        lock.drop();
        yes(!lock.running(), "dropped");
    }

    /** The action log keeps its recent lines, in order, and drops old and damaged ones; a file with nothing to drop stays. */
    private static void actionLog(Path folder) throws IOException {
        Files.createDirectories(folder);
        Path file = folder.resolve("actions.tsv");
        String recent = "2000\t\t{\"what\":\"signIn\"}\tSigned in from 203.0.113.7\n";
        String later = "3000\tAlex\t{\"what\":\"kick\"}\tKicked Alex\n";
        Files.writeString(file, "1000\t\t{\"what\":\"signInFailed\"}\tWrong password\nnot a line\n"
            + "2500\t\t{damaged\tA line whose detail is cut off\n" + recent + later);
        ActionNotes.prune(file, 1500);
        same(recent + later, Files.readString(file));
        ActionNotes.prune(file, 1500);
        same(recent + later, Files.readString(file));
        same(2, ActionNotes.read(file, 0).size());
        yes(!Files.exists(folder.resolve("actions.tsv.new")), "no temporary file is left");
    }

    /**
     * A restart without systemd waits until the old game has exited before it starts the new one, and is recorded
     * with the address it came from.
     */
    private static void controlRestart(Path server) throws Exception {
        Files.createDirectories(server.resolve("cosmiocraft"));
        Files.writeString(server.resolve("server.properties"), "level-name=world\n");
        Files.writeString(server.resolve("cosmiocraft").resolve("settings.conf"),
            "WARN_SECONDS=0\nSTART_COMMAND=echo started> started.txt\n");
        Config config = new Config(server);
        Files.createDirectories(config.data);
        LogBook log = new LogBook(server, ZoneId.of("UTC"));
        ActionNotes notes = new ActionNotes(config.data, log);
        List<String> commands = java.util.Collections.synchronizedList(new ArrayList<>());
        int[] checks = {0};
        boolean[] overlap = {false};
        Control control = new Control(config, c -> {
            commands.add(c);
            return "";
        }, notes, new UpdateLock(server), () -> {
            if (Files.exists(server.resolve("started.txt"))) overlap[0] = true;
            return ++checks[0] < 3;
        });
        control.begin("restart", true, null, "203.0.113.7");
        for (int i = 0; i < 100 && control.status().containsKey("doing"); i++) Thread.sleep(100);
        yes(!control.status().containsKey("doing"), "the restart finished: " + control.status());
        same(List.of("stop"), commands);
        yes(!overlap[0], "the new game started only after the old one had exited");
        same(3, checks[0]);
        for (int i = 0; i < 50 && !Files.exists(server.resolve("started.txt")); i++) Thread.sleep(100);
        yes(Files.exists(server.resolve("started.txt")), "the start command ran");
        List<LogBook.Event> saved = ActionNotes.read(config.data.resolve("actions.tsv"), 0);
        same(1, saved.size());
        same("restarted", saved.get(0).detail().get("what"));
        same("203.0.113.7", saved.get(0).detail().get("from"));

        Files.createDirectories(server.resolve("cosmiocraft").resolve("lock"));
        try {
            control.begin("start", false, null, null);
            throw new AssertionError("a start went ahead during an update");
        } catch (RequestError e) {
            same("update.running", e.problem().code());
        }
    }

    private static void dismissed(Path data) throws Exception {
        long now = System.currentTimeMillis();
        java.util.function.LongFunction<List<Map<String, Object>>> items = time -> new ArrayList<>(List.of(
            new LinkedHashMap<String, Object>(Map.of("kind", "new-address", "player", "Alpha", "time", time)),
            new LinkedHashMap<String, Object>(Map.of("kind", "refused", "player", "Alpha", "why", "mods", "time", now)),
            new LinkedHashMap<String, Object>(Map.of("kind", "maintenance"))));
        Dismissed d = new Dismissed(data);
        List<Map<String, Object>> shown = d.filter(items.apply(now - 5_000));
        same(3, shown.size());
        same("new-address/Alpha", shown.get(0).get("dismiss"));
        same("refused/Alpha/mods", shown.get(1).get("dismiss"));
        yes(!shown.get(2).containsKey("dismiss"), "a state can't be dismissed");
        d.dismiss("new-address/Alpha", shown);
        same(2, d.filter(items.apply(now - 5_000)).size());
        same(3, d.filter(items.apply(now)).size());
        same(2, new Dismissed(data).filter(items.apply(now - 5_000)).size());
        try {
            d.dismiss("crash/none.txt", shown);
            throw new AssertionError("dismissed an item that isn't listed");
        } catch (RequestError e) {
            same("attention.gone", e.problem().code());
        }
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

    /** The figures of a process come from /proc, ps or tasklist; on Windows the open log tells that the game is there. */
    private static void process(Path folder) throws IOException {
        Files.createDirectories(folder.resolve("logs"));
        Machine machine = new Machine(folder);
        long own = ProcessHandle.current().pid();
        long memory = machine.serverMemory(own);
        yes(memory > 10L << 20 && memory < 64L << 30, "its own memory, " + memory);
        yes(machine.serverCpu(own) < 0, "no share of the processor from one reading");
        double share = machine.serverCpu(own);
        yes(share >= 0 && share <= 1, "a share of the processor from two, " + share);
        same(1_234_567L, Machine.tasklistMemory("\r\n\"java.exe\",\"42\",\"Console\",\"1\",\"1.234.567 KB\"\r\n", "42"));
        same(0L, Machine.tasklistMemory("INFO: No tasks are running which match the specified criteria.\r\n", "42"));

        yes(!machine.serverUp(), "no server without a log");
        if (!Machine.WINDOWS) return;
        Path log = folder.resolve("logs").resolve("latest.log");
        try (OutputStream out = Files.newOutputStream(log)) {
            out.write(1);
            yes(machine.serverUp(), "the log is open for writing");
        }
        yes(!machine.serverUp(), "the log is closed");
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
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world");
        Files.createDirectories(config.worldBackups);
        Files.writeString(config.worldBackups.resolve("world-2020-01-01-0000.tar.gz"), "old");
        Files.writeString(config.worldBackups.resolve("world-2020-01-02-0000.tar.gz"), "old");
        Files.writeString(config.worldBackups.resolve("notes.txt"), "not a backup");
        // A backup killed part-way left its .part file; another dashboard sharing the folder writes one now.
        Path killed = config.worldBackups.resolve("world-2020-01-03-0000.tar.gz.part");
        Files.writeString(killed, "half");
        Files.setLastModifiedTime(killed, java.nio.file.attribute.FileTime.fromMillis(System.currentTimeMillis() - 2 * 3_600_000L));
        Path writing = config.worldBackups.resolve("world-2020-01-04-0000.tar.gz.part");
        Files.writeString(writing, "at work");

        List<String> commands = new ArrayList<>();
        Backups.Backup b = backups.make(c -> {
            commands.add(c);
            return c.startsWith("save-all") ? "Saved the game" : "";
        }, true);
        same(List.of("save-off", "save-all flush", "save-on"), commands);
        privateFile(b.path());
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
        yes(!left.contains(killed.getFileName().toString()), "a killed backup's .part file went: " + left);
        yes(left.contains(writing.getFileName().toString()), "a .part file at work stays: " + left);
        same(b.time(), backups.newestWorldBackup());
        same(null, backups.lastError());

        // Any answer may get lost, the one to save-off too: the game's saving is turned on again, with more than one try.
        Files.delete(b.path());
        commands.clear();
        try {
            backups.make(c -> {
                commands.add(c);
                throw new IOException("the console went away");
            }, true);
            throw new AssertionError("a backup without a save went ahead");
        } catch (IOException expected) {
            yes(backups.lastError() != null, "the failure is remembered");
        }
        same(List.of("save-off", "save-on", "save-on", "save-on"), commands);

        // An error nobody foresaw is remembered like any other: unrecorded, the schedule tried again every minute.
        try {
            backups.make(c -> {
                throw new IllegalStateException("not foreseen");
            }, true);
            throw new AssertionError("a backup went ahead after an unexpected error");
        } catch (IOException expected) {
            yes(backups.lastError() != null && backups.lastError().getMessage().contains("not foreseen"),
                "the unexpected failure is remembered: " + backups.lastError());
        }
        yes(backups.claim(), "the claim is free after an unexpected error");
        backups.release();

        // A world file dated before 1970 (a clock that was wrong) is backed up like any other.
        Files.setLastModifiedTime(world.resolve("level.dat"), java.nio.file.attribute.FileTime.fromMillis(-86_400_000L));
        Backups.Backup old = backups.make(c -> c.startsWith("save-all") ? "Saved the game" : "", true);
        yes(tarNames(old.path()).contains("world/level.dat"), "the old file is in the backup");
        same(null, backups.lastError());
    }

    /** Where files have permissions: one only its owner can read. */
    static void privateFile(Path file) throws IOException {
        if (!Files.getFileStore(file).supportsFileAttributeView("posix")) return;
        same("rw-------", java.nio.file.attribute.PosixFilePermissions.toString(Files.getPosixFilePermissions(file)));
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

    private static void auth(Path data) throws Exception {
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

        // The password command runs as its own process (here another Auth) while the dashboard runs: the password it
        // sets ends the running dashboard's sessions, and sessions that dashboard wrote back before it noticed don't
        // come back at its next start.
        String kept = auth.open("192.0.2.9");
        String writtenBack = Files.readString(data.resolve("sessions"));
        new Auth(data).setPassword("a third long password".toCharArray());
        yes(!auth.valid(kept), "a password set by the password command ends the running dashboard's sessions");
        Files.writeString(data.resolve("sessions"), writtenBack);
        yes(!new Auth(data).valid(kept), "sessions under the old password don't come back");

        // Signing in, with a cheap hash so the test is quick (the iterations are read from the file).
        quickPassword(data, "right password here");
        same(Auth.Outcome.WRONG, auth.signIn("192.0.2.1", "wrong".toCharArray()).outcome());
        same(Auth.Outcome.OK, auth.signIn("192.0.2.1", "right password here".toCharArray()).outcome());
        for (int i = 0; i < 4; i++) same(Auth.Outcome.WRONG, auth.signIn("192.0.2.1", "wrong".toCharArray()).outcome());
        same(Auth.Outcome.LOCKED, auth.signIn("192.0.2.1", "wrong".toCharArray()).outcome());
        Auth.SignIn waiting = auth.signIn("192.0.2.1", "right password here".toCharArray());
        same(Auth.Outcome.WAIT, waiting.outcome());
        yes(waiting.waitMs() > 0, "the wait has a length");
        same(Auth.Outcome.OK, auth.signIn("192.0.2.2", "right password here".toCharArray()).outcome());
        same(Auth.Outcome.WRONG, auth.signIn("192.0.2.3", null).outcome());

        // IPv6: a device can take any address in its /64 network, so the network counts as one address.
        same(Auth.who("2001:db8:0:1::5"), Auth.who("2001:db8:0:1:ffff::9"));
        yes(!Auth.who("2001:db8:0:1::5").equals(Auth.who("2001:db8:0:2::5")), "another network counts apart");
        same(Auth.who("2001:db8::1"), Auth.who(Auth.who("2001:db8::1")));
        same("192.0.2.1", Auth.who("192.0.2.1"));
        Auth six = new Auth(data);
        for (int i = 1; i <= 5; i++) six.signIn("2001:db8:0:7::" + i, null);
        same(Auth.Outcome.WAIT, six.signIn("2001:db8:0:7::99", "right password here".toCharArray()).outcome());
        same(Auth.Outcome.OK, six.signIn("2001:db8:0:8::1", "right password here".toCharArray()).outcome());

        // Past fifty wrong passwords in an hour from all addresses together, every address waits.
        Auth many = new Auth(data);
        for (int i = 0; i < 50; i++) same(Auth.Outcome.WRONG, many.signIn("203.0.113." + i, null).outcome());
        same(Auth.Outcome.WAIT, many.signIn("203.0.113.200", "right password here".toCharArray()).outcome());
    }

    /** Twenty wrong passwords at once from one address: no more than five are checked before the wait begins. */
    private static void signInRace(Path data) throws Exception {
        Files.createDirectories(data);
        quickPassword(data, "right password here");
        Auth auth = new Auth(data);
        List<Auth.Outcome> outcomes = java.util.Collections.synchronizedList(new ArrayList<>());
        java.util.concurrent.CountDownLatch go = new java.util.concurrent.CountDownLatch(1);
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            threads.add(Thread.ofPlatform().start(() -> {
                try {
                    go.await();
                } catch (InterruptedException e) {
                    return;
                }
                outcomes.add(auth.signIn("198.51.100.4", "wrong guess".toCharArray()).outcome());
            }));
        }
        go.countDown();
        for (Thread t : threads) t.join();
        long checked = outcomes.stream().filter(o -> o == Auth.Outcome.WRONG || o == Auth.Outcome.LOCKED).count();
        yes(checked <= 5, "at most five passwords checked: " + outcomes);
        yes(outcomes.stream().filter(o -> o == Auth.Outcome.LOCKED).count() <= 1, "one lockout: " + outcomes);
        same(20, outcomes.size());
        // The rest were turned away without a check.
        yes(outcomes.stream().allMatch(o -> o != Auth.Outcome.OK), "no wrong password got in");
    }

    /**
     * The page's password form: the current password is checked as a sign-in from that address is, and the new one
     * ends every session but the one that set it.
     */
    private static void passwordChange(Path data) throws Exception {
        Files.createDirectories(data);
        quickPassword(data, "the current password");
        Auth auth = new Auth(data);
        String mine = auth.open("192.0.2.10");
        String phone = auth.open("192.0.2.20");
        String tablet = auth.open("192.0.2.30");
        char[] current = "the current password".toCharArray();
        char[] next = "a new long password".toCharArray();

        refused(() -> auth.change("192.0.2.10", current, "too short".toCharArray(), mine), "password.short");
        refused(() -> auth.change("192.0.2.10", current, null, mine), "password.short");
        refused(() -> auth.change("192.0.2.10", current, current, mine), "password.same");

        // A wrong current password changes nothing, and counts as a wrong sign-in from that address does.
        for (int i = 0; i < 4; i++) {
            Auth.Change wrong = auth.change("192.0.2.10", "a wrong guess".toCharArray(), next, mine);
            same(Auth.Outcome.WRONG, wrong.signIn().outcome());
        }
        same(Auth.Outcome.LOCKED, auth.change("192.0.2.10", null, next, mine).signIn().outcome());
        Auth.Change waiting = auth.change("192.0.2.10", current, next, mine);
        same(Auth.Outcome.WAIT, waiting.signIn().outcome());
        yes(waiting.signIn().waitMs() > 0, "the wait is given");
        same(Auth.Outcome.WAIT, auth.signIn("192.0.2.10", current).outcome());
        yes(auth.check(current) && !auth.check(next), "the password is unchanged");
        yes(auth.valid(mine) && auth.valid(phone) && auth.valid(tablet), "and no session ended");

        // With the right one, from an address that need not wait: the others end, this one stays.
        Auth.Change changed = auth.change("192.0.2.11", current, next, mine);
        same(Auth.Outcome.OK, changed.signIn().outcome());
        same(2, changed.ended());
        yes(auth.check(next) && !auth.check(current), "the new password is the password");
        yes(Math.abs(auth.passwordSet() - System.currentTimeMillis()) < 60_000, "and the page can say since when");
        yes(!Files.readString(data.resolve("password")).contains("a new long password"), "only a hash is kept");
        yes(auth.valid(mine), "the session that changed it stays");
        yes(!auth.valid(phone) && !auth.valid(tablet), "the others end");
        // The kept session belongs to the new password: the dashboard's next start keeps it too.
        Auth restarted = new Auth(data);
        yes(restarted.valid(mine), "the kept session survives a restart");
        yes(!restarted.valid(phone), "an ended one doesn't come back");
    }

    private static void quickPassword(Path data, String password) throws Exception {
        byte[] salt = "0123456789abcdef".getBytes(StandardCharsets.US_ASCII);
        Files.writeString(data.resolve("password"), "pbkdf2-sha256$1000$" + java.util.Base64.getEncoder().encodeToString(salt)
            + "$" + Auth.hash(password.toCharArray(), salt, 1000) + "\n");
    }

    /** A change must carry the page's header and come from the same site. */
    private static void serviceRestarts() {
        same(4, Control.restartsFrom("4\n"));
        same(0, Control.restartsFrom("0\n"));
        same(12, Control.restartsFrom("  12  \nsomething after it\n"));
        // No systemd, a unit it doesn't know, or a refusal: no restarts known, so nothing is said about them.
        same(0, Control.restartsFrom(""));
        same(0, Control.restartsFrom("Failed to get properties: Access denied"));
        same(0, Control.restartsFrom("-3"));
        yes(Control.GAVE_UP_RESTARTS < 5, "fewer than the five starts install.sh's start limit allows");
    }

    private static void sameSite() {
        com.sun.net.httpserver.Headers h = new com.sun.net.httpserver.Headers();
        h.add("X-Dashboard", "1");
        h.add("Sec-Fetch-Site", "same-origin");
        h.add("Origin", "https://dashboard.test:8443");
        h.add("Host", "dashboard.test:8443");
        yes(Web.sameSite(h), "the page's own request");
        com.sun.net.httpserver.Headers noHeader = new com.sun.net.httpserver.Headers();
        noHeader.putAll(h);
        noHeader.remove("X-Dashboard");
        yes(!Web.sameSite(noHeader), "without the page's header");
        com.sun.net.httpserver.Headers cross = new com.sun.net.httpserver.Headers();
        cross.putAll(h);
        cross.set("Sec-Fetch-Site", "cross-site");
        yes(!Web.sameSite(cross), "from another site");
        com.sun.net.httpserver.Headers origin = new com.sun.net.httpserver.Headers();
        origin.putAll(h);
        origin.set("Origin", "https://elsewhere.test");
        yes(!Web.sameSite(origin), "from another origin");
        com.sun.net.httpserver.Headers old = new com.sun.net.httpserver.Headers();
        old.add("X-Dashboard", "1");
        yes(Web.sameSite(old), "a browser that sends neither Origin nor Sec-Fetch-Site, with the header");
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
