package cosmiocraft.dashboard;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.Set;
import java.util.zip.GZIPOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Tests of the server updater (java -jar dashboard.jar update): the config edits, the release's lists, the lock and
 * settings.conf, and whole updates on folders made for each test, with a stand-in for the network and the machine.
 * Tests.main runs them with its own runner.
 */
final class UpdateTests {
    private UpdateTests() {}

    static void all(Path root, ServerTests.Runner r) {
        r.test("Config edits: JSON as the app edits it", UpdateTests::json);
        r.test("Config edits: plain lines and TOML", UpdateTests::linesAndToml);
        r.test("Config edits keep every byte they don't change", () -> bytes(root.resolve("update-bytes")));
        r.test("A release's lists and addresses are checked", () -> releaseChecks(root.resolve("update-release")));
        r.test("The pack's own mods pass the updater's checks", () -> packMods(root.resolve("update-pack")));
        r.test("The sample releases are read or refused as their list says", () -> samples(root.resolve("update-samples")));
        r.test("settings.conf is read and checked", () -> settings(root.resolve("update-settings")));
        r.test("The updater's lock is taken, taken over and let go", () -> lock(root.resolve("update-lock")));
        r.test("Work folders that killed updates left are removed, and nothing else", () -> leftWork(root));
        r.test("A service's ReadWritePaths say whether it may write the backup folder", () -> {
            Path b = Path.of("/mnt/backups/mc");
            yes(Update.serviceMayWrite("/srv/minecraft/server -/mnt/backups", b), "under a listed folder, with its -");
            yes(Update.serviceMayWrite("/mnt/backups/mc\n", b), "the folder itself");
            yes(!Update.serviceMayWrite("/srv/minecraft/server", b), "not listed");
            yes(!Update.serviceMayWrite("/mnt/back", b), "a name that only starts the same");
            yes(!Update.serviceMayWrite("", b), "none");
        });
        r.test("Update: install, update, keep the owner's own, roll back twice", () -> cycle(root.resolve("update-cycle")));
        r.test("Update: one that fails part-way is undone", () -> failure(root.resolve("update-failure")));
        r.test("Update: free space first, and downloads no larger than listed", () -> space(root.resolve("update-space")));
        r.test("Update: one for a running server waits for its next start", () -> later(root.resolve("update-later")));
        r.test("Update: new major versions, downloads and the next release's own updater", () -> fetch(root.resolve("update-fetch")));
        r.test("Update on Windows: start.bat and START_COMMAND", () -> windows(root.resolve("update-windows")));
        r.test("start.sh as install.sh writes it (lib.sh) is the updater's", UpdateTests::startScriptMatchesLib);
        r.test("The dashboard's setup turns RCON on in a server.properties only its owner reads", () -> setup(root.resolve("update-setup")));
        r.test("Update output: colors and meters on a terminal, plain lines elsewhere", () -> terminal(root.resolve("update-terminal")));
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

    private static String hex(String algorithm, byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance(algorithm).digest(bytes));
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

    // ---- releases -----------------------------------------------------------------------------------------------

    static final String REPO = "CosmioBeans/cosmiocraft-modpack";
    static final String NAME = "CosmioCraft";

    /** A release folder: pack/release.json, the server's lists and the quest book, with the downloads put in the fake. */
    static final class Release {
        final Path dir;
        final String version;
        final String neoforge;
        final Map<String, String> mods = new LinkedHashMap<>();
        String settings = "";
        String other = "";
        final Map<String, String> quests = new LinkedHashMap<>();
        boolean questFolder = true;

        Release(Path dir, String version, String neoforge) {
            this.dir = dir;
            this.version = version;
            this.neoforge = neoforge;
        }

        Release mod(String file, String content) {
            mods.put(file, content);
            return this;
        }

        static String modUrl(String file) {
            return "https://cdn.modrinth.com/data/TEST/versions/x/" + file;
        }

        static String installerUrl(String neoforge) {
            return "https://maven.neoforged.net/releases/net/neoforged/neoforge/" + neoforge + "/neoforge-" + neoforge + "-installer.jar";
        }

        Path make(Fake f) throws Exception {
            UpdateBackup.deleteTree(dir);
            byte[] installer = neoforge.getBytes(StandardCharsets.UTF_8);
            write(dir.resolve("pack/release.json"), "{\"name\": \"" + NAME + "\", \"version\": \"" + version + "\", \"repository\": \""
                + REPO + "\", \"minecraft\": \"1.21.1\", \"neoforge\": {\"version\": \"" + neoforge + "\", \"installer_url\": \""
                + installerUrl(neoforge) + "\", \"installer_sha256\": \"" + hex("SHA-256", installer) + "\"}, \"server_java\": 21}\n");
            f.files.put(installerUrl(neoforge), installer);
            StringBuilder tsv = new StringBuilder();
            for (Map.Entry<String, String> m : mods.entrySet()) {
                byte[] b = m.getValue().getBytes(StandardCharsets.UTF_8);
                tsv.append(m.getKey()).append('\t').append(hex("SHA-512", b)).append('\t').append(b.length).append('\t')
                    .append(modUrl(m.getKey())).append('\t').append("Mod ").append(m.getKey()).append('\n');
                f.files.put(modUrl(m.getKey()), b);
            }
            write(dir.resolve("pack/server-mods.tsv"), tsv.toString());
            write(dir.resolve("pack/server-packs.tsv"), "");
            write(dir.resolve("pack/server-settings.tsv"), settings);
            write(dir.resolve("pack/server-other-settings.tsv"), other);
            write(dir.resolve("pack/server-mirror.txt"), "config/ftbquests/quests\n");
            if (questFolder) {
                Files.createDirectories(dir.resolve("pack/server-files/config/ftbquests/quests"));
                for (Map.Entry<String, String> q : quests.entrySet()) {
                    write(dir.resolve("pack/server-files/config/ftbquests/quests").resolve(q.getKey()), q.getValue());
                }
            }
            write(dir.resolve("server/update.sh"), "#!/bin/bash\n");
            write(dir.resolve("server/update.ps1"), "# updater\n");
            return dir;
        }
    }

    /** The network and the machine, as the tests have them. */
    static final class Fake implements Update.Outside {
        final Map<String, byte[]> files = new HashMap<>();
        final List<String> downloads = new ArrayList<>();
        /** The size each download was asked for with: what the release lists, or 0. */
        final Map<String, Long> sizes = new HashMap<>();
        final List<List<String>> runs = new ArrayList<>();
        long free = Long.MAX_VALUE;
        boolean running;
        String latest;
        int installStatus;
        boolean nextUpdaterThere;

        @Override
        public void download(String url, Path file, String algorithm, String hex, long size, Update.Meter meter) throws IOException {
            byte[] b = files.get(url);
            if (b == null) throw new IOException("HTTP 404");
            downloads.add(url);
            sizes.put(url, size);
            meter.start(b.length);
            meter.add(b.length);
            try {
                if (!UpdateTests.hex(algorithm, b).equalsIgnoreCase(hex)) throw new IOException("checksum");
            } catch (IOException e) {
                throw e;
            } catch (Exception e) {
                throw new IOException(e);
            }
            Files.write(file, b);
        }

        @Override
        public long freeSpace(Path folder) {
            return free;
        }

        @Override
        public String latestTag(String repository) throws IOException {
            if (latest == null) throw new IOException("offline");
            return latest;
        }

        @Override
        public String text(String url) throws IOException {
            byte[] b = files.get(url);
            if (b == null) throw new IOException("HTTP 404");
            return new String(b, StandardCharsets.UTF_8);
        }

        @Override
        public boolean serverRunning(Path server) {
            return running;
        }

        @Override
        public int run(List<String> command, Path folder, Map<String, String> env, Path output) throws IOException {
            runs.add(command);
            int at = command.indexOf("--installServer");
            if (at >= 0) {
                // The NeoForge installer: its start arguments, for the version the installer file names.
                String version = Files.readString(folder.resolve("neoforge-installer.jar"), StandardCharsets.UTF_8);
                Path server = folder.resolve(command.get(at + 1)).normalize();   // relative to the folder it runs in
                if (output != null) Files.writeString(output, "installing " + version + "\n");
                if (installStatus != 0) return installStatus;
                Path lib = server.resolve("libraries/net/neoforged/neoforge").resolve(version);
                write(lib.resolve("unix_args.txt"), "-cp x\n");
                write(lib.resolve("win_args.txt"), "-cp x\n");
                write(server.resolve("run.sh"), "neoforge " + version + "\n");
                write(server.resolve("user_jvm_args.txt"), "# installer's own\n");
                write(server.resolve("installer.log"), "log\n");
                return 0;
            }
            int file = Math.max(command.indexOf("-File"), command.indexOf("bash"));
            if (file >= 0) nextUpdaterThere = Files.isRegularFile(Path.of(command.get(file + 1)));
            if (output != null) Files.writeString(output, "");
            return 7;
        }
    }

    /** One run of the updater; its output is kept in out and err. */
    static final class Run {
        String out = "";
        String err = "";
        int status;

        Run(Fake f, Path server, Path release, String answers, boolean windows, Map<String, String> env, String... args)
            throws Exception {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            ByteArrayOutputStream e = new ByteArrayOutputStream();
            Update u = new Update(f, new ByteArrayInputStream(answers.getBytes(StandardCharsets.UTF_8)),
                new PrintStream(o, true, StandardCharsets.UTF_8), new PrintStream(e, true, StandardCharsets.UTF_8), windows, env);
            List<String> a = new ArrayList<>(List.of("--server", server.toString(), "--release", release.toString()));
            a.addAll(List.of(args));
            yes(u.options(a), "options read");
            status = u.run();
            out = o.toString(StandardCharsets.UTF_8);
            err = e.toString(StandardCharsets.UTF_8);
        }

        Run expect(int want) {
            if (status != want) throw new AssertionError("exit status " + status + ", wanted " + want + "\n" + out + "\n" + err);
            return this;
        }
    }

    private static Run update(Fake f, Path server, Path release, String... args) throws Exception {
        return new Run(f, server, release, "", false, Map.of(), args);
    }

    private static void releaseChecks(Path folder) throws Exception {
        String r = REPO;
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

        Fake f = new Fake();
        Release rel = new Release(folder.resolve("ok"), "1.2.3", "21.1.1").mod("a.jar", "A").mod("b+[1].jar", "B");
        rel.settings = "config/a.toml\tgeneral\tlimit\t16\t\n../out.toml\tg\tk\t1\tskipped\n";
        rel.other = "json\tconfig/b.json\t[\"client\", \"allow\"]\t\tfalse\tAllow\nlines\tconfig/c.txt\tkey\t: \tv\t\n"
            + "yaml\tconfig/d.yml\tk\t: \tv\tskipped\njson\tconfig/e.json\t[\"a\\\"b\"]\t\t1\tskipped\n";
        UpdateRelease ok = UpdateRelease.read(rel.make(f));
        same("1.2.3", ok.version);
        // Where root gets its own copy of the installer: never the one in the server folder.
        same("https://github.com/" + REPO + "/releases/tag/v1.2.3", Update.releasePage(ok));
        same(List.of("a.jar", "b+[1].jar"), ok.mods().stream().map(UpdateRelease.Mod::file).toList());
        same(List.of("config/ftbquests/quests"), ok.mirrors());
        List<UpdateRelease.Setting> s = ok.settings();
        same(3, s.size());
        same("config/a.toml|general|limit", s.get(0).id());
        same("limit in config/a.toml", s.get(0).why());
        same(List.of("client", "allow"), s.get(1).path());
        same("config/b.json|client.allow", s.get(1).id());
        same(": ", s.get(2).separator());

        for (String bad : List.of("../a.jar\t" + "0".repeat(128) + "\t1\t" + Release.modUrl("a.jar"),
            "a.jar\tnothex\t1\t" + Release.modUrl("a.jar"),
            "a.jar\t" + "0".repeat(128) + "\t1\thttps://example.com/a.jar",
            "a.jar\t" + "0".repeat(128) + "\tbig\t" + Release.modUrl("a.jar"),
            "a.zip\t" + "0".repeat(128) + "\t1\t" + Release.modUrl("a.zip"))) {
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
        same("0c1b59d2f6ffe2cf8e02c1b4b5f0a5d9e6c8e1a36e4b8b8f9ad35eb8a7f4b1c2", Update.sha256From(
            "0C1B59D2F6FFE2CF8E02C1B4B5F0A5D9E6C8E1A36E4B8B8F9AD35EB8A7F4B1C2 *CosmioCraft-1.0.0.zip\n", "CosmioCraft-1.0.0.zip"));
        same(null, Update.sha256From("abc  CosmioCraft-1.0.0.zip\n", "CosmioCraft-1.0.0.zip"));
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
            yes(UpdateRelease.allowed(url, REPO), "the updater refuses " + url);
            String file = Json.string(m.get("filename"));
            if (!file.endsWith(".jar")) continue;
            tsv.append(file).append('\t').append(m.get("sha512")).append('\t').append(((Number) m.get("size")).longValue())
                .append('\t').append(url).append('\t').append(m.get("name")).append('\n');
            count++;
        }
        Fake f = new Fake();
        Path dir = new Release(folder, "1.0.0", "21.1.1").make(f);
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
        Update u = new Update(new Fake(), new ByteArrayInputStream(new byte[0]), new PrintStream(OutputStream.nullOutputStream()),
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

    // ---- whole updates ------------------------------------------------------------------------------------------

    /** A server folder as install.sh leaves it before the first update: the tool folder, a world and the owner's mod. */
    private static Path server(Path folder) throws IOException {
        Path s = folder.resolve("server");
        Files.createDirectories(s.resolve("cosmiocraft"));
        write(s.resolve("server.properties"), "#Minecraft server properties\nlevel-name=world\nmotd=CosmioCraft 0.9.0 \\u00a7aopen\n");
        write(s.resolve("world/level.dat"), "level");
        write(s.resolve("mods/own-mod.jar"), "theirs");
        write(s.resolve("user_jvm_args.txt"), "-Xmx6G\n");
        return s.toRealPath();
    }

    private static Release first(Path s) {
        Release r = new Release(s.resolve("cosmiocraft/incoming").resolve(NAME), "1.0.0", "21.1.100").mod("a.jar", "A1").mod("b.jar", "B1");
        r.settings = "config/x-server.toml\tgeneral\tlimit\t16\tThe limit for the test\n";
        r.other = "json\tconfig/y.json\t[\"client\", \"allow\"]\t\tfalse\tAllow off\nlines\tconfig/z.txt\tenable\t: \ttrue\t\n";
        r.quests.put("chapters/one.snbt", "one");
        return r;
    }

    private static Release second(Path s) {
        Release r = new Release(s.resolve("cosmiocraft/incoming").resolve(NAME), "1.1.0", "21.1.100").mod("a.jar", "A2").mod("c.jar", "C1");
        r.settings = "config/x-server.toml\tgeneral\tlimit\t32\tThe limit for the test\n";
        r.other = first(s).other;
        r.quests.put("chapters/one.snbt", "one v2");
        return r;
    }

    private static String state(Path s) throws IOException {
        return text(s.resolve("cosmiocraft/state"));
    }

    private static List<UpdateBackup> backups(Path s) throws IOException {
        return UpdateBackup.own(s.resolve("cosmiocraft/backups"), s);
    }

    private static void cycle(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();

        // The install: the pack's files, NeoForge and the settings, with no world backup.
        Run install = update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);
        same("A1", text(s.resolve("mods/a.jar")));
        same("B1", text(s.resolve("mods/b.jar")));
        same("theirs", text(s.resolve("mods/own-mod.jar")));
        yes(install.out.contains("own-mod.jar"), "the owner's mod is named as left in place");
        yes(Files.isRegularFile(s.resolve("libraries/net/neoforged/neoforge/21.1.100/unix_args.txt")), "NeoForge installed");
        same("-Xmx6G\n", text(s.resolve("user_jvm_args.txt")));
        yes(!Files.exists(s.resolve("installer.log")), "the installer's log goes");
        same("[general]\n\tlimit = 16\n", text(s.resolve("config/x-server.toml")));
        same("{\n  \"client\": {\n    \"allow\": false\n  }\n}\n", text(s.resolve("config/y.json")));
        same("enable: true\n", text(s.resolve("config/z.txt")));
        same("one", text(s.resolve("config/ftbquests/quests/chapters/one.snbt")));
        yes(text(s.resolve("server.properties")).contains("motd=CosmioCraft 1.0.0 \\u00a7aopen\n"), "the motd names the release");
        String st = state(s);
        yes(st.startsWith("version=1.0.0\nneoforge=21.1.100\nmod=a.jar\nmod=b.jar\n"), st);
        yes(st.contains("setting=config/x-server.toml|general|limit\t16\n") && st.contains("setting=config/y.json|client.allow\tfalse\n"), st);
        yes(text(s.resolve("cosmiocraft/release/pack/release.json")).contains("\"1.0.0\""), "the release is the server's current one");
        for (String gone : List.of("incoming", "staging", "lock", "pending")) {
            yes(!Files.exists(s.resolve("cosmiocraft").resolve(gone)), gone + " is cleaned up");
        }
        same(1, backups(s).size());
        same("none", backups(s).get(0).field("from"));
        yes(!Files.exists(backups(s).get(0).dir.resolve("world.tar.gz")), "an install doesn't back up the world");
        same(1, f.runs.size());

        // While another update holds the lock, this one leaves that update's folders alone.
        UpdateLock other = new UpdateLock(s);
        same(UpdateLock.Taken.TAKEN, other.take());
        write(s.resolve("cosmiocraft/staging/a.jar"), "theirs");
        write(s.resolve("cosmiocraft/incoming/release.json"), "theirs");
        Run busy = update(f, s, s.resolve("cosmiocraft/release"), "--apply", "--yes").expect(1);
        yes(busy.err.contains("another update is running"), busy.err);
        yes(Files.exists(s.resolve("cosmiocraft/staging/a.jar"))
            && Files.exists(s.resolve("cosmiocraft/incoming/release.json")), "the other update's folders stay");
        other.drop();

        // Running it again changes nothing.
        Run again = update(f, s, s.resolve("cosmiocraft/release"), "--apply", "--yes").expect(0);
        yes(again.out.contains("Nothing to change"), again.out);
        same(1, backups(s).size());

        // The update: a changed mod, one taken out, one added, and the owner's own setting kept.
        write(s.resolve("config/x-server.toml"), "[general]\n\tlimit = 20\n\tmine = 1\n");
        int before = f.downloads.size();
        Run up = update(f, s, second(s).make(f), "--apply", "--yes").expect(0);
        same("A2", text(s.resolve("mods/a.jar")));
        yes(!Files.exists(s.resolve("mods/b.jar")), "b.jar taken out");
        same("C1", text(s.resolve("mods/c.jar")));
        same("theirs", text(s.resolve("mods/own-mod.jar")));
        same("[general]\n\tlimit = 20\n\tmine = 1\n", text(s.resolve("config/x-server.toml")));
        yes(up.out.contains("Kept the server's own setting: limit = 20"), up.out);
        same("one v2", text(s.resolve("config/ftbquests/quests/chapters/one.snbt")));
        yes(text(s.resolve("server.properties")).contains("motd=CosmioCraft 1.1.0 "), "the motd names the new release");
        same(List.of(Release.modUrl("a.jar"), Release.modUrl("c.jar")), f.downloads.subList(before, f.downloads.size()));
        same(1, f.runs.size());   // NeoForge is the same
        same(2, backups(s).size());
        UpdateBackup bk = backups(s).get(1);
        same("1.0.0", bk.field("from"));
        same("1.1.0", bk.field("to"));
        yes(Files.isRegularFile(bk.dir.resolve("world.tar.gz")), "the world is backed up");
        same("A1", text(bk.dir.resolve("mods/a.jar")));
        same("B1", text(bk.dir.resolve("mods/b.jar")));
        yes(state(s).startsWith("version=1.1.0\n"), "state");
        // The owner's value stays the one the pack last set, so a later release can still tell it was changed.
        yes(state(s).contains("setting=config/x-server.toml|general|limit\t32\n"), state(s));

        // Rolling back puts the 1.0.0 files back, and leaves the server stopped.
        Run back = update(f, s, s.resolve("cosmiocraft/release"), "--rollback", "--yes").expect(0);
        yes(back.out.contains("1.0.0's files again"), back.out);
        same("A1", text(s.resolve("mods/a.jar")));
        same("B1", text(s.resolve("mods/b.jar")));
        yes(!Files.exists(s.resolve("mods/c.jar")), "c.jar taken out again");
        same("one", text(s.resolve("config/ftbquests/quests/chapters/one.snbt")));
        yes(text(s.resolve("server.properties")).contains("motd=CosmioCraft 1.0.0 "), "the motd as it was");
        yes(state(s).startsWith("version=1.0.0\n"), "state as it was");
        yes(text(s.resolve("cosmiocraft/release/pack/release.json")).contains("\"1.0.0\""), "the release as it was");
        yes(backups(s).get(1).rolledBack(), "the backup is marked");

        // A second rollback undoes the install, and leaves the owner's mod and the world.
        update(f, s, s.resolve("cosmiocraft/release"), "--rollback", "--yes").expect(0);
        yes(!Files.exists(s.resolve("mods/a.jar")) && !Files.exists(s.resolve("mods/b.jar")), "the pack's mods are out");
        same("theirs", text(s.resolve("mods/own-mod.jar")));
        yes(!Files.exists(s.resolve("cosmiocraft/state")), "no state");
        yes(!Files.exists(s.resolve("config/ftbquests/quests")), "the quest book is out");
        same("level", text(s.resolve("world/level.dat")));
        Run none = update(f, s, s.resolve("cosmiocraft/release"), "--rollback", "--yes").expect(1);
        yes(none.err.contains("no update to undo"), none.err);
    }

    private static void failure(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();
        update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);
        String stateBefore = state(s);

        // The quest book is missing from the release: the update stops after the mods have changed, and is undone.
        Release broken = second(s);
        broken.questFolder = false;
        Run r = update(f, s, broken.make(f), "--apply", "--yes").expect(1);
        yes(r.err.contains("Putting the old files back") && r.err.contains("STOPPED"), r.err);
        same("A1", text(s.resolve("mods/a.jar")));
        same("B1", text(s.resolve("mods/b.jar")));
        yes(!Files.exists(s.resolve("mods/c.jar")), "the new mod is out");
        same("one", text(s.resolve("config/ftbquests/quests/chapters/one.snbt")));
        same(stateBefore, state(s));
        yes(backups(s).get(1).rolledBack(), "the backup says it was undone");
        yes(!Files.exists(s.resolve("cosmiocraft/staging")) && !Files.exists(s.resolve("cosmiocraft/lock")), "cleaned up");

        // NeoForge doesn't install: its start files are put back.
        f.installStatus = 1;
        Release nf = second(s);
        Release newer = new Release(nf.dir, "1.1.0", "21.1.200");
        newer.mods.putAll(nf.mods);
        newer.settings = nf.settings;
        newer.other = nf.other;
        newer.quests.putAll(nf.quests);
        write(s.resolve("run.sh"), "neoforge 21.1.100\n");
        Run n = update(f, s, newer.make(f), "--apply", "--yes").expect(1);
        yes(n.err.contains("NeoForge didn't install"), n.err);
        same("neoforge 21.1.100\n", text(s.resolve("run.sh")));
        same("-Xmx6G\n", text(s.resolve("user_jvm_args.txt")));
        same("A1", text(s.resolve("mods/a.jar")));
        same(stateBefore, state(s));

        // An update killed while it copied the world left a folder without a manifest, which names this server; another
        // server's, sharing the backup folder, stays, and so does a folder whose manifest.part names no server.
        Path backupDir = s.resolve("cosmiocraft/backups");
        Path killed = backupDir.resolve("cosmiocraft-2026-01-01_00-00-00");
        write(killed.resolve(UpdateBackup.PART), "server=" + s + "\n");
        write(killed.resolve("world.tar.gz.part"), "half");
        Path others = backupDir.resolve("cosmiocraft-2026-01-01_00-00-01");
        write(others.resolve(UpdateBackup.PART), "server=" + s.resolveSibling("another server") + "\n");
        Path unnamed = backupDir.resolve("cosmiocraft-2026-01-01_00-00-02");
        write(unnamed.resolve(UpdateBackup.PART), "");
        same(List.of(killed), UpdateBackup.unfinished(backupDir, s));

        // With the release whole and NeoForge installing, the same update goes in.
        f.installStatus = 0;
        int count = backups(s).size();
        update(f, s, newer.make(f), "--apply", "--yes").expect(0);
        same(3, count);
        same(3, backups(s).size());   // KEEP_BACKUPS
        yes(!Files.exists(killed) && Files.isDirectory(others) && Files.isDirectory(unnamed), "only this server's unfinished backup goes");
        for (UpdateBackup b : backups(s)) yes(!Files.exists(b.dir.resolve(UpdateBackup.PART)), "a begun backup has no manifest.part: " + b.dir);
        yes(!backups(s).get(2).rolledBack() && "1.1.0".equals(backups(s).get(2).field("to")), "the newest backup is this update's");
        same("C1", text(s.resolve("mods/c.jar")));
        same("neoforge 21.1.200\n", text(s.resolve("run.sh")));
        same("-Xmx6G\n", text(s.resolve("user_jvm_args.txt")));
        yes(state(s).startsWith("version=1.1.0\nneoforge=21.1.200\n"), state(s));
    }

    private static void space(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();
        update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);
        write(s.resolve("world/level.dat"), "level");
        String stateBefore = state(s);

        // Too little room for the downloads and the world's backup: nothing is downloaded, nothing changes.
        f.free = Update.SPARE;
        int downloaded = f.downloads.size();
        Run r = update(f, s, second(s).make(f), "--apply", "--yes").expect(1);
        yes(r.err.contains("isn't enough free space for the downloads and the world's backup"), r.err);
        same(downloaded, f.downloads.size());
        same(stateBefore, state(s));
        same("A1", text(s.resolve("mods/a.jar")));

        // With room, it goes in, and each mod's download is held to the size the release lists.
        f.free = Long.MAX_VALUE;
        update(f, s, second(s).make(f), "--apply", "--yes").expect(0);
        same((long) "C1".length(), f.sizes.get(Release.modUrl("c.jar")));

        // A download that sends more than that stops there.
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        Update.copyAtMost(new java.io.ByteArrayInputStream(new byte[10]), out, 10, true, null);
        same(10, out.size());
        try {
            Update.copyAtMost(new java.io.ByteArrayInputStream(new byte[11]), new java.io.ByteArrayOutputStream(), 10, true, null);
            throw new AssertionError("a download past its listed size went on");
        } catch (Update.TooLarge expected) {
            yes(expected.getMessage().contains("the release lists"), expected.getMessage());
        }
    }

