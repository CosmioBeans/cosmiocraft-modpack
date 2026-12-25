package cosmiocraft.dashboard;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Tests of the server updater's parts on their own: the config edits, a release's lists and addresses, settings.conf,
 * the lock, the work folders that killed updates leave, a service's folders, and start.sh. Whole updates are in
 * UpdateTests, whose stand-ins for a release and for the machine these use. Tests.main runs them with its own runner.
 */
final class UpdatePartsTests {
    private UpdatePartsTests() {}

    static void all(Path root, ServerTests.Runner r) {
        r.test("Config edits: JSON as the app edits it", UpdatePartsTests::json);
        r.test("Config edits: plain lines and TOML", UpdatePartsTests::linesAndToml);
        r.test("Config edits keep every byte they don't change", () -> bytes(root.resolve("update-bytes")));
        r.test("A release's lists and addresses are checked", () -> releaseChecks(root.resolve("update-release")));
        r.test("The pack's own mods pass the updater's checks", () -> packMods(root.resolve("update-pack")));
        r.test("The sample releases are read or refused as their list says", () -> samples(root.resolve("update-samples")));
        r.test("settings.conf is read and checked", () -> settings(root.resolve("update-settings")));
        r.test("The updater's lock is taken, taken over and let go", () -> lock(root.resolve("update-lock")));
        r.test("Work folders that killed updates left are removed, and nothing else", () -> leftWork(root));
        r.test("A service's ReadWritePaths say whether it may write the backup folder", () -> {
            Path b = Path.of("/mnt/backups/mc");
            yes(UpdateChecks.serviceMayWrite("/srv/minecraft/server -/mnt/backups", b), "under a listed folder, with its -");
            yes(UpdateChecks.serviceMayWrite("/mnt/backups/mc\n", b), "the folder itself");
            yes(!UpdateChecks.serviceMayWrite("/srv/minecraft/server", b), "not listed");
            yes(!UpdateChecks.serviceMayWrite("/mnt/back", b), "a name that only starts the same");
            yes(!UpdateChecks.serviceMayWrite("", b), "none");
        });
        r.test("start.sh as install.sh writes it (lib.sh) is the updater's", UpdatePartsTests::startScriptMatchesLib);
    }

    private static void same(Object want, Object got) {
        if (!Objects.equals(want, got)) throw new AssertionError("wanted <" + want + ">, got <" + got + ">");
    }

    private static void yes(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }

    private static String text(Path file) throws IOException {
        return Files.readString(file, StandardCharsets.UTF_8);
    }

    private static void write(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Files.writeString(file, text, StandardCharsets.UTF_8);
    }

    private static void refusedJson(String text, List<String> path) {
        try {
            ConfigEdit.jsonGet(text, path);
            throw new AssertionError("read " + path + " in " + text);
        } catch (ConfigEdit.JsonException expected) {
            // refused
        }
    }

    // ---- config edits -----------------------------------------------------------------------------------------

    private static final String VEINMINER = """
        {
            "cooldown": 20,
            "hungerPerBlock": 0.0,
            "metrics": true,
            "client": {
                "allow": true,
                "overrides": {
                    "cooldown": null
                }
            }
        }""";

