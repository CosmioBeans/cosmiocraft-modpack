package cosmiocraft.dashboard;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;
import java.util.zip.GZIPOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** The World page's tests: level.dat, labels of backups, keep marks, restores and new worlds, Chunky's lines. */
final class WorldTests {
    private WorldTests() {}

    private static final String SEED = "-4172144997902289642";

    static void same(Object want, Object got) {
        if (!Objects.equals(want, got)) throw new AssertionError("wanted <" + want + ">, got <" + got + ">");
    }

    static void yes(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }

    // ---- small NBT, tar and zip writers -------------------------------------------------------------------------

    /** A level.dat as the game writes it: gzipped NBT, root compound with Data. */
    static byte[] levelDat(String name, long seed, int x, int y, int z, long time, Map<String, String> rules) throws IOException {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("LevelName", name);
        data.put("WorldGenSettings", Map.of("seed", seed));
        data.put("SpawnX", x);
        data.put("SpawnY", y);
        data.put("SpawnZ", z);
        data.put("GameRules", new LinkedHashMap<>(rules));
        data.put("Difficulty", (byte) 3);
        data.put("DifficultyLocked", (byte) 1);
        data.put("hardcore", (byte) 0);
        data.put("Version", Map.of("Name", "1.21.1", "Id", 3955));
        data.put("DataVersion", 3955);
        data.put("LastPlayed", 1_700_000_000_000L);
        data.put("Time", time);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(new GZIPOutputStream(bytes))) {
            out.writeByte(10);
            out.writeUTF("");
            compound(out, Map.of("Data", data));
        }
        return bytes.toByteArray();
    }

    private static void compound(DataOutputStream out, Map<String, Object> m) throws IOException {
        for (Map.Entry<String, Object> e : m.entrySet()) {
            Object v = e.getValue();
            int type = v instanceof Byte ? 1 : v instanceof Integer ? 3 : v instanceof Long ? 4 : v instanceof String ? 8 : 10;
            out.writeByte(type);
            out.writeUTF(e.getKey());
            switch (type) {
                case 1 -> out.writeByte((Byte) v);
                case 3 -> out.writeInt((Integer) v);
                case 4 -> out.writeLong((Long) v);
                case 8 -> out.writeUTF((String) v);
                default -> {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> inner = (Map<String, Object>) v;
                    compound(out, inner);
                }
            }
        }
        out.writeByte(0);
    }

    /** A tar entry for the tests' own archives: ustar, with GNU long names, pax paths and any type. */
    private static void tarEntry(OutputStream out, String name, char type, byte[] data) throws IOException {
        byte[] h = new byte[512];
        byte[] n = name.getBytes(StandardCharsets.UTF_8);
        System.arraycopy(n, 0, h, 0, Math.min(n.length, 100));
        octal(h, 100, 8, 0644);
        octal(h, 108, 8, 0);
        octal(h, 116, 8, 0);
        octal(h, 124, 12, data.length);
        octal(h, 136, 12, 1_700_000_000L);
        h[156] = (byte) type;
        System.arraycopy("ustar\0".getBytes(StandardCharsets.US_ASCII), 0, h, 257, 6);
        h[263] = '0';
        h[264] = '0';
        for (int i = 148; i < 156; i++) h[i] = ' ';
        long sum = 0;
        for (byte b : h) sum += b & 0xff;
        byte[] s = String.format("%06o", sum).getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(s, 0, h, 148, 6);
        h[154] = 0;
        h[155] = ' ';
        out.write(h);
        out.write(data);
        out.write(new byte[(512 - data.length % 512) % 512]);
    }

    private static void octal(byte[] h, int at, int length, long value) {
        byte[] s = String.format("%0" + (length - 1) + "o", value).getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(s, 0, h, at, s.length);
    }

    private static String paxRecord(String key, String value) {
        String body = " " + key + "=" + value + "\n";
        int length = body.length();
        while (String.valueOf(length).length() + body.length() != length) length = String.valueOf(length).length() + body.length();
        return length + body;
    }

    static void remove(Path folder) throws IOException {
        if (!Files.exists(folder)) return;
        try (Stream<Path> all = Files.walk(folder)) {
            for (Path p : all.sorted(Comparator.reverseOrder()).toList()) Files.delete(p);
        }
    }

    // ---- level.dat ----------------------------------------------------------------------------------------------

    static void level() throws IOException {
        Map<String, String> rules = new LinkedHashMap<>();
        rules.put("doFireTick", "true");
        rules.put("keepInventory", "true");
        rules.put("someModRule", "5");
        rules.put("mobGriefing", "true");
        Level l = Level.read(levelDat("Placeholder world", Long.parseLong(SEED), 120, 70, -340, 123_456L, rules));
        same("Placeholder world", l.name());
        same(SEED, l.seed());
        same(120, l.spawnX());
        same(70, l.spawnY());
        same(-340, l.spawnZ());
        same("1.21.1", l.version());
        same(3955, l.dataVersion());
        same(123_456L, l.time());
        Map<String, Object> json = l.toJson();
        same("hard", json.get("difficulty"));
        same(true, json.get("difficultyLocked"));
        same(SEED, json.get("seed"));
        same("5", l.gameRules().get("someModRule"));
        yes(Level.DEFAULT_RULES.containsKey("playersSleepingPercentage"), "the game's rules are known");
        for (String c : Level.COMMON_RULES) yes(Level.DEFAULT_RULES.containsKey(c), "a common rule has a default: " + c);

        // Before 1.16 the seed was RandomSeed in Data.
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (DataOutputStream out = new DataOutputStream(new GZIPOutputStream(bytes))) {
            out.writeByte(10);
            out.writeUTF("");
            compound(out, Map.of("Data", Map.of("LevelName", "old", "RandomSeed", 42L)));
        }
        same("42", Level.read(bytes.toByteArray()).seed());
        try {
            Level.read("not gzip".getBytes(StandardCharsets.US_ASCII));
            throw new AssertionError("a damaged level.dat was read");
        } catch (IOException expected) {
            // refused
        }
    }

    // ---- labels -------------------------------------------------------------------------------------------------

    /** A server folder with a world, and dashboard.conf keeping the given number of backups. */
    static Config server(Path server, int keep, long seed, long time) throws IOException {
        Path world = server.resolve("world");
        Files.createDirectories(world.resolve("region"));
        Files.writeString(server.resolve("server.properties"), "level-name=world\nlevel-seed=\n");
        Files.writeString(server.resolve("whitelist.json"), "[\"current\"]\n");
        Files.write(world.resolve("level.dat"), levelDat("world", seed, 0, 64, 0, time, Map.of()));
        Files.writeString(world.resolve("region").resolve("r.0.0.mca"), "current");
        Files.createDirectories(server.resolve("cosmiocraft"));
        Files.writeString(server.resolve("cosmiocraft").resolve("dashboard.conf"), "KEEP_WORLD_BACKUPS=" + keep + "\n");
        return new Config(server);
    }

    private static final Rcon.Console SAVES = c -> c.startsWith("save-all") ? "Saved the game" : "";

    /** Gives the backups just made older names, so that the next one needn't wait for the next minute. */
    static void age(Config config, int[] counter) throws IOException {
        List<Path> recent = new ArrayList<>();
        try (Stream<Path> files = Files.list(config.worldBackups)) {
            files.filter(p -> {
                String n = p.getFileName().toString();
                return n.endsWith(".tar.gz") && !n.startsWith("world-2019-") && !n.startsWith("world-2018-");
            }).forEach(recent::add);
        }
        for (Path p : recent) {
            String old = String.format("world-2019-01-01-%04d.tar.gz", counter[0]++);
            for (String suffix : new String[] {"", ".sha256", ".label.json"}) {
                Path from = p.resolveSibling(p.getFileName() + suffix);
                if (Files.exists(from)) Files.move(from, p.resolveSibling(old + suffix));
            }
        }
    }

    static void labels(Path root) throws Exception {
        Path server = root.resolve("server");
        Config config = server(server, 5, Long.parseLong(SEED), 1000);
        WorldLabels labels = new WorldLabels(config.data);
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world", labels);
        Backups.Backup b = backups.make(SAVES, true);

        // The dashboard's backup: level.dat and the id first, a label beside.
        List<String> first = WorldArchiveNames.first(b.path(), 3);
        same(List.of("world", "world/level.dat", "world/" + WorldArchive.ID_FILE), first);
        WorldLabels.Id id = WorldLabels.readId(server.resolve("world"));
        yes(id != null, "the world got an id");
        Path labelFile = WorldLabels.labelFile(b.path());
        yes(Files.isRegularFile(labelFile), "a label beside the backup");
        WorldLabels.Result r = labels.label(b.key(), b.path(), labelFile);
        yes(!r.reading() && r.label() != null, "the label is read from its file at once");
        same(SEED, r.label().level().seed());
        same(id.id(), r.label().id());
        same("world", r.label().folder());
        same(true, r.label().settings());

        // The updater's world.tar.gz: pax and GNU long names, level.dat last; and a world.zip.
        Path update = config.updateBackups.resolve("cosmiocraft-2024-05-01_10-00-00");
        Files.createDirectories(update);
        byte[] otherLevel = levelDat("other", 99L, 5, 70, 5, 50, Map.of());
        try (OutputStream out = new GZIPOutputStream(Files.newOutputStream(update.resolve("world.tar.gz")))) {
            tarEntry(out, "./world/", '5', new byte[0]);
            byte[] pax = paxRecord("path", "./world/region/" + "b".repeat(110) + ".mca").getBytes(StandardCharsets.UTF_8);
            tarEntry(out, "PaxHeaders/x", 'x', pax);
            tarEntry(out, "ignored", '0', "region".getBytes(StandardCharsets.UTF_8));
            byte[] longName = ("world/data/" + "c".repeat(100) + ".dat\0").getBytes(StandardCharsets.UTF_8);
            tarEntry(out, "././@LongLink", 'L', longName);
            tarEntry(out, "ignored", '0', "data".getBytes(StandardCharsets.UTF_8));
            tarEntry(out, "world/../../escape.txt", '0', "no".getBytes(StandardCharsets.UTF_8));
            tarEntry(out, "world/link", '2', new byte[0]);
            tarEntry(out, "./world/level.dat", '0', otherLevel);
            out.write(new byte[1024]);
        }
        // An update backup's size is added up once a minute, not at every look at the list.
        long before = backups.find("update", update.getFileName().toString()).bytes();
        same(Files.size(update.resolve("world.tar.gz")), before);
        Files.writeString(update.resolve("more.txt"), "twelve bytes");
        same(before, backups.find("update", update.getFileName().toString()).bytes());
        backups.sizeFreshMs = 0;
        same(before + 12, backups.find("update", update.getFileName().toString()).bytes());
        backups.sizeFreshMs = 60_000;
        Files.delete(update.resolve("more.txt"));
        Path zipped = config.updateBackups.resolve("cosmiocraft-2024-06-01_10-00-00");
        Files.createDirectories(zipped);
        try (ZipOutputStream zip = new ZipOutputStream(Files.newOutputStream(zipped.resolve("world.zip")))) {
            zip.putNextEntry(new ZipEntry("world/"));
            zip.closeEntry();
            zip.putNextEntry(new ZipEntry("world/level.dat"));
            zip.write(levelDat("zipped", Long.parseLong(SEED), 1, 2, 3, 10, Map.of()));
            zip.closeEntry();
        }
        Backups.Backup tar = backups.find("update", update.getFileName().toString());
        Backups.Backup zip = backups.find("update", zipped.getFileName().toString());
        same(update.resolve("world.tar.gz"), tar.world());
        same(zipped.resolve("world.zip"), zip.world());
        yes(labels.label(tar.key(), tar.world(), null).reading(), "an archive without a label is read in the background");
        labels.label(zip.key(), zip.world(), null);
        WorldLabels.Result tr = waitFor(labels, tar);
        same("99", tr.label().level().seed());
        same("world", tr.label().folder());
        same(null, tr.label().id());
        same(false, tr.label().settings());
        WorldLabels.Result zr = waitFor(labels, zip);
        same(SEED, zr.label().level().seed());
        same(3, zr.label().level().spawnZ());

        // Read again from the cache file by the next dashboard.
        WorldLabels again = new WorldLabels(config.data);
        WorldLabels.Result cached = again.label(tar.key(), tar.world(), null);
        yes(!cached.reading() && cached.label() != null, "the cache file keeps the label");
        same("99", cached.label().level().seed());

        // Unpacking keeps everything inside the target and skips links.
        Path out = root.resolve("unpacked");
        WorldArchive.extract(tar.world(), "world", out.resolve("w"), null);
        yes(Files.isRegularFile(out.resolve("w").resolve("level.dat")), "level.dat unpacked");
        yes(Files.isRegularFile(out.resolve("w").resolve("region").resolve("b".repeat(110) + ".mca")), "pax path unpacked");
        yes(Files.isRegularFile(out.resolve("w").resolve("data").resolve("c".repeat(100) + ".dat")), "GNU long name unpacked");
        yes(!Files.exists(root.resolve("escape.txt")) && !Files.exists(out.resolve("escape.txt")), "nothing escapes");
        yes(!Files.exists(out.resolve("w").resolve("link")), "links are not unpacked");
        same(null, WorldArchive.clean("../x"));
        same(null, WorldArchive.clean("/etc/passwd"));
        same(null, WorldArchive.clean("C:/x"));
        same("world/level.dat", WorldArchive.clean("./world//level.dat"));

        // Which world: by id, then seed, then how far played.
        Level current = Level.read(Files.readAllBytes(server.resolve("world").resolve("level.dat")));
        same("this", World.sameWorld(r.label(), current, id));
        WorldLabels.Label otherId = new WorldLabels.Label("world", current, "0000-other-id", "x", true);
        same("id", World.sameWorld(otherId, current, id));
        same("seed", World.sameWorld(tr.label(), current, id));
        Level played = Level.read(levelDat("world", Long.parseLong(SEED), 0, 64, 0, 5000, Map.of()));
        same("later", World.sameWorld(new WorldLabels.Label("world", played, null, "x", true), current, id));
        Level earlier = Level.read(levelDat("world", Long.parseLong(SEED), 0, 64, 0, 10, Map.of()));
        same("this", World.sameWorld(new WorldLabels.Label("world", earlier, null, "x", true), current, id));
        same("this", World.sameWorld(new WorldLabels.Label("world", earlier, null, "x", true), current, null));
        same("noWorld", World.sameWorld(r.label(), null, null));
    }

    private static WorldLabels.Result waitFor(WorldLabels labels, Backups.Backup b) throws InterruptedException {
        long until = System.currentTimeMillis() + 10_000;
        while (System.currentTimeMillis() < until) {
            WorldLabels.Result r = labels.label(b.key(), b.world(), null);
            if (!r.reading()) {
                yes(r.label() != null, "a label for " + b.name() + ": " + r.problem());
                return r;
            }
            Thread.sleep(20);
        }
        throw new AssertionError("the archive was never read: " + b.name());
    }

    // ---- keep marks ---------------------------------------------------------------------------------------------

    static void keep(Path root) throws Exception {
        Path server = root.resolve("server");
        Config config = server(server, 2, 1L, 100);
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world", new WorldLabels(config.data));
        Files.createDirectories(config.worldBackups);
        for (String day : new String[] {"01", "02", "03", "04"}) {
            Path p = config.worldBackups.resolve("world-2020-01-" + day + "-0000.tar.gz");
            Files.writeString(p, "old");
            Files.writeString(WorldLabels.labelFile(p), "{}");
        }
        backups.keep("world-2020-01-01-0000.tar.gz", true);
        backups.keep("world-2020-01-09-0000.tar.gz", true);
        same(List.of("world-2020-01-01-0000.tar.gz"), new ArrayList<>(backups.kept()));
        backups.make(SAVES, true);
        List<String> left = new ArrayList<>();
        try (Stream<Path> files = Files.list(config.worldBackups)) {
            files.forEach(p -> left.add(p.getFileName().toString()));
        }
        yes(left.contains("world-2020-01-01-0000.tar.gz"), "the kept backup stays, oldest as it is: " + left);
        yes(left.contains("world-2020-01-04-0000.tar.gz"), "the newest unkept old one stays: " + left);
        yes(!left.contains("world-2020-01-02-0000.tar.gz") && !left.contains("world-2020-01-03-0000.tar.gz"),
            "the other old ones go: " + left);
        yes(!left.contains("world-2020-01-02-0000.tar.gz.label.json"), "their labels go with them: " + left);
        backups.keep("world-2020-01-01-0000.tar.gz", false);
        same(0, backups.kept().size());

        // With the backup folder away (a disk not mounted), marking an update's backup keeps the world's marks.
        backups.keep("world-2020-01-04-0000.tar.gz", true);
        Path away = config.worldBackups.resolveSibling("away");
        Files.move(config.worldBackups, away);
        backups.keep("cosmiocraft-1.0.0-2020-01-05-0000", true);
        Files.move(away, config.worldBackups);
        yes(backups.kept().contains("world-2020-01-04-0000.tar.gz"), "the mark stays: " + backups.kept());

        // A blank BACKUP_DIR is the default folder, not the server folder (which would put backups in the world).
        Files.writeString(server.resolve("cosmiocraft").resolve("settings.conf"), "BACKUP_DIR=\n");
        same(server.resolve("cosmiocraft").resolve("backups").resolve("world").normalize(), new Config(server).worldBackups);
    }

    /** A world folder that is a link to another disk is backed up with what it leads to. */
    static void linkedWorld(Path root) throws Exception {
        Path server = root.resolve("server");
        Config config = server(server, 2, 1L, 100);
        Path world = server.resolve("world");
        Path elsewhere = root.resolve("disk").resolve("world");
        Files.createDirectories(elsewhere.getParent());
        Files.move(world, elsewhere);
        try {
            Files.createSymbolicLink(world, elsewhere);
        } catch (IOException | UnsupportedOperationException e) {
            System.out.println("      (links can't be made here: " + e + ")");
            return;
        }
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world", new WorldLabels(config.data));
        backups.make(SAVES, true);
        List<String> names = new ArrayList<>();
        try (Stream<Path> files = Files.list(config.worldBackups)) {
            for (Path p : files.filter(p -> p.toString().endsWith(".tar.gz")).toList()) {
                WorldArchive.read(p, (entry, data) -> {
                    names.add(entry.path());
                    return false;
                });
            }
        }
        yes(names.contains("world/level.dat") && names.contains("world/region/r.0.0.mca"), "the world is in it: " + names);
    }

    // ---- the World page's own actions ---------------------------------------------------------------------------

    private static World world(Path root, Config config, Backups backups, WorldLabels labels) throws IOException {
        ActionNotes notes = notes(root);
        WorldJobs jobs = new WorldJobs(config.server, config.data, backups, labels, notes, new FakeServer(config.server), () -> "world");
        return new World(config, new ServerProperties(config.server), backups, labels, jobs, new Pregen(config.server), notes,
            new UpdateLock(config.server), new ServerFiles(config.server, () -> config.server.resolve("world")));
    }

    private static void refused(String code, Request r) throws Exception {
        try {
            r.run();
        } catch (RequestError e) {
            same(code, e.problem().code());
            return;
        }
        throw new AssertionError("not refused as " + code);
    }

    private interface Request {
        void run() throws Exception;
    }

    /** A folder as the updater leaves it: an update of this server, undone or not. */
    private static Path updateBackup(Config config, String stamp, boolean undone) throws IOException {
        Path folder = config.updateBackups.resolve("cosmiocraft-" + stamp);
        Files.createDirectories(folder.resolve("mods"));
        Files.writeString(folder.resolve("mods").resolve("old.jar"), "old");
        Files.writeString(folder.resolve("manifest"), "server=" + config.server + "\nfrom=1.0.0\nto=1.1.0\n"
            + (undone ? "rolled_back=2020-02-01 10:00:00\n" : ""));
        return folder;
    }

    static void manage(Path root) throws Exception {
        Path server = root.resolve("server");
        Config config = server(server, 5, Long.parseLong(SEED), 1000);
        Path conf = server.resolve("cosmiocraft").resolve("dashboard.conf");
        Files.writeString(conf, "# kept as it is\nPORT=8443\n  KEEP_WORLD_BACKUPS = 5\nSERVICE=\n");
        WorldLabels labels = new WorldLabels(config.data);
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world", labels);
        World world = world(root, config, backups, labels);

        // The interval and the number kept: in force at once, and in dashboard.conf with the rest as it was.
        world.backupSettings(12, 3, null);
        same(12, config.backupEveryHours);
        same(3, config.keepWorldBackups);
        same("# kept as it is\nPORT=8443\n  KEEP_WORLD_BACKUPS = 3\nSERVICE=\nBACKUP_EVERY_HOURS=12\n", Files.readString(conf));
        Config again = new Config(server);
        same(12, again.backupEveryHours);
        same(3, again.keepWorldBackups);
        world.backupSettings(0, 3, null);
        same(null, backups.nextDue(0));
        refused("backup.settings", () -> world.backupSettings(-1, 3, null));
        refused("backup.settings", () -> world.backupSettings(169, 3, null));
        refused("backup.settings", () -> world.backupSettings(6, 0, null));
        Files.delete(conf);
        world.backupSettings(6, 4, null);
        yes(Files.readString(conf).contains("PORT=8443\n") && Files.readString(conf).contains("KEEP_WORLD_BACKUPS=4\n"),
            "a missing dashboard.conf is written whole");

        // Deleting: a world backup with its files, an update's whole folder; only names from the list.
        Backups.Backup made = backups.make(SAVES, true);
        Path first = updateBackup(config, "2020-01-01_10-00-00", false);
        Path second = updateBackup(config, "2020-01-02_10-00-00", false);
        Path undone = updateBackup(config, "2020-01-03_10-00-00", true);
        Map<String, Object> shown = world.backupsJson();
        Map<String, Object> rollback = new LinkedHashMap<>();
        for (Object o : Json.array(shown.get("list"))) {
            Map<String, Object> b = Json.object(o);
            if (Boolean.TRUE.equals(b.get("rollback"))) rollback = b;
            if (b.get("kind").equals("world")) same("this", b.get("holds"));
            else same("noArchive", b.get("problem"));
        }
        same(second.getFileName().toString(), rollback.get("name"));
        // Only a backup of the update that put the installed version in is the one that undoing uses.
        Path state = config.server.resolve("cosmiocraft").resolve("state");
        Files.writeString(state, "version=1.1.1\n");
        for (Object o : Json.array(world.backupsJson().get("list"))) {
            yes(!Boolean.TRUE.equals(Json.object(o).get("rollback")), "no backup is of 1.1.1, so none is marked");
        }
        Files.writeString(state, "version=1.1.0\n");
        int marked = 0;
        for (Object o : Json.array(world.backupsJson().get("list"))) {
            if (Boolean.TRUE.equals(Json.object(o).get("rollback"))) marked++;
        }
        same(1, marked);
        Files.delete(state);
        refused("backup.missing", () -> world.delete("world", "../dashboard.conf", null));
        refused("backup.missing", () -> world.delete("update", made.name(), null));
        yes(backups.claim(), "the claim is free after a refusal");
        refused("backup.busy", () -> world.delete("world", made.name(), null));
        backups.release();
        world.keep(made.name(), true, null);
        world.keep(first.getFileName().toString(), true, null);
        world.delete("world", made.name(), null);
        yes(!Files.exists(made.path()) && !Files.exists(WorldLabels.labelFile(made.path()))
            && !Files.exists(made.path().resolveSibling(made.name() + ".sha256")), "the backup went with its checksum and label");
        same(List.of(first.getFileName().toString()), new ArrayList<>(backups.kept()));
        world.delete("update", undone.getFileName().toString(), null);
        yes(!Files.exists(undone), "the update's folder went");

        // The updater's own pruning leaves what is marked to keep, and doesn't count it.
        UpdateBackup current = new UpdateBackup(updateBackup(config, "2020-01-04_10-00-00", false));
        UpdateBackup.prune(config.updateBackups, config.server, current, 1, w -> { });
        yes(Files.isDirectory(first), "the kept update backup stays");
        yes(!Files.exists(second), "the older one goes");
        yes(Files.isDirectory(current.dir), "the current one stays");
    }

    static void rules(Path root) throws Exception {
        Path server = root.resolve("server");
        Config config = server(server, 5, Long.parseLong(SEED), 1000);
        Path levelFile = server.resolve("world").resolve("level.dat");
        Map<String, String> saved = new LinkedHashMap<>();
        saved.put("keepInventory", "true");
        saved.put("randomTickSpeed", "3");
        saved.put("aModRule", "5");
        Files.write(levelFile, levelDat("world", Long.parseLong(SEED), 0, 64, 0, 1000, saved));
        ServerFiles files = new ServerFiles(server, () -> server.resolve("world"));
        GameRules rules = new GameRules(files);
        Level level = Level.read(Files.readAllBytes(levelFile));
        long written = System.currentTimeMillis() - 60_000;

        // From level.dat: the game's rules first, a mod's without a default.
        List<GameRules.Rule> list = rules.list(level, written, true);
        same(List.of("keepInventory", "randomTickSpeed", "aModRule"), list.stream().map(GameRules.Rule::name).toList());
        same(new GameRules.Rule("keepInventory", "bool", "true", "false"), list.get(0));
        yes(list.get(0).changed() && !list.get(1).changed(), "which rules are changed");
        same(new GameRules.Rule("aModRule", "number", "5", null), list.get(2));
        same(false, list.get(2).toJson().get("changed"));

        // A change goes to the game, and shows until the game has saved it.
        List<String> commands = new ArrayList<>();
        Rcon.Console game = c -> {
            commands.add(c);
            return c.endsWith(" -1") ? "Integer must not be less than 0, found -1" : "Gamerule x is now set to: y";
        };
        same("true", rules.set(list, "keepInventory", "false", game).value());
        same(List.of("gamerule keepInventory false"), commands);
        same("false", rules.list(level, written, true).get(0).value());
        same("true", rules.list(level, System.currentTimeMillis() + 1000, true).get(0).value());
        refused("world.ruleValue", () -> rules.set(list, "keepInventory", "yes", game));
        refused("world.ruleValue", () -> rules.set(list, "randomTickSpeed", "3 4", game));
        refused("world.rule", () -> rules.set(list, "doFireTick", "true", game));
        refused("world.answer", () -> rules.set(list, "randomTickSpeed", "-1", game));
        same(2, commands.size());

        // With the server mod's rules.json: the values in use, and the mods' defaults.
        Path folder = files.folder();
        Files.createDirectories(folder);
        String now = java.time.OffsetDateTime.now().toString();
        Files.writeString(folder.resolve("state.json"), "{\"v\":1,\"run\":\"r1\",\"time\":\"" + now + "\"}");
        Files.writeString(folder.resolve("rules.json"), "{\"v\":1,\"run\":\"r1\",\"time\":\"" + now + "\",\"rules\":["
            + "{\"name\":\"aModRule\",\"kind\":\"number\",\"value\":\"7\",\"default\":\"5\"},"
            + "{\"name\":\"keepInventory\",\"kind\":\"bool\",\"value\":\"true\",\"default\":\"false\"}]}");
        same(new GameRules.Rule("aModRule", "number", "7", "5"), rules.list(level, written, true).get(2));
        // Stopped, or from another run: what the game saved, with the defaults still known.
        same(new GameRules.Rule("aModRule", "number", "5", "5"), rules.list(level, written, false).get(2));
        Files.writeString(folder.resolve("state.json"), "{\"v\":1,\"run\":\"run2\",\"time\":\"" + now + "\"}");
        same("5", rules.list(level, written, true).get(2).value());
    }

    // ---- restores and new worlds --------------------------------------------------------------------------------

    /** A stand-in for the server: a flag for up, and answers as the game gives them. */
    static final class FakeServer implements WorldJobs.Server {
        final Path server;
        final List<String> commands = new ArrayList<>();
        volatile boolean up = true;
        volatile int online;
        volatile Long startedAt;
        /** Where the game would put the spawn point of a new world. */
        int[] spawn = {8, 70, -8};

        FakeServer(Path server) {
            this.server = server;
        }

        @Override
        public boolean up() {
            return up;
        }

        @Override
        public Integer online() {
            return up ? online : null;
        }

        @Override
        public boolean canStart() {
            return true;
        }

        @Override
        public void stop(String from) {
            commands.add("(stop)");
            up = false;
            startedAt = null;
        }

        /** Starts "the game": like it, makes the world from server.properties when its folder is missing. */
        @Override
        public void start(String from) throws IOException {
            commands.add("(start)");
            java.util.Properties p = ServerProperties.read(server.resolve("server.properties"));
            Path world = server.resolve(WorldJobs.levelName(p));
            if (!Files.exists(world.resolve("level.dat"))) {
                Files.createDirectories(world.resolve("region"));
                Files.write(world.resolve("level.dat"), levelDat(world.getFileName().toString(),
                    WorldJobs.parseSeed(p.getProperty("level-seed", "")), spawn[0], spawn[1], spawn[2], 0, Map.of()));
            }
            up = true;
            startedAt = System.currentTimeMillis();
        }

        @Override
        public String run(String command) throws IOException {
            if (!up) throw new IOException("not running");
            commands.add(command);
            if (command.equals("seed")) return "Seed: [0]";
            if (command.startsWith("save-all")) return "Saving the game (this may take a moment!)Saved the game";
            if (command.startsWith("setworldspawn")) return "Set the world spawn point to 1, 2, 3 [0.0]";
            if (command.startsWith("gamerule ")) {
                String[] w = command.split(" ");
                return "Gamerule " + w[1] + " is now set to: " + w[2];
            }
            return "";
        }

        @Override
        public Long startedAt() {
            return startedAt;
        }
    }

    private static ActionNotes notes(Path root) throws IOException {
        Files.createDirectories(root.resolve("notes"));
        return new ActionNotes(root.resolve("notes"), new LogBook(root.resolve("notes"), ZoneId.of("UTC")));
    }

    static void restore(Path root) throws Exception {
        WorldJobs.pollMs = 5;
        Path server = root.resolve("server");
        Config config = server(server, 10, Long.parseLong(SEED), 1000);
        WorldLabels labels = new WorldLabels(config.data);
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world", labels);
        Path world = server.resolve("world");
        Files.writeString(world.resolve("old.txt"), "from the backup");
        Files.writeString(server.resolve("whitelist.json"), "[\"old\"]\n");
        Backups.Backup made = backups.make(SAVES, true);
        int[] counter = {0};
        age(config, counter);
        Backups.Backup b = backups.list().get(0);
        yes(b.name().startsWith("world-2019-"), "the backup was renamed: " + b.name());
        WorldLabels.Label label = labels.label(b.key(), b.world(), WorldLabels.labelFile(b.world())).label();
        yes(label != null && made != null, "the backup has a label");
        // The world goes on after the backup.
        Files.delete(world.resolve("old.txt"));
        Files.writeString(world.resolve("new.txt"), "played since");
        Files.writeString(server.resolve("whitelist.json"), "[\"new\"]\n");

        FakeServer game = new FakeServer(server);
        WorldJobs jobs = new WorldJobs(server, config.data, backups, labels, notes(root), game, () -> "world");

        // The world alone; the server stopped first and started after.
        WorldJobs.Job j = new WorldJobs.Job("restore", "192.0.2.1");
        j.wasUp = true;
        jobs.runRestore(j, b, label, false, null);
        same(null, j.error());
        same("done", j.state());
        yes(Files.isRegularFile(world.resolve("old.txt")) && !Files.exists(world.resolve("new.txt")), "the world is the backup's");
        same("[\"new\"]\n", Files.readString(server.resolve("whitelist.json")));
        same(List.of("(stop)", "(start)", "seed"), game.commands);
        yes(!Files.exists(config.data.resolve("restore")), "nothing is left in the restore folder");
        String safety = (String) j.toJson().get("backup");
        yes(safety != null && backups.kept().contains(safety), "the world before the restore is backed up and kept");
        yes(WorldArchiveNames.all(config.worldBackups.resolve(safety)).contains("world/new.txt"), "with what was played since");
        List<String> steps = new ArrayList<>();
        for (Map<String, Object> s : j.steps()) steps.add(s.get("step") + " " + s.get("state"));
        same(List.of("stop done", "backup done", "verify done", "unpack done", "swap done", "start done", "up done"), steps);
        age(config, counter);

        // With the settings: the whitelist comes back too. The server was stopped: it stays stopped.
        game.commands.clear();
        game.up = false;
        WorldJobs.Job s = new WorldJobs.Job("restore", null);
        jobs.runRestore(s, b, label, true, null);
        same(null, s.error());
        same("[\"old\"]\n", Files.readString(server.resolve("whitelist.json")));
        same(List.of(), game.commands);
        same(false, game.up);
        age(config, counter);

        // A damaged backup changes nothing, and the server is started again.
        Files.writeString(world.resolve("new.txt"), "played since");
        Path broken = config.worldBackups.resolve("world-2018-01-01-0000.tar.gz");
        byte[] whole = Files.readAllBytes(b.world());
        Files.write(broken, java.util.Arrays.copyOf(whole, whole.length - 20));
        Backups.Backup damaged = backups.find(broken.getFileName().toString());
        game.up = true;
        game.commands.clear();
        WorldJobs.Job f = new WorldJobs.Job("restore", null);
        f.wasUp = true;
        jobs.runRestore(f, damaged, label, false, null);
        same("failed", f.state());
        yes(f.error() != null, "the failure is said");
        yes(Files.isRegularFile(world.resolve("new.txt")), "the world is as it was");
        yes(game.up, "the server was started again");
        yes(!Files.exists(config.data.resolve("restore")), "the restore folder is cleared");
        age(config, counter);

        // A backup of this world from before it had an id takes the world's id along when restored.
        WorldLabels.Id id = WorldLabels.readId(world);
        yes(id != null, "the world has an id");
        Files.delete(world.resolve(WorldArchive.ID_FILE));
        new Backups(config, ZoneId.of("UTC"), () -> "world").make(SAVES, true);
        WorldLabels.writeId(world, id);
        age(config, counter);
        Backups.Backup older = backups.find(String.format("world-2019-01-01-%04d.tar.gz", counter[0] - 1));
        WorldArchive.Scan scan = WorldArchive.scan(older.world(), false);
        WorldLabels.Label plain = WorldLabels.Label.of(scan.folder(), scan.levelDat(), scan.id(), scan.settings());
        same(null, plain.id());
        WorldJobs.Job k = new WorldJobs.Job("restore", null);
        jobs.runRestore(k, older, plain, false, id);
        same(null, k.error());
        same(id, WorldLabels.readId(world));
        age(config, counter);

        // Refused while someone is online.
        game.online = 1;
        try {
            jobs.restore(b, label, false, null, null);
            throw new AssertionError("a restore went ahead with a player online");
        } catch (RequestError expected) {
            same("world.online", expected.problem().code());
        }
        game.online = 0;
        try {
            jobs.restore(b, label, true, null, null);
            WorldJobs.Job other = jobs.job();
            long until = System.currentTimeMillis() + 10_000;
            while (other.state().equals("running") && System.currentTimeMillis() < until) Thread.sleep(10);
            same("done", other.state());
        } finally {
            age(config, counter);
        }
    }

    static void newWorld(Path root) throws Exception {
        WorldJobs.pollMs = 5;
        Path server = root.resolve("server");
        Config config = server(server, 10, Long.parseLong(SEED), 1000);
        WorldLabels labels = new WorldLabels(config.data);
        Backups backups = new Backups(config, ZoneId.of("UTC"), () -> "world", labels);
        FakeServer game = new FakeServer(server);
        WorldJobs jobs = new WorldJobs(server, config.data, backups, labels, notes(root), game, () -> "world");

        WorldJobs.Job j = new WorldJobs.Job("newWorld", null);
        j.wasUp = true;
        j.seed = "placeholder seed";
        j.levelName = "world";
        j.rules = WorldJobs.checkRules(Map.of("keepInventory", "true", "doFireTick", "true"));
        j.spawn = new int[] {8, 70, -8};
        jobs.runNewWorld(j, "world");
        same(null, j.error());
        same("waiting", j.state());
        List<String> folders = new ArrayList<>();
        try (Stream<Path> files = Files.list(server)) {
            files.filter(Files::isDirectory).forEach(p -> folders.add(p.getFileName().toString()));
        }
        yes(folders.stream().anyMatch(n -> n.startsWith("world-before-")), "the old world is set aside: " + folders);
        java.util.Properties p = ServerProperties.read(server.resolve("server.properties"));
        same("placeholder seed", p.getProperty("level-seed"));
        Level made = Level.read(Files.readAllBytes(server.resolve("world").resolve("level.dat")));
        same(String.valueOf("placeholder seed".hashCode()), made.seed());
        yes(game.commands.contains("setworldspawn 8 70 -8"), "the old spawn point is set: " + game.commands);
        yes(game.commands.contains("gamerule keepInventory true"), "the rules are set: " + game.commands);
        yes(!game.commands.contains("gamerule doFireTick true"), "rules at their default are left: " + game.commands);
        yes(backups.kept().contains((String) j.toJson().get("backup")), "the old world's backup is kept");

        // Another seed: the trial world goes, a new one is made.
        String firstId = WorldLabels.readId(server.resolve("world")).id();
        j.restart();
        j.seed = "12345";
        jobs.runRetry(j, null);
        same(null, j.error());
        same("waiting", j.state());
        same("12345", Level.read(Files.readAllBytes(server.resolve("world").resolve("level.dat"))).seed());
        yes(!firstId.equals(WorldLabels.readId(server.resolve("world")).id()), "the new world has a new id");

        // A folder that isn't the trial world is never deleted.
        Files.writeString(server.resolve("world").resolve(WorldArchive.ID_FILE), "{\"id\": \"aaaaaaaa-0000-0000\", \"since\": 1, \"time\": 1}");
        j.restart();
        j.seed = "999";
        jobs.runRetry(j, null);
        same("failed", j.state());
        same("world.notTrial", j.error().code());
        yes(Files.isRegularFile(server.resolve("world").resolve("level.dat")), "the world is still there");
    }

    static void checks() throws Exception {
        same(12345L, WorldJobs.parseSeed(" 12345 "));
        same((long) "abc".hashCode(), WorldJobs.parseSeed("abc"));
        yes(WorldJobs.checkSeed("").matches("-?\\d+"), "an empty seed becomes a random number");
        try {
            WorldJobs.checkRules(Map.of("randomTickSpeed", "3"));
            throw new AssertionError("a rule outside the common ones was taken");
        } catch (RequestError expected) {
            same("world.rule", expected.problem().code());
        }
        try {
            WorldJobs.checkRules(Map.of("keepInventory", "yes"));
            throw new AssertionError("a rule's value of the wrong kind was taken");
        } catch (RequestError expected) {
            same("world.ruleValue", expected.problem().code());
        }
        yes(WorldJobs.LEVEL_NAME.matcher("world").matches() && WorldJobs.LEVEL_NAME.matcher("New world 2").matches(),
            "level names");
        yes(!WorldJobs.LEVEL_NAME.matcher("../x").matches() && !WorldJobs.LEVEL_NAME.matcher("world.").matches(),
            "no climbing out, no trailing dot");
    }

    static void properties(Path root) throws IOException {
        Files.createDirectories(root);
        Path file = root.resolve("server.properties");
        Files.writeString(file, "#Minecraft server properties\nlevel-name=world\nmotd=A\\u00e9\nlevel-seed=\n");
        ServerProperties.write(file, Map.of("level-seed", "caf\u00e9 \\ seed", "level-name", "new world"));
        java.util.Properties p = ServerProperties.read(file);
        same("caf\u00e9 \\ seed", p.getProperty("level-seed"));
        same("new world", p.getProperty("level-name"));
        same("A\u00e9", p.getProperty("motd"));
        same("#Minecraft server properties", Files.readAllLines(file, StandardCharsets.ISO_8859_1).get(0));
    }

    /** A restore or a new world that stops part-way puts the folders back, and says which one it could not. */
    static void undo(Path root) throws IOException {
        Files.createDirectories(root);
        Path world = root.resolve("world");
        Path aside = root.resolve("world-before");
        Files.createDirectories(aside);
        Path settings = root.resolve("whitelist.json");
        Path kept = root.resolve("gone").resolve("whitelist.json");
        List<Path[]> moved = List.of(new Path[] {world, aside}, new Path[] {settings, kept});
        List<Path[]> stuck = WorldJobs.undo(moved);
        yes(Files.isDirectory(world) && !Files.exists(aside), "the world's folder is back");
        same(1, stuck.size());
        Problem p = WorldJobs.notBack(new Problem("io", "Disk error.", "detail", "Disk error."), stuck);
        same("world.notBack", p.code());
        yes(p.getMessage().startsWith("Disk error. ") && p.getMessage().contains(kept.toString()), p.getMessage());
        same(List.of(), WorldJobs.undo(List.of()));
    }

    // ---- Chunky -------------------------------------------------------------------------------------------------

    static void chunky(Path root) throws Exception {
        Path server = root.resolve("server");
        Files.createDirectories(server.resolve("mods"));
        Pregen pregen = new Pregen(server);
        yes(!pregen.installed(), "no Chunky in an empty mods folder");
        Files.writeString(server.resolve("mods").resolve("Chunky-NeoForge-1.4.23.jar"), "");
        yes(pregen.installed(), "Chunky's jar is found");

        // A player's chat is never Chunky's, and a number too long for Chunky stops nothing.
        String forged = "Task running for minecraft:overworld. Processed: 99999999999999999999 chunks (1%), ETA: 0:0:0, Rate: 1 cps";
        yes(!pregen.feed("<Bob> " + forged, 900), "chat is not a progress line");
        yes(!pregen.feed("[Not Secure] <Bob> " + forged, 900), "unsigned chat is not one either");
        yes(!pregen.feed("[Chunky] " + forged, 900), "a number too long is no progress");
        same(null, pregen.task("minecraft:overworld"));
        yes(pregen.feed("[Chunky] Task running for minecraft:overworld. Processed: 1234 chunks (5.67%), ETA: 1:02:03, "
            + "Rate: 98.7 cps, Current: 12, -34", 1000), "a progress line");
        Pregen.Task t = pregen.task("minecraft:overworld");
        same("running", t.state());
        same(1234L, t.chunks());
        same(5.67, t.percent());
        same(3723L, t.eta());
        same(98.7, t.rate());
        // Decimals in the server's locale.
        pregen.feed("[Chunky] Task running for minecraft:the_nether. Processed: 10 chunks (0,50%), ETA: 0:00:09, "
            + "Rate: 1,5 cps, Current: 0, 0", 1000);
        same(0.5, pregen.task("minecraft:the_nether").percent());
        same(1.5, pregen.task("minecraft:the_nether").rate());
        pregen.feed("[Chunky] Task finished for minecraft:the_nether. Processed: 20 chunks (100.00%), Total time: 0:01:05", 2000);
        same("done", pregen.task("minecraft:the_nether").state());
        same(65L, pregen.task("minecraft:the_nether").took());
        yes(!pregen.feed("[Server thread/INFO]: Done (12.3s)! For help, type \"help\"", 2000), "other lines are not Chunky's");

        // Commands, with Chunky's answers.
        List<String> sent = new ArrayList<>();
        Map<String, String> answers = new LinkedHashMap<>();
        Rcon.Console console = c -> {
            sent.add(c);
            for (Map.Entry<String, String> a : answers.entrySet()) if (c.startsWith(a.getKey())) return a.getValue();
            return "";
        };
        answers.put("chunky pause", "[Chunky] Task paused for minecraft:overworld.");
        pregen.pause(console, "minecraft:overworld");
        same("paused", pregen.task("minecraft:overworld").state());
        // A progress line from before the pause, read late, doesn't undo it.
        pregen.feed("[Chunky] Task stopped for minecraft:overworld.", 1500);
        same("paused", pregen.task("minecraft:overworld").state());
        answers.put("chunky continue", "[Chunky] Task continuing for minecraft:overworld.");
        pregen.resume(console, "minecraft:overworld");
        same("running", pregen.task("minecraft:overworld").state());
        answers.put("chunky cancel", "[Chunky] Are you sure you want to cancel all tasks? Type '/chunky confirm' to continue.");
        answers.put("chunky confirm", "[Chunky] Task cancelled for minecraft:overworld.");
        pregen.cancel(console, "minecraft:overworld");
        same("cancelled", pregen.task("minecraft:overworld").state());
        same(List.of("chunky pause minecraft:overworld", "chunky continue minecraft:overworld",
            "chunky cancel minecraft:overworld", "chunky confirm"), sent);
        answers.put("chunky start", "[Chunky] Task started in minecraft:the_end for the square region centered at 0, 0 "
            + "with radius 2000.");
        pregen.start(console, "minecraft:the_end", 0, 0, 2000);
        same("chunky start minecraft:the_end square 0 0 2000", sent.get(sent.size() - 1));
        same(2000, pregen.task("minecraft:the_end").radius());
        same("running", pregen.task("minecraft:the_end").state());
        Map<String, Object> states = new LinkedHashMap<>();
        for (Map<String, Object> shown : pregen.toJson(false)) states.put((String) shown.get("dimension"), shown.get("state"));
        same("stopped", states.get("minecraft:the_end"));
        same("cancelled", states.get("minecraft:overworld"));

        answers.put("chunky start", "[Chunky] A task was already started for this world. To continue running it, type "
            + "'/chunky continue'. To start a new task, type '/chunky confirm'.");
        try {
            pregen.start(console, "minecraft:overworld", 0, 0, 500);
            throw new AssertionError("a saved task was started over");
        } catch (RequestError expected) {
            same("pregen.saved", expected.problem().code());
        }
        answers.put("chunky pause", "Unknown or incomplete command, see below for error");
        try {
            pregen.pause(console, "minecraft:overworld");
            throw new AssertionError("an unknown command was taken as a pause");
        } catch (RequestError expected) {
            same("pregen.missing", expected.problem().code());
        }
        for (Object[] bad : new Object[][] {{"overworld", 500}, {"minecraft:overworld", 8}, {"minecraft:overworld; stop", 500}}) {
            try {
                pregen.start(console, (String) bad[0], 0, 0, (int) bad[1]);
                throw new AssertionError("taken: " + bad[0] + " " + bad[1]);
            } catch (RequestError expected) {
                yes(expected.problem().code().startsWith("pregen."), "refused: " + expected.problem().code());
            }
        }
    }

    /** The seed is compared before the world's id: two worlds of other seeds are never "the same seed". */
    static void sameWorld() throws IOException {
        Level now = Level.read(levelDat("world", 5, 0, 64, 0, 1000, Map.of()));
        Level before = Level.read(levelDat("world", 5, 0, 64, 0, 400, Map.of()));
        Level further = Level.read(levelDat("world", 5, 0, 64, 0, 2000, Map.of()));
        Level other = Level.read(levelDat("world", 6, 0, 64, 0, 400, Map.of()));
        WorldLabels.Id id = new WorldLabels.Id("a", 0, 500);
        same("noWorld", World.sameWorld(new WorldLabels.Label("world", before, "a", "", false), null, id));
        same("this", World.sameWorld(new WorldLabels.Label("world", before, "a", "", false), now, id));
        same("id", World.sameWorld(new WorldLabels.Label("world", before, "b", "", false), now, id));
        same("seed", World.sameWorld(new WorldLabels.Label("world", other, "b", "", false), now, id));
        same("seed", World.sameWorld(new WorldLabels.Label("world", other, null, "", false), now, null));
        same("this", World.sameWorld(new WorldLabels.Label("world", before, null, "", false), now, id));
        same("later", World.sameWorld(new WorldLabels.Label("world", further, null, "", false), now, id));
    }

    /** Reading the names in a tar.gz with the dashboard's own reader. */
    static final class WorldArchiveNames {
        static List<String> first(Path archive, int n) throws IOException {
            List<String> out = new ArrayList<>();
            WorldArchive.read(archive, (e, data) -> {
                out.add(e.path());
                return out.size() >= n;
            });
            return out;
        }

        static List<String> all(Path archive) throws IOException {
            List<String> out = new ArrayList<>();
            WorldArchive.read(archive, (e, data) -> {
                out.add(e.path());
                return false;
            });
            return out;
        }
    }
}