    private static void later(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();
        write(s.resolve("update.sh"), "#!/bin/sh\n");   // what install.sh leaves without a system service
        update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);
        yes(text(s.resolve("start.sh")).contains("cosmiocraft/pending/" + NAME + "/server/update.sh\" --server-dir \"$here\" --at-start"),
            "start.sh puts a waiting update in");
        // The Java the updater runs on, which start.sh puts first on PATH.
        same(ProcessHandle.current().info().command().orElseThrow() + "\n", text(s.resolve("cosmiocraft/java.txt")));
        yes(text(s.resolve("start.sh")).contains("cat \"$here/cosmiocraft/java.txt\""), "start.sh reads java.txt");

        f.running = true;
        Run check = update(f, s, second(s).make(f), "--apply", "--check").expect(0);
        yes(check.out.contains("Check only") && check.out.contains("+ c.jar") && check.out.contains("- b.jar"), check.out);
        same("A1", text(s.resolve("mods/a.jar")));

        Run wait = update(f, s, second(s).make(f), "--apply", "--yes").expect(0);
        yes(wait.out.contains("Ready for the next start"), wait.out);
        same("A1", text(s.resolve("mods/a.jar")));
        String ready = text(s.resolve("cosmiocraft/pending/ready"));
        yes(ready.startsWith("version=1.1.0\nfrom=1.0.0\nsince="), ready);
        same("A2", text(s.resolve("cosmiocraft/pending/files/a.jar")));
        same("C1", text(s.resolve("cosmiocraft/pending/files/c.jar")));
        yes(Files.isRegularFile(s.resolve("cosmiocraft/pending").resolve(NAME).resolve("pack/release.json")), "the release waits too");
        same(1, backups(s).size());   // no backup until it goes in
        int downloads = f.downloads.size();