    /** The app's own cases (app/tests/json-config.test.ts): the server's settings are written the same way. */
    private static void json() throws Exception {
        same("true", ConfigEdit.jsonGet(VEINMINER, List.of("metrics")));
        same("0.0", ConfigEdit.jsonGet(VEINMINER, List.of("hungerPerBlock")));
        same("null", ConfigEdit.jsonGet(VEINMINER, List.of("client", "overrides", "cooldown")));
        yes(ConfigEdit.jsonGet(VEINMINER, List.of("client")).contains("\"allow\": true"), "an object as written");
        same(null, ConfigEdit.jsonGet(VEINMINER, List.of("missing")));
        same(null, ConfigEdit.jsonGet(VEINMINER, List.of("client", "missing", "deeper")));
        same(null, ConfigEdit.jsonGet("", List.of("metrics")));
        same(null, ConfigEdit.jsonGet(null, List.of("metrics")));
        same("\"two\"", ConfigEdit.jsonGet("{\"a\": 1, \"a\": \"two\"}", List.of("a")));

        same(VEINMINER.replace("\"metrics\": true", "\"metrics\": false"),
            ConfigEdit.jsonSet(VEINMINER, List.of("metrics"), "false", "\n"));
        same(VEINMINER.replace("\"cooldown\": null", "\"cooldown\": 40"),
            ConfigEdit.jsonSet(VEINMINER, List.of("client", "overrides", "cooldown"), "40", "\n"));
        String added = ConfigEdit.jsonSet(VEINMINER, List.of("client", "require"), "false", "\n");
        yes(added.contains("            \"cooldown\": null\n        },\n        \"require\": false\n    }"), added);
        yes(ConfigEdit.jsonSet(VEINMINER, List.of("dontDisplayUpdates"), "true", "\n")
            .endsWith("    },\n    \"dontDisplayUpdates\": true\n}"), "a member at the top level");
        yes(ConfigEdit.jsonSet(VEINMINER, List.of("client", "colors", "block"), "\"#ff0000\"", "\n")
            .contains("\"colors\": {\"block\": \"#ff0000\"}"), "the objects a path needs");
        same("{\n\t\"a\": 1,\n\t\"b\": {\n\t\t\"c\": true\n\t}\n}",
            ConfigEdit.jsonSet("{\n\t\"a\": 1,\n\t\"b\": {}\n}", List.of("b", "c"), "true", "\n"));
        same("{\"a\": 1, \"b\": 2}", ConfigEdit.jsonSet("{\"a\": 1}", List.of("b"), "2", "\n"));
        same("{\"b\": 2}", ConfigEdit.jsonSet("{}", List.of("b"), "2", "\n"));
        same("{\r\n  \"a\": 1,\r\n  \"b\": 2\r\n}", ConfigEdit.jsonSet("{\r\n  \"a\": 1\r\n}", List.of("b"), "2", "\r\n"));
        same("{\n  \"client\": {\n    \"allow\": false\n  }\n}\n", ConfigEdit.jsonSet("", List.of("client", "allow"), "false", "\n"));
        same("{\n  \"client\": {\n    \"allow\": false\n  }\n}\n", ConfigEdit.jsonSet(null, List.of("client", "allow"), "false", "\n"));

        String braces = "{\"name\": \"a } \\\" { b\", \"x\": 1}";
        same("\"a } \\\" { b\"", ConfigEdit.jsonGet(braces, List.of("name")));
        same("{\"name\": \"a } \\\" { b\", \"x\": 2}", ConfigEdit.jsonSet(braces, List.of("x"), "2", "\n"));
        same("{\"a\": 2}", ConfigEdit.jsonSet("\u00ef\u00bb\u00bf{\"a\": 1}", List.of("a"), "2", "\n").substring(3));

        refusedJson("{\"a\": 1,}", List.of("a"));
        refusedJson("{\"a\": 1} x", List.of("a"));
        refusedJson("// comment\n{\"a\": 1}", List.of("a"));
        refusedJson("[1, 2]", List.of("a"));
        try {
            ConfigEdit.jsonSet(VEINMINER, List.of("metrics", "deeper"), "1", "\n");
            throw new AssertionError("set a member of a value that isn't an object");
        } catch (ConfigEdit.JsonException e) {
            same(ConfigEdit.JsonState.BLOCKED, e.state);
        }

        yes(ConfigEdit.sameJson("{\"a\": [1, 2]}", "{\"a\":[1,2]}"), "spacing doesn't count");
        yes(ConfigEdit.sameJson("0.0", "0"), "numbers compare as numbers");
        yes(!ConfigEdit.sameJson("true", "false"), "different values");
        yes(!ConfigEdit.sameJson("\"a b\"", "\"ab\""), "spaces in strings count");
    }