        // At the start the game isn't running yet, and the update goes in from what was downloaded.
        Run notReady = update(f, s, s.resolve("cosmiocraft/release"), "--at-start").expect(1);
        yes(notReady.err.contains("only the update that waits"), notReady.err);
        f.running = false;
        Path waiting = s.resolve("cosmiocraft/pending").resolve(NAME);
        Run start = update(f, s, waiting, "--at-start").expect(0);
        yes(start.out.contains("The server starts now"), start.out);
        same("A2", text(s.resolve("mods/a.jar")));
        same("C1", text(s.resolve("mods/c.jar")));
        yes(!Files.exists(s.resolve("mods/b.jar")), "b.jar out");
        same(downloads, f.downloads.size());
        yes(!Files.exists(s.resolve("cosmiocraft/pending")), "nothing waits any more");
        yes(text(s.resolve("cosmiocraft/release/pack/release.json")).contains("\"1.1.0\""), "1.1.0 is the current release");
        yes(state(s).startsWith("version=1.1.0\n"), "state");
        // With nothing waiting, the start goes ahead at once.
        update(f, s, s.resolve("cosmiocraft/release"), "--at-start").expect(0);
    }

    private static void fetch(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();
        update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);
        Path current = s.resolve("cosmiocraft/release");

        Run offline = update(f, s, current, "--yes").expect(1);
        yes(offline.err.contains("couldn't ask GitHub"), offline.err);

        f.latest = "v2.0.0";
        Run major = update(f, s, current, "--yes").expect(1);
        yes(major.err.contains("new major version") && major.err.contains("--version 2.0.0"), major.err);
        Run no = new Run(f, s, current, "n\n", false, Map.of()).expect(1);
        yes(no.err.contains("nothing was changed"), no.err);

        // The newest release is this one: the server is checked against it.
        f.latest = "v1.0.0";
        Run same = update(f, s, current, "--yes").expect(0);
        yes(same.out.contains("Nothing to change"), same.out);

        // A newer one is downloaded, checked, unpacked, and applied by its own updater.
        f.latest = "v1.2.0";
        Path built = folder.resolve("built");
        new Release(built.resolve(NAME), "1.2.0", "21.1.100").mod("a.jar", "A3").make(new Fake());
        ByteArrayOutputStream tgz = new ByteArrayOutputStream();
        try (Backups.Tar tar = new Backups.Tar(new GZIPOutputStream(tgz))) {
            tar.addTree(built, built.resolve(NAME), Set.of());
        }
        String base = "https://github.com/" + REPO + "/releases/download/v1.2.0/";
        f.files.put(base + NAME + "-1.2.0.tar.gz", tgz.toByteArray());
        Run missing = update(f, s, current, "--yes").expect(1);
        yes(missing.err.contains("no release 1.2.0"), missing.err);
        f.files.put(base + "SHA256SUMS", (hex("SHA-256", tgz.toByteArray()) + "  " + NAME + "-1.2.0.tar.gz\n").getBytes(StandardCharsets.UTF_8));
        Run handed = update(f, s, current, "--yes").expect(7);
        List<String> cmd = f.runs.get(f.runs.size() - 1);
        same("bash", cmd.get(0));
        yes(cmd.get(1).endsWith(Path.of("incoming", NAME, "server", "update.sh").toString()), cmd.toString());
        same(List.of("--server-dir", s.toString(), "--apply", "--have-lock", "--yes"), cmd.subList(2, cmd.size()));
        yes(f.nextUpdaterThere, "the next updater was unpacked");
        yes(!Files.exists(s.resolve("cosmiocraft/incoming")) && !Files.exists(s.resolve("cosmiocraft/lock")), "cleaned up");
        yes(handed.out.contains("Downloading " + NAME + " 1.2.0"), handed.out);

        // A damaged download is refused; so is an archive with a way out of its folder.
        f.files.put(base + NAME + "-1.2.0.tar.gz", "damaged".getBytes(StandardCharsets.UTF_8));
        Run damaged = update(f, s, current, "--yes").expect(1);
        yes(damaged.err.contains("couldn't download") && damaged.err.contains("Nothing was changed"), damaged.err);
        Path zip = folder.resolve("evil.zip");
        try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(zip))) {
            z.putNextEntry(new ZipEntry("../evil.txt"));
            z.write('x');
            z.closeEntry();
        }
        Files.createDirectories(folder.resolve("into"));
        Update.unpack(zip, folder.resolve("into"));
        yes(!Files.exists(folder.resolve("evil.txt")), "nothing written outside");
        try (var left = Files.list(folder.resolve("into"))) {
            same(0L, left.count());
        }

        // A release from a file: on Windows a .zip, handed to its update.ps1.
        Path release = folder.resolve("CosmioCraft-1.3.0.zip");
        Path built13 = folder.resolve("built13");
        new Release(built13.resolve(NAME), "1.3.0", "21.1.100").mod("a.jar", "A4").make(new Fake());
        try (ZipOutputStream z = new ZipOutputStream(Files.newOutputStream(release));
             var walk = Files.walk(built13)) {
            for (Path p : walk.filter(Files::isRegularFile).toList()) {
                z.putNextEntry(new ZipEntry(built13.relativize(p).toString().replace('\\', '/')));
                z.write(Files.readAllBytes(p));
                z.closeEntry();
            }
        }
        new Run(f, s, current, "", true, Map.of("SystemRoot", "C:\\Windows"), "--from", release.toString(), "--yes").expect(7);
        cmd = f.runs.get(f.runs.size() - 1);
        yes(cmd.get(0).endsWith("powershell.exe"), cmd.toString());
        yes(cmd.contains("-File") && cmd.get(cmd.indexOf("-File") + 1).endsWith("update.ps1"), cmd.toString());
        same(List.of("-ServerDir", s.toString(), "-Apply", "-HaveLock", "-Yes"), cmd.subList(cmd.size() - 5, cmd.size()));
        yes(f.nextUpdaterThere, "the next updater was unpacked");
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
        String shell = lib.substring(from, to).replace("$1", "\u0000").replace("\\$", "$").replace("\u0000", NAME);
        same(Update.startScript(NAME), shell);
    }

    /** The setup command the installers run: RCON on, with a long random password that only the file's owner reads. */
    private static void setup(Path folder) throws Exception {
        Path s = server(folder);
        Path props = s.resolve("server.properties");
        PrintStream was = System.out;
        try {
            System.setOut(new PrintStream(OutputStream.nullOutputStream()));
            same(0, Main.setup(s, 8443, ""));
            java.util.Properties p = ServerProperties.read(props);
            same("true", p.getProperty("enable-rcon"));
            yes(p.getProperty("rcon.password", "").length() >= 40, "a long random password");
            yes(text(props).replace("\r\n", "\n").startsWith(
                "#Minecraft server properties\nlevel-name=world\nmotd=CosmioCraft 0.9.0 \\u00a7aopen\n"), "the other lines as they were: " + text(props));
            yes(Files.isRegularFile(s.resolve("cosmiocraft/dashboard.conf")), "dashboard.conf");
            if (!Machine.WINDOWS) {
                same("rw-------", java.nio.file.attribute.PosixFilePermissions.toString(Files.getPosixFilePermissions(props)));
            }
            String before = text(props);
            same(0, Main.setup(s, 8443, ""));
            same(before, text(props));
        } finally {
            System.setOut(was);
        }
    }

    private static void terminal(Path folder) throws Exception {
        Path plain = server(folder.resolve("plain"));
        Fake f = new Fake();
        Run p = update(f, plain, first(plain).make(f), "--apply", "--install", "--yes").expect(0);
        // (println ends lines with \r\n on Windows: a meter's carriage return is one without a line feed after it.)
        yes(!p.out.contains("\u001b") && !rewrites(p.out) && !p.err.contains("\u001b"), "no escape codes or carriage returns:\n" + p.out);
        yes(p.out.contains("\n   [1/"), "each download's label on a line of its own:\n" + p.out);

        Path term = server(folder.resolve("terminal"));
        Fake g = new Fake();
        Run c = new Run(g, term, first(term).make(g), "", false, Map.of("COSMIOCRAFT_TERMINAL", "60", "COSMIOCRAFT_COLOR", "1"),
            "--apply", "--install", "--yes").expect(0);
        yes(c.out.contains("\u001b[1;36m== Downloading"), "a step in color:\n" + c.out);
        yes(c.out.contains("\r   [1/"), "a meter rewritten in place:\n" + c.out);
        // A meter's line wider than the terminal would wrap, and a carriage return can't go back up to rewrite it.
        java.util.regex.Matcher meter = Pattern.compile("\r(?!\n)([^\r\n]*)").matcher(c.out);
        while (meter.find()) yes(meter.group(1).length() < 60, "a meter no wider than the terminal: " + meter.group(1));

        // Only a terminal gets colors, whatever else says so.
        Path piped = server(folder.resolve("piped"));
        Fake h = new Fake();
        Run q = new Run(h, piped, first(piped).make(h), "", false, Map.of("COSMIOCRAFT_COLOR", "1"), "--apply", "--install", "--yes")
            .expect(0);
        yes(!q.out.contains("\u001b") && !rewrites(q.out), "no terminal, no colors:\n" + q.out);
    }

    private static boolean rewrites(String out) {
        return Pattern.compile("\r(?!\n)").matcher(out).find();
    }

    private static void windows(Path folder) throws Exception {
        Path s = server(folder);
        String old = "start \"" + NAME + " server\" /D \"" + s + "\" run.bat nogui";
        write(s.resolve("cosmiocraft/settings.conf"), "# settings\r\nSTART_COMMAND=" + old + "\r\nKEEP_BACKUPS=3\r\n");
        Fake f = new Fake();
        new Run(f, s, first(s).make(f), "", true, Map.of(), "--apply", "--install", "--yes").expect(0);
        String bat = text(s.resolve("start.bat"));
        yes(bat.contains("\\pending\\" + NAME + "\\server\\update.ps1\" -ServerDir \"%~dp0.\" -AtStart") && bat.contains("\r\n"), bat);
        yes(bat.indexOf("cosmiocraft\\java-path.bat") > bat.indexOf("-AtStart") && bat.indexOf("cosmiocraft\\java-path.bat") < bat.indexOf("call \"%~dp0run.bat\""),
            "start.bat puts the checked Java first after the update and before run.bat: " + bat);
        String helper = text(s.resolve("cosmiocraft/java-path.bat"));
        yes(helper.contains("\"%~dp0java.txt\"") && helper.contains("chcp 65001") && helper.contains("\r\n"), helper);
        yes(Files.isRegularFile(s.resolve("libraries/net/neoforged/neoforge/21.1.100/win_args.txt")), "NeoForge for Windows");
        // Java's launcher on Windows reads its command line in the ANSI code page: the installer gets the server folder
        // and its temporary folder relative to the folder it runs in, never a path with the user's name in it.
        List<String> installer = f.runs.get(f.runs.size() - 1);
        String target = installer.get(installer.indexOf("--installServer") + 1);
        yes(!Path.of(target).isAbsolute() && target.startsWith(".."), "the server folder, relative: " + installer);
        same("-Djava.io.tmpdir=neoforge-temp", installer.get(1));
        same(".", Update.relative(s, s));
        same("# settings\r\nSTART_COMMAND=start \"" + NAME + " server\" /D \"" + s + "\" start.bat nogui\r\nKEEP_BACKUPS=3\r\n",
            text(s.resolve("cosmiocraft/settings.conf")));
        yes(!Files.exists(s.resolve("start.sh")), "no start.sh on Windows");

        // The game's log, held open the way its logger holds it (RandomAccessFile), while the updater watches the start.
        Update u = new Update(f, new ByteArrayInputStream(new byte[0]), new PrintStream(OutputStream.nullOutputStream()),
            new PrintStream(OutputStream.nullOutputStream()), true, Map.of());
        Path log = s.resolve("logs/latest.log");
        write(log, "starting\n");
        if (Machine.WINDOWS) {
            try (java.io.RandomAccessFile open = new java.io.RandomAccessFile(log.toFile(), "rw")) {
                open.seek(open.length());
                open.write('x');
                yes(u.heldOpen(log), "a log the game has open");
            }
        }
        yes(!u.heldOpen(log), "a log nothing has open");
        same("starting\nx".substring(0, Machine.WINDOWS ? 10 : 9), text(log));
        yes(!u.heldOpen(s.resolve("logs/missing.log")), "no log");

        // A game that is starting (its log open, its world not loaded yet, so session.lock free): the update waits for
        // the next start instead of changing the files under it.
        if (Machine.WINDOWS) {
            try (java.io.RandomAccessFile open = new java.io.RandomAccessFile(log.toFile(), "rw")) {
                open.seek(open.length());
                Run starting = new Run(f, s, second(s).make(f), "", true, Map.of(), "--apply", "--yes").expect(0);
                yes(starting.out.contains("Ready for the next start"), starting.out);
                same("A1", text(s.resolve("mods/a.jar")));
            }
        }

        // macOS: lsof's list of Java programs and their working folders.
        Path srv = Path.of("/srv/mc");
        String lsof = "p100\nfcwd\nn/home/a\np200\nfcwd\nn/srv/mc\n";
        yes(Update.lsofNames(lsof, srv, Set.of()), "the server in lsof's list");
        yes(!Update.lsofNames(lsof, srv, Set.of(200L)), "the updater itself");
        yes(!Update.lsofNames("p200\nfcwd\nn/srv/mc2\n", srv, Set.of()), "another folder");
        yes(!Update.lsofNames("", srv, Set.of()), "no Java programs");
    }
}