    /** The app's cases for plain files (app/tests/lines-config.test.ts), and TOML as update.sh and update.ps1 wrote it. */
    private static void linesAndToml() {
        String lines = String.join("\n", "# Whether the sky colour is cached.", "enable_sky_color_caching: true",
            "disableUpdateMessage=false", "  update_notifications = true  ", "# enable_sky_color_caching: commented") + "\n";
        same("true", ConfigEdit.lineGet(lines, "enable_sky_color_caching"));
        same("false", ConfigEdit.lineGet(lines, "disableUpdateMessage"));
        same("true", ConfigEdit.lineGet(lines, "update_notifications"));
        same(null, ConfigEdit.lineGet(lines, "enable_sky"));
        same(null, ConfigEdit.lineGet(lines, "missing"));
        same(null, ConfigEdit.lineGet(null, "missing"));

        String set = "a: 1\n  b = 2\nc=3\na: 4\n";
        set = ConfigEdit.lineSet(set, "a", "=", "x");
        set = ConfigEdit.lineSet(set, "b", ": ", "y");
        set = ConfigEdit.lineSet(set, "c", " = ", "z");
        same("a: 1\n  b = y\nc=z\na: x\n", set);
        same("# BadOptimizations configuration\r\nenable_sky_color_caching: false\r\n",
            ConfigEdit.lineSet("# BadOptimizations configuration\r\n", "enable_sky_color_caching", ": ", "false"));
        same("key: value\n", ConfigEdit.lineSet(null, "key", ": ", "value"));

        String toml = "#Settings\n[general]\n\t#How far\n\tlimit = 16\n\tname = \"x\"\n[general.inner]\n\tlimit = 3\n[other]\n\tlimit = 9\n";
        same("16", ConfigEdit.tomlGet(toml, "general", "limit"));
        same("3", ConfigEdit.tomlGet(toml, "general.inner", "limit"));
        same("\"x\"", ConfigEdit.tomlGet(toml, "general", "name"));
        same(null, ConfigEdit.tomlGet(toml, "general", "limits"));
        same(null, ConfigEdit.tomlGet(toml, "missing", "limit"));
        same(null, ConfigEdit.tomlGet(toml, "", "limit"));
        same(toml.replace("limit = 16", "limit = 32"), ConfigEdit.tomlSet(toml, "general", "limit", "32"));
        same(toml.replace("[other]\n", "[other]\n\tnew = true\n"), ConfigEdit.tomlSet(toml, "other", "new", "true"));
        same(toml + "\n[added]\nkey = 1\n", ConfigEdit.tomlSet(toml, "added", "key", "1"));
        same("[general]\n\tlimit = 1\n", ConfigEdit.tomlSet(null, "general", "limit", "1"));
        same("limit = 1\n", ConfigEdit.tomlSet(null, "", "limit", "1"));
        same("top = 2\r\n[s]\r\n\tk = 1\r\n", ConfigEdit.tomlSet("top = 1\r\n[s]\r\n\tk = 1\r\n", "", "top", "2"));
        // A section whose name has a space is in double quotes, in the file and in the pack's settings alike.
        same("[\"Dog Constants\"]\n\tsafe = true\n",
            ConfigEdit.tomlSet("[\"Dog Constants\"]\n\tsafe = false\n", "\"Dog Constants\"", "safe", "true"));
        same("true", ConfigEdit.tomlGet("[\"Dog Constants\"]\n\tsafe = true\n", "\"Dog Constants\"", "safe"));
        // A key's first copy in its section, as the game reads it; the section's first header.
        same("1", ConfigEdit.tomlGet("[s]\nk = 1\nk = 2\n[s]\nk = 3\n", "s", "k"));
        // Names with spaces, quoted as Quark and The Aether write them.
        String quoted = "[experimental]\n\t\"Variant Selector\" = false\n[\"Data Pack\"]\n\t\"Show message\" = true\n";
        same("false", ConfigEdit.tomlGet(quoted, "experimental", "\"Variant Selector\""));
        same(quoted.replace("= false", "= true"), ConfigEdit.tomlSet(quoted, "experimental", "\"Variant Selector\"", "true"));
        same(quoted.replace("message\" = true", "message\" = false"),
                ConfigEdit.tomlSet(quoted, "\"Data Pack\"", "\"Show message\"", "false"));
        same("[s]\n\t\"A key\" = 1\n", ConfigEdit.tomlSet("[s]\n", "s", "\"A key\"", "1"));
        same("  [ s ]\n  \tk = 1\n", ConfigEdit.tomlSet("  [ s ]\n", "s", "k", "1"));
    }

    /** Bytes outside UTF-8 stay as they were; a UTF-8 value from the release goes in as its bytes. */
    private static void bytes(Path folder) throws IOException {
        Path file = folder.resolve("config").resolve("old.toml");
        Files.createDirectories(file.getParent());
        byte[] before = {'#', ' ', (byte) 0xe9, 't', (byte) 0xe9, '\n', '[', 's', ']', '\n', '\t', 'k', ' ', '=', ' ', '1', '\n'};
        Files.write(file, before);
        String t = ConfigEdit.read(file);
        String value = ConfigEdit.bytes("\"caf\u00e9 \u2192\"");
        ConfigEdit.write(file, ConfigEdit.tomlSet(t, "s", "k", value));
        byte[] after = Files.readAllBytes(file);
        same(HexFormat.of().formatHex(before, 0, 10), HexFormat.of().formatHex(after, 0, 10));
        yes(new String(after, StandardCharsets.ISO_8859_1).endsWith("\tk = " + value + "\n"), "the value's UTF-8 bytes");
        same("\"caf\u00e9 \u2192\"", ConfigEdit.shown(ConfigEdit.tomlGet(ConfigEdit.read(file), "s", "k")));
        same(null, ConfigEdit.read(folder.resolve("missing.toml")));
        ConfigEdit.write(folder.resolve("new").resolve("made.txt"), "a=b\n");
        same("a=b\n", text(folder.resolve("new").resolve("made.txt")));
    }

    private static void releaseChecks(Path folder) throws Exception {
        String r = UpdateTests.REPO;
        yes(UpdateRelease.allowed("https://cdn.modrinth.com/data/a/versions/b/name%20[x].jar", r), "a Modrinth file");
        yes(UpdateRelease.allowed("https://maven.ftb.dev/releases/x/y.jar", r), "FTB's maven");
        yes(UpdateRelease.allowed("https://maven.tamaized.com/releases/x/y.jar", r), "Twilight Forest's maven");
        yes(UpdateRelease.allowed("https://github.com/" + r + "/releases/download/cosmiocraft-0.2.0/a.jar", r), "the pack's release file");
        yes(!UpdateRelease.allowed("http://cdn.modrinth.com/data/a.jar", r), "plain http");
        yes(!UpdateRelease.allowed("https://cdn.modrinth.com.evil.example/a.jar", r), "another host");
        yes(!UpdateRelease.allowed("https://user@cdn.modrinth.com/a.jar", r), "a user name");
        yes(!UpdateRelease.allowed("https://cdn.modrinth.com/a b.jar", r), "a space");
        yes(!UpdateRelease.allowed("https://cdn.modrinth.com/", r), "no path");
        yes(!UpdateRelease.allowed("https://github.com/someone/else/releases/download/v1/a.jar", r), "another repository");
        yes(!UpdateRelease.allowed("https://github.com/" + r + "/archive/main.zip", r), "not a release file");
        yes(!UpdateRelease.allowed("https://github.com/" + r + "/releases/download/v1/a.jar?x=1", r), "a query");
        yes(!UpdateRelease.allowed("https://github.com/" + r + "/releases/download/v1/../../a.jar", r), "a way out");

        UpdateTests.Fake f = new UpdateTests.Fake();
        UpdateTests.Release rel = new UpdateTests.Release(folder.resolve("ok"), "1.2.3", "21.1.1").mod("a.jar", "A").mod("b+[1].jar", "B");
        rel.settings = "config/a.toml\tgeneral\tlimit\t16\t\n../out.toml\tg\tk\t1\tskipped\n";
        rel.other = "json\tconfig/b.json\t[\"client\", \"allow\"]\t\tfalse\tAllow\nlines\tconfig/c.txt\tkey\t: \tv\t\n"
            + "yaml\tconfig/d.yml\tk\t: \tv\tskipped\njson\tconfig/e.json\t[\"a\\\"b\"]\t\t1\tskipped\n";
        UpdateRelease ok = UpdateRelease.read(rel.make(f));
        same("1.2.3", ok.version);
        // Where root gets its own copy of the installer: never the one in the server folder.
        same("https://github.com/" + UpdateTests.REPO + "/releases/tag/v1.2.3", UpdatePart.releasePage(ok));
        same(List.of("a.jar", "b+[1].jar"), ok.mods().stream().map(UpdateRelease.Mod::file).toList());
        same(List.of("config/ftbquests/quests"), ok.mirrors());
        List<UpdateRelease.Setting> s = ok.settings();
        same(3, s.size());
        same("config/a.toml|general|limit", s.get(0).id());
        same("limit in config/a.toml", s.get(0).why());
        same(List.of("client", "allow"), s.get(1).path());
        same("config/b.json|client.allow", s.get(1).id());
        same(": ", s.get(2).separator());

        for (String bad : List.of("../a.jar\t" + "0".repeat(128) + "\t1\t" + UpdateTests.Release.modUrl("a.jar"),
            "a.jar\tnothex\t1\t" + UpdateTests.Release.modUrl("a.jar"),
            "a.jar\t" + "0".repeat(128) + "\t1\thttps://example.com/a.jar",
            "a.jar\t" + "0".repeat(128) + "\tbig\t" + UpdateTests.Release.modUrl("a.jar"),
            "a.zip\t" + "0".repeat(128) + "\t1\t" + UpdateTests.Release.modUrl("a.zip"))) {
            write(rel.dir.resolve("pack/server-mods.tsv"), bad + "\n");
            try {
                ok.mods();
                throw new AssertionError("a release with this mod line was used: " + bad);
            } catch (UpdateRelease.BadRelease expected) {
                // refused
            }
        }
        write(rel.dir.resolve("pack/release.json"), "{\"name\": \"Cosmio Craft\", \"version\": \"1\", \"repository\": \"a/b\"}");
        try {
            UpdateRelease.read(rel.dir);
            throw new AssertionError("a release without NeoForge was read");
        } catch (UpdateRelease.BadRelease expected) {
            // refused
        }
        yes(UpdateRelease.plainPackPath("tacz/gun pack.zip"), "a gun pack");
        yes(!UpdateRelease.plainPackPath("tacz/../x.zip") && !UpdateRelease.plainPackPath("a/b/c.zip")
            && !UpdateRelease.plainPackPath("tacz/x.jar"), "pack paths that the updater never writes");
        same("0c1b59d2f6ffe2cf8e02c1b4b5f0a5d9e6c8e1a36e4b8b8f9ad35eb8a7f4b1c2", UpdateFetch.sha256From(
            "0C1B59D2F6FFE2CF8E02C1B4B5F0A5D9E6C8E1A36E4B8B8F9AD35EB8A7F4B1C2 *CosmioCraft-1.0.0.zip\n", "CosmioCraft-1.0.0.zip"));
        same(null, UpdateFetch.sha256From("abc  CosmioCraft-1.0.0.zip\n", "CosmioCraft-1.0.0.zip"));
    }

    /** Every mod the server gets from the pack's list passes the updater's checks of names and addresses. */
    private static void packMods(Path folder) throws Exception {
        Path repo = Path.of("").toAbsolutePath();
        while (repo != null && !Files.isRegularFile(repo.resolve("pack").resolve("mods.json"))) repo = repo.getParent();
        if (repo == null) return;   // the tests run outside the repository
        Map<String, Object> pack = Json.object(Json.parse(Files.readString(repo.resolve("pack").resolve("mods.json"))));
        StringBuilder tsv = new StringBuilder();
        int count = 0;
        for (Object o : Json.array(pack.get("mods"))) {
            Map<String, Object> m = Json.object(o);
            if (!"included".equals(m.get("status")) || "client".equals(m.get("side"))) continue;
            String url = Json.string(m.get("url"));
            yes(UpdateRelease.allowed(url, UpdateTests.REPO), "the updater refuses " + url);
            String file = Json.string(m.get("filename"));
            if (!file.endsWith(".jar")) continue;
            tsv.append(file).append('\t').append(m.get("sha512")).append('\t').append(((Number) m.get("size")).longValue())
                .append('\t').append(url).append('\t').append(m.get("name")).append('\n');
            count++;
        }
        UpdateTests.Fake f = new UpdateTests.Fake();
        Path dir = new UpdateTests.Release(folder, "1.0.0", "21.1.1").make(f);
        write(dir.resolve("pack/server-mods.tsv"), tsv.toString());
        same(count, UpdateRelease.read(dir).mods().size());
        yes(count > 50, "the pack has its server mods");
    }

    /**
     * tools/release-samples/: what tools/build-release.py makes of a small made-up pack, and that release with one
     * thing wrong at a time. The tools' tests keep the valid one current and the app's tests read the same samples;
     * samples.json says what each reader makes of each.
     */
    private static void samples(Path folder) throws Exception {
        Path repo = Path.of("").toAbsolutePath();
        while (repo != null && !Files.isRegularFile(repo.resolve("tools/release-samples/samples.json"))) repo = repo.getParent();
        if (repo == null) return;   // the tests run outside the repository
        Path home = repo.resolve("tools/release-samples");
        List<Path> valid;
        try (java.util.stream.Stream<Path> files = Files.list(home.resolve("valid/pack"))) {
            valid = files.toList();
        }
        int read = 0;
        int refused = 0;
        for (Object o : Json.array(Json.object(Json.parse(Files.readString(home.resolve("samples.json")))).get("samples"))) {
            Map<String, Object> sample = Json.object(o);
            String name = Json.string(sample.get("name"));
            Path pack = folder.resolve(name).resolve("pack");
            Files.createDirectories(pack);
            for (Path f : valid) Files.copy(f, pack.resolve(f.getFileName()));
            for (Object c : Json.array(sample.get("changes"))) {
                Map<String, Object> change = Json.object(c);
                Path file = pack.resolve(Json.string(change.get("file")));
                if (change.containsKey("remove")) {
                    Files.delete(file);
                } else if (change.containsKey("text")) {
                    write(file, Json.string(change.get("text")));
                } else {
                    String text = Files.readString(file).replace("\r\n", "\n");
                    String find = Json.string(change.get("find"));
                    yes(text.contains(find) && text.indexOf(find) == text.lastIndexOf(find),
                        name + ": " + file.getFileName() + " has what the change looks for once");
                    write(file, text.replace(find, Json.string(change.get("put"))));
                }
            }
            Map<String, Object> want = Json.object(sample.get("updater"));
            String got;
            try {
                UpdateRelease release = UpdateRelease.read(pack.getParent());
                Map<String, Object> counts = new LinkedHashMap<>();
                counts.put("mods", release.mods().size());
                counts.put("packs", release.packs().size());
                counts.put("settings", release.settings().size());
                release.mirrors();
                got = "reads " + counts;
            } catch (UpdateRelease.BadRelease e) {
                got = "refuses: " + e.getMessage();
            }
            if (want.containsKey("reads")) {
                Map<String, Object> counts = new LinkedHashMap<>();
                for (String key : List.of("mods", "packs", "settings")) {
                    counts.put(key, ((Number) Json.object(want.get("reads")).get(key)).intValue());
                }
                same(name + " reads " + counts, name + " " + got);
                read++;
            } else {
                String words = Json.string(want.get("refuses"));
                yes(got.startsWith("refuses: ") && got.contains(words), name + ": expected a refusal with \"" + words + "\", got: " + got);
                refused++;
            }
        }
        yes(read > 0 && refused > 0, "the samples have one the updater reads and one it refuses");
    }

    private static Update.Settings loadSettings(Path server, String conf) throws Exception {
        write(server.resolve("cosmiocraft/settings.conf"), conf);
        Update u = new Update(new UpdateTests.Fake(), new ByteArrayInputStream(new byte[0]), new PrintStream(OutputStream.nullOutputStream()),
            new PrintStream(OutputStream.nullOutputStream()), false, Map.of());
        return u.loadSettings(server.resolve("cosmiocraft/settings.conf"), server);
    }

    private static void settings(Path server) throws Exception {
        Update.Settings s = loadSettings(server, "# comment\r\nSTOP_COMMAND=systemctl stop x\r\nKEEP_BACKUPS = 5\r\nOTHER=1\r\n");
        same("systemctl stop x", s.stopCommand());
        same(5, s.keepBackups());
        same(60, s.warnSeconds());
        yes(s.backupWorld(), "the world is backed up by default");
        same(server.resolve("cosmiocraft/backups").normalize(), s.backups());
        Path elsewhere = server.resolve("elsewhere").toAbsolutePath();
        same(elsewhere, loadSettings(server, "BACKUP_DIR=" + elsewhere + "\nBACKUP_WORLD=No\n").backups());
        yes(!loadSettings(server, "BACKUP_WORLD=No\n").backupWorld(), "BACKUP_WORLD=no");
        for (String bad : List.of("KEEP_BACKUPS=0", "KEEP_BACKUPS=two", "BACKUP_WORLD=maybe", "WARN_SECONDS=-1", "BACKUP_DIR=")) {
            try {
                loadSettings(server, bad + "\n");
                throw new AssertionError("settings.conf with " + bad + " was used");
            } catch (Update.Stop expected) {
                // refused
            }
        }
    }

    private static void leftWork(Path dir) throws IOException {
        Path tool = Files.createDirectories(dir.resolve("left/server/cosmiocraft"));
        Path temp = Files.createDirectories(dir.resolve("left/temp"));
        java.nio.file.attribute.FileTime old =
            java.nio.file.attribute.FileTime.fromMillis(System.currentTimeMillis() - 2 * 24L * 3_600_000);
        Path killedHere = Files.createDirectories(tool.resolve("work.1"));
        write(killedHere.resolve("x"), "x");
        Path killedThere = Files.createDirectories(temp.resolve(Update.TEMP_PREFIX + "2"));
        Files.setLastModifiedTime(killedThere, old);
        Path running = Files.createDirectories(temp.resolve(Update.TEMP_PREFIX + "3"));
        Path someoneElses = Files.createDirectories(temp.resolve("cosmiocraft-4"));
        Files.setLastModifiedTime(someoneElses, old);
        Path mine = Files.createDirectories(temp.resolve(Update.TEMP_PREFIX + "5"));
        Files.setLastModifiedTime(mine, old);
        Update.removeLeftWork(tool, mine);
        yes(!Files.exists(killedHere), "a work folder left in the server's cosmiocraft folder goes");
        yes(!Files.exists(killedThere), "one left in the temporary folder goes once a day old");
        yes(Files.exists(running), "a newer one there may be another server's update: it stays");
        yes(Files.exists(someoneElses), "other names stay");
        yes(Files.exists(mine), "this run's own stays");
    }

    private static void lock(Path server) throws IOException {
        UpdateLock lock = new UpdateLock(server);
        long me = ProcessHandle.current().pid();
        same(UpdateLock.Taken.TAKEN, lock.take());
        same(me, lock.holder());
        same(UpdateLock.Taken.BUSY, lock.take());
        lock.drop();
        yes(!Files.exists(server.resolve("cosmiocraft/lock")), "let go");
        long gone = 4_000_000_000L;
        while (ProcessHandle.of(gone).isPresent()) gone++;
        write(server.resolve("cosmiocraft/lock/pid"), gone + "\n");
        same(UpdateLock.Taken.TAKEN_OVER, lock.take());
        same(me, lock.holder());
        yes(!Files.exists(server.resolve("cosmiocraft/" + UpdateLock.TAKEOVER)), "the take-over folder goes");
        lock.drop();
        // Another updater taking over the same stale lock: this one leaves it, and the lock stays as it is.
        write(server.resolve("cosmiocraft/lock/pid"), gone + "\n");
        Path guard = server.resolve("cosmiocraft/" + UpdateLock.TAKEOVER);
        Files.createDirectories(guard);
        same(UpdateLock.Taken.BUSY, lock.take());
        same(gone, lock.holder());
        // One left by a taker that was killed, over a minute ago: it goes, and the stale lock is taken over.
        Files.setLastModifiedTime(guard, java.nio.file.attribute.FileTime.fromMillis(System.currentTimeMillis() - 120_000));
        same(UpdateLock.Taken.TAKEN_OVER, lock.take());
        same(me, lock.holder());
        yes(!Files.exists(guard), "a left take-over folder goes");
        lock.drop();
        Files.createDirectories(server.resolve("cosmiocraft/lock"));
        same(UpdateLock.Taken.BUSY, lock.take());   // an installer's lock, which has no pid
        write(server.resolve("cosmiocraft/lock/other"), "x");
        lock.drop();
        yes(Files.exists(server.resolve("cosmiocraft/lock/other")), "a folder with other files in it stays");
    }

    /**
     * install.sh writes the first start.sh from lib.sh's start_script, and the updater keeps it up to date with its own
     * copy of the text: the two must stay the same, or every update would rewrite the file.
     */
    private static void startScriptMatchesLib() throws IOException {
        Path repo = Path.of("").toAbsolutePath();
        while (repo != null && !Files.isRegularFile(repo.resolve("server").resolve("lib.sh"))) repo = repo.getParent();
        if (repo == null) return;   // the tests run outside the repository
        String lib = Files.readString(repo.resolve("server").resolve("lib.sh"), StandardCharsets.UTF_8);
        int fn = lib.indexOf("\nstart_script() {\n");
        yes(fn >= 0, "lib.sh has start_script");
        int from = lib.indexOf("cat <<EOF\n", fn) + "cat <<EOF\n".length();
        int to = lib.indexOf("\nEOF\n", from) + 1;
        // The heredoc as the shell prints it: \$ is a $, and $1 the pack's name.
        String shell = lib.substring(from, to).replace("$1", "\u0000").replace("\\$", "$").replace("\u0000", UpdateTests.NAME);
        same(UpdateStartFiles.startScript(UpdateTests.NAME), shell);
    }
}
