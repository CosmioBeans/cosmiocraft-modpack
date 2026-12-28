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
 * Tests of the server updater (java -jar dashboard.jar update): whole updates on folders made for each test, with a
 * stand-in for a release and one for the network and the machine. The updater's parts on their own are in
 * UpdatePartsTests. Tests.main runs them with its own runner.
 */
final class UpdateTests {
    private UpdateTests() {}

    static void all(Path root, ServerTests.Runner r) {
        r.test("A release's notes as headings, paragraphs and lists", UpdateTests::releaseNotes);
        r.test("Update: install, update, keep the owner's own, roll back twice", () -> cycle(root.resolve("update-cycle")));
        r.test("Update: one that changes only the release's own files keeps a backup, and is undone", () -> releaseOnly(root.resolve("update-release-only")));
        r.test("Update: one that fails part-way is undone", () -> failure(root.resolve("update-failure")));
        r.test("Update: free space first, and downloads no larger than listed", () -> space(root.resolve("update-space")));
        r.test("Update: one for a running server waits for its next start", () -> later(root.resolve("update-later")));
        r.test("Update: new major versions, downloads and the next release's own updater", () -> fetch(root.resolve("update-fetch")));
        r.test("Update on Windows: start.bat and START_COMMAND", () -> windows(root.resolve("update-windows")));
        r.test("Update from the dashboard: the plan as a file, the job, and what the page gets", () -> fromDashboard(root.resolve("update-dashboard")));
        r.test("The newest release: asked again for a page after ten minutes, and at once on the owner's word", () -> newest(root.resolve("update-newest")));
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
    static final class Fake implements UpdateOutside {
        final Map<String, byte[]> files = new HashMap<>();
        final List<String> downloads = new ArrayList<>();
        /** The size each download was asked for with: what the release lists, or 0. */
        final Map<String, Long> sizes = new HashMap<>();
        final List<List<String>> runs = new ArrayList<>();
        long free = Long.MAX_VALUE;
        /** The keys the updater under test pins; none: releases are not signed. */
        ReleaseKeys keys = ReleaseKeys.none();
        boolean running;
        String latest;
        int installStatus;
        boolean nextUpdaterThere;

        @Override
        public void download(String url, Path file, String algorithm, String hex, long size, UpdateOutput.Meter meter) throws IOException {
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
            u.keys = f.keys;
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

    // ---- whole updates ------------------------------------------------------------------------------------------

    /** A server folder as install.sh leaves it before the first update: the tool folder, a world and the owner's mod. */
    private static Path server(Path folder) throws IOException {
        Path s = folder.resolve("server");
        Files.createDirectories(s.resolve("cosmiocraft"));
        write(s.resolve("server.properties"), "#Minecraft server properties\nlevel-name=world\nmotd=CosmioCraft 0.9.0 \\u00a7aopen, NeoForge \\u00a7f1.0\n");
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
        // The message names the release and its NeoForge, also behind a formatting code.
        yes(text(s.resolve("server.properties")).contains("motd=CosmioCraft 1.0.0 \\u00a7aopen, NeoForge \\u00a7f21.1.100\n"),
            "the motd names the release: " + text(s.resolve("server.properties")));
        yes(install.out.contains("Server list message: now names CosmioCraft 1.0.0, NeoForge 21.1.100"), install.out);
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

    /**
     * A release with the mods, files and settings of the one that is in: only its own files and the version are new.
     * It goes in under a running server, and its backup is the one that undoing the last update uses.
     */
    private static void releaseOnly(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();
        update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);
        update(f, s, second(s).make(f), "--apply", "--yes").expect(0);
        same(2, backups(s).size());

        Release third = new Release(s.resolve("cosmiocraft/incoming").resolve(NAME), "1.1.1", "21.1.100").mod("a.jar", "A2").mod("c.jar", "C1");
        third.settings = second(s).settings;
        third.other = second(s).other;
        third.quests.put("chapters/one.snbt", "one v2");
        f.running = true;
        int downloads = f.downloads.size();
        Run up = update(f, s, third.make(f), "--apply", "--yes").expect(0);
        yes(up.out.contains("Nothing to change") && up.out.contains("What they replaced is in"), up.out);
        same(downloads, f.downloads.size());
        yes(state(s).startsWith("version=1.1.1\n"), state(s));
        yes(text(s.resolve("cosmiocraft/release/pack/release.json")).contains("\"1.1.1\""), "the release is the server's current one");
        yes(text(s.resolve("server.properties")).contains("motd=CosmioCraft 1.1.1 "), "the motd names the new release");
        for (String gone : List.of("incoming", "staging", "lock", "pending")) {
            yes(!Files.exists(s.resolve("cosmiocraft").resolve(gone)), gone + " is cleaned up");
        }
        same(3, backups(s).size());
        UpdateBackup bk = backups(s).get(2);
        same("1.1.0", bk.field("from"));
        same("1.1.1", bk.field("to"));
        yes(!Files.exists(bk.dir.resolve("world.tar.gz")), "the world isn't copied: the update doesn't touch it");
        yes(text(bk.dir.resolve("release/pack/release.json")).contains("\"1.1.0\""), "the release it replaced is kept");
        yes(text(bk.dir.resolve("state")).startsWith("version=1.1.0\n"), "the state it replaced is kept");
        yes(text(bk.dir.resolve("files/server.properties")).contains("motd=CosmioCraft 1.1.0 "), "server.properties as it was is kept");
        same(bk.dir, UpdateBackup.undoable(s.resolve("cosmiocraft/backups"), s).dir);

        // The same release again keeps no backup.
        Run again = update(f, s, s.resolve("cosmiocraft/release"), "--apply", "--yes").expect(0);
        yes(again.out.contains("Nothing to change") && !again.out.contains("What they replaced"), again.out);
        same(3, backups(s).size());
        f.running = false;

        // Without that backup, as an earlier updater left the server: the newest one is of the update before, and
        // undoing it would mix two versions' files. Nothing is undone, and the way back is named.
        Path away = folder.resolve("away");
        Files.move(bk.dir, away);
        Run refused = update(f, s, s.resolve("cosmiocraft/release"), "--rollback", "--yes").expect(1);
        yes(refused.err.contains("is of the update from 1.0.0 to 1.1.0") && refused.err.contains("no backup of the update to 1.1.1")
            && refused.err.contains("--version 1.1.0 goes back to 1.1.0"), refused.err);
        yes(state(s).startsWith("version=1.1.1\n"), "state stays");
        same("A2", text(s.resolve("mods/a.jar")));
        yes(!backups(s).get(1).rolledBack(), "the earlier backup isn't marked");
        Files.move(away, bk.dir);

        // Undoing the last update undoes this one: the release, the version and the message as they were.
        Run back = update(f, s, s.resolve("cosmiocraft/release"), "--rollback", "--yes").expect(0);
        yes(back.out.contains("from 1.1.0 to 1.1.1") && back.out.contains("1.1.0's files again"), back.out);
        yes(state(s).startsWith("version=1.1.0\n"), "state as it was");
        yes(text(s.resolve("cosmiocraft/release/pack/release.json")).contains("\"1.1.0\""), "the release as it was");
        yes(text(s.resolve("server.properties")).contains("motd=CosmioCraft 1.1.0 "), "the motd as it was");
        same("A2", text(s.resolve("mods/a.jar")));
        same("C1", text(s.resolve("mods/c.jar")));
        yes(backups(s).get(2).rolledBack(), "the backup is marked");

        // The next one undoes the update before it.
        update(f, s, s.resolve("cosmiocraft/release"), "--rollback", "--yes").expect(0);
        yes(state(s).startsWith("version=1.0.0\n"), "state of the first release");
        same("A1", text(s.resolve("mods/a.jar")));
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
        f.free = UpdateChecks.SPARE;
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
        UpdateLive.copyAtMost(new java.io.ByteArrayInputStream(new byte[10]), out, 10, true, null);
        same(10, out.size());
        try {
            UpdateLive.copyAtMost(new java.io.ByteArrayInputStream(new byte[11]), new java.io.ByteArrayOutputStream(), 10, true, null);
            throw new AssertionError("a download past its listed size went on");
        } catch (UpdateOutside.TooLarge expected) {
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

        // With keys pinned, the release needs a signature of its SHA256SUMS by one of them.
        String sums = new String(f.files.get(base + "SHA256SUMS"), StandardCharsets.UTF_8);
        java.security.KeyPair pair = java.security.KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
        java.security.KeyPair other = java.security.KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
        byte[] encoded = pair.getPublic().getEncoded();
        String pinned = java.util.Base64.getEncoder().encodeToString(java.util.Arrays.copyOfRange(encoded, encoded.length - 32, encoded.length));
        f.keys = ReleaseKeys.parse("{\"keys\": [\"" + pinned + "\"], \"unsigned\": {\"1.1.0\": \"" + "0".repeat(64) + "\"}}");
        int runsBefore = f.runs.size();
        Run unsigned = update(f, s, current, "--yes").expect(1);
        yes(unsigned.err.contains("has no signature") && unsigned.err.contains("Nothing was changed"), unsigned.err);
        f.files.put(base + "SHA256SUMS.sig", (sign(other, sums) + "\n").getBytes(StandardCharsets.UTF_8));
        Run forged = update(f, s, current, "--yes").expect(1);
        yes(forged.err.contains("isn't by one of the pack's keys"), forged.err);
        f.files.put(base + "SHA256SUMS.sig", "not base64 !".getBytes(StandardCharsets.UTF_8));
        update(f, s, current, "--yes").expect(1);
        same(runsBefore, f.runs.size());
        f.files.put(base + "SHA256SUMS.sig", (sign(pair, sums) + "\n").getBytes(StandardCharsets.UTF_8));
        Run trusted = update(f, s, current, "--yes").expect(7);
        yes(trusted.out.contains("Signature: checked."), trusted.out);
        // A changed SHA256SUMS no longer fits its signature.
        f.files.put(base + "SHA256SUMS", (sums + "\n").getBytes(StandardCharsets.UTF_8));
        update(f, s, current, "--yes").expect(1);
        f.files.put(base + "SHA256SUMS", sums.getBytes(StandardCharsets.UTF_8));
        // A release from before signing passes by the checksum of its SHA256SUMS, and only with that one.
        f.files.remove(base + "SHA256SUMS.sig");
        f.keys = ReleaseKeys.parse("{\"keys\": [\"" + pinned + "\"], \"unsigned\": {\"1.2.0\": \""
            + hex("SHA-256", sums.getBytes(StandardCharsets.UTF_8)) + "\"}}");
        update(f, s, current, "--yes").expect(7);
        f.keys = ReleaseKeys.parse("{\"keys\": [\"" + pinned + "\"], \"unsigned\": {\"1.2.0\": \"" + "0".repeat(64) + "\"}}");
        update(f, s, current, "--yes").expect(1);
        same(true, ReleaseKeys.parse("{\"keys\": [], \"unsigned\": {}}").open());
        try {
            ReleaseKeys.parse("{\"keys\": [\"c2hvcnQ=\"], \"unsigned\": {}}");
            throw new AssertionError("a key of the wrong length was read");
        } catch (IllegalArgumentException expected) {
            // a key is 32 bytes
        }
        f.keys = ReleaseKeys.none();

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
        UpdateFetch.unpack(zip, folder.resolve("into"));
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

    /** GitHub's answer for a release, as the dashboard reads it. */
    private static void releaseNotes() {
        same(null, ReleaseNotes.parse(null));
        same(null, ReleaseNotes.parse(" \n"));
        String notes = String.join("\r\n",
            "Venus has a sky, with the [CosmioCraft mod](mods/cosmiocraft/CHANGELOG.md)",
            "0.2.23.",
            "",
            "### For Players",
            "",
            "- **Venus has a sky**: the underside of its clouds, in *square* cells",
            "  that roll and drift.",
            "- The settings screen:",
            "  - `Dark Look`, under Windows, from the",
            "    next start of the game.",
            "  - a second point",
            "  and the item goes on.",
            "",
            "A closing line.",
            "",
            "## For Servers ##",
            "* snake_case_names stay whole",
            "",
            "[1.12.0]: https://example.invalid/compare");
        List<Map<String, Object>> read = ReleaseNotes.parse(notes);
        same(3, read.size());
        same(null, read.get(0).get("title"));
        same(List.of(Map.of("text", List.of("Venus has a sky, with the CosmioCraft mod 0.2.23."))), read.get(0).get("blocks"));
        same("For Players", read.get(1).get("title"));
        same(List.of(
            Map.of("items", List.of(
                Map.of("text", List.of(Map.of("b", "Venus has a sky"),
                    ": the underside of its clouds, in square cells that roll and drift."), "points", List.of()),
                Map.of("text", List.of("The settings screen: and the item goes on."), "points", List.of(
                    List.of(Map.of("c", "Dark Look"), ", under Windows, from the next start of the game."),
                    List.of("a second point"))))),
            Map.of("text", List.of("A closing line."))), read.get(1).get("blocks"));
        same("For Servers", read.get(2).get("title"));
        same(List.of(Map.of("items", List.of(Map.of("text", List.of("snake_case_names stay whole"), "points", List.of())))),
            read.get(2).get("blocks"));
    }

    private static Pack.Reply release(String version) {
        return new Pack.Reply(200, "{\"tag_name\":\"v" + version + "\",\"body\":\"Notes.\\n\\n### For Servers\\n\\n- **One** `two`.\","
            + "\"html_url\":\"https://example.invalid/r\","
            + "\"published_at\":\"2026-01-02T03:04:05Z\"}");
    }

    private static String latestOf(Map<String, Object> status) {
        return Json.string(Json.object(status.get("latest")).get("version"));
    }

    private static void newest(Path folder) throws Exception {
        Path s = folder.resolve("server");
        Path file = s.resolve("cosmiocraft/release/pack/release.json");
        write(file, "{\"name\":\"CosmioCraft\",\"version\":\"1.0.0\",\"repository\":\"example/pack\"}");
        long[] now = {1_800_000_000_000L};
        List<String> asked = new ArrayList<>();
        Pack.Reply[] reply = {release("1.0.0")};
        boolean[] down = {false};
        Pack pack = new Pack(s, repo -> {
            asked.add(repo);
            if (down[0]) throw new IOException("no route");
            return reply[0];
        }, () -> now[0]);

        // A reader that does not ask (the sidebar's notice, the console's commands) never reaches GitHub.
        same(null, pack.status(false).get("latest"));
        same(null, pack.status(false).get("checked"));
        same(0, asked.size());

        // The first reader that asks gets GitHub's answer and the time it was asked.
        Map<String, Object> first = pack.status(true);
        same(List.of("example/pack"), asked);
        same("1.0.0", latestOf(first));
        same(now[0], first.get("checked"));
        same(1767323045000L, Json.object(first.get("latest")).get("published"));
        // The notes come read: a paragraph, then a heading over a list.
        same(List.of(Map.of("blocks", List.of(Map.of("text", List.of("Notes.")))),
            Map.of("title", "For Servers", "blocks", List.of(Map.of("items", List.of(
                Map.of("text", List.of(Map.of("b", "One"), " ", Map.of("c", "two"), "."), "points", List.of())))))),
            Json.object(first.get("latest")).get("notes"));

        // A release that comes out a minute later: a page keeps its answer for ten minutes, then asks again.
        reply[0] = release("1.0.1");
        now[0] += 60_000;
        same("1.0.0", latestOf(pack.status(true)));
        now[0] += Pack.FRESH_MS - 60_000;
        same("1.0.0", latestOf(pack.status(true)));
        same(1, asked.size());
        now[0] += 1;
        Map<String, Object> later = pack.status(true);
        same("1.0.1", latestOf(later));
        same(now[0], later.get("checked"));
        same(2, asked.size());

        // The owner's Check Again asks whatever the answer's age, but twice a minute at most.
        reply[0] = release("1.0.2");
        now[0] += 10_000;
        pack.checkNow();
        same(2, asked.size());
        same("1.0.1", latestOf(pack.status(false)));
        now[0] += Pack.AGAIN_MS;
        pack.checkNow();
        same(3, asked.size());
        same("1.0.2", latestOf(pack.status(false)));

        // GitHub refuses, then cannot be reached: the last answer stays, the page gets the reason, and a page's
        // next reading waits its ten minutes like any other.
        reply[0] = new Pack.Reply(403, "{}");
        now[0] += Pack.AGAIN_MS + 1;
        pack.checkNow();
        Map<String, Object> refusedBy = pack.status(true);
        same(4, asked.size());
        same("1.0.2", latestOf(refusedBy));
        same("github.status", Json.object(refusedBy.get("checkError")).get("code"));
        same(now[0], refusedBy.get("checked"));
        down[0] = true;
        now[0] += Pack.FRESH_MS + 1;
        Map<String, Object> unreachable = pack.status(true);
        same(5, asked.size());
        same("1.0.2", latestOf(unreachable));
        same("github.unreachable", Json.object(unreachable.get("checkError")).get("code"));

        // An answer clears the reason.
        down[0] = false;
        reply[0] = release("1.0.2");
        now[0] += Pack.AGAIN_MS + 1;
        pack.checkNow();
        same(6, asked.size());
        same(null, pack.status(false).get("checkError"));

        // A release that names no repository, or not as owner/name, is asked about nowhere.
        for (String repository : List.of("", ",\"repository\":\"https://example.invalid/pack\"")) {
            write(file, "{\"name\":\"CosmioCraft\",\"version\":\"1.0.0\"" + repository + "}");
            now[0] += Pack.FRESH_MS + 1;
            same(null, pack.status(true).get("repository"));
            pack.checkNow();
        }
        same(6, asked.size());
    }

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
                "#Minecraft server properties\nlevel-name=world\nmotd=CosmioCraft 0.9.0 \\u00a7aopen, NeoForge \\u00a7f1.0\n"), "the other lines as they were: " + text(props));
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

    /**
     * The update as the Server page runs it. The updater writes its plan to the file the dashboard names; the
     * dashboard's job gives the page the plan, where the job is and what stopped it, and an update is an action in the
     * logbook. The launcher here stands in for the update script.
     */
    private static void fromDashboard(Path folder) throws Exception {
        Path s = server(folder);
        Fake f = new Fake();
        update(f, s, first(s).make(f), "--apply", "--install", "--yes").expect(0);

        // A check with the file named writes the plan, and changes nothing.
        Path planFile = folder.resolve("plan.json");
        new Run(f, s, second(s).make(f), "", false, Map.of(UpdateReport.ENV, planFile.toString()), "--apply", "--check").expect(0);
        Map<String, Object> plan = Json.object(Json.parse(text(planFile)));
        same("1.0.0", plan.get("from"));
        same("1.1.0", plan.get("to"));
        same(false, plan.get("nothing"));
        Map<String, Object> mods = Json.object(plan.get("mods"));
        same(List.of("a.jar", "c.jar"), Json.array(mods.get("add")).stream().map(m -> Json.object(m).get("file")).toList());
        same(List.of(true, false), Json.array(mods.get("add")).stream().map(m -> Json.object(m).get("replaces")).toList());
        same(List.of("b.jar"), mods.get("remove"));
        same(List.of("own-mod.jar"), mods.get("own"));
        same(1, Json.array(plan.get("folders")).size());
        same("config/x-server.toml", Json.object(Json.array(plan.get("settings")).get(0)).get("file"));
        yes(!plan.containsKey("neoforge"), "NeoForge stays as it is");
        same("A1", text(s.resolve("mods/a.jar")));

        // The stages the page shows, and the updater's own words for a stop.
        same(Map.of("stage", "start"), PackUpdate.stage(""));
        same(Map.of("stage", "release"), PackUpdate.stage("\n== Downloading CosmioCraft 1.1.0\n"));
        same(Map.of("stage", "compare"), PackUpdate.stage("== Downloading CosmioCraft 1.1.0\n\n== CosmioCraft 1.0.0 -> 1.1.0\n   Mods: 1\n"));
        same(Map.of("stage", "mods", "done", 2, "total", 12), PackUpdate.stage("== Downloading 12 mods\n   [1/12] A\n   [2/12] B\n"));
        same(Map.of("stage", "world"), PackUpdate.stage("== Downloading 1 mod\n   [1/1] A\n\n== Backing up the world (1.2 GB)\n"));
        same(Map.of("stage", "files"), PackUpdate.stage("== Updating\n"));
        // A later release may write these lines in Title Case: the page reads both.
        same(Map.of("stage", "mods", "done", 1, "total", 2), PackUpdate.stage("== Downloading 2 Mods\n   [1/2] A\n"));
        same(Map.of("stage", "packs"), PackUpdate.stage("== Downloading 1 Gun Pack\n"));
        same(Map.of("stage", "world"), PackUpdate.stage("== Backing Up the World (1.2 GB)\n"));
        same(Map.of("stage", "files"), PackUpdate.stage("== Ready for the Next Start\n"));
        same(List.of("+ c.jar"), PackUpdate.planLines("== CosmioCraft 1.0.0 -> 1.1.0\n   Server Folder: /srv\n   + c.jar\n"
            + "   Check Only: Nothing was changed.\n"));
        same("the disk is full. Nothing was changed.", PackUpdate.stopped("== Updating\n\nSTOPPED: the disk is full.\n   Nothing was changed.\n", 1));
        same("no Java was found", PackUpdate.stopped("no Java was found\n", 1));
        same("the updater ended with status 3.", PackUpdate.stopped("", 3));
        same(List.of("Mods: 1 up to date, 2 to add or replace (1 MB), 1 to take out.", "+ c.jar"),
            PackUpdate.planLines("== Downloading CosmioCraft 1.1.0\n== CosmioCraft 1.0.0 -> 1.1.0\n   Server folder: /srv\n"
                + "   Mods: 1 up to date, 2 to add or replace (1 MB), 1 to take out.\n   + c.jar\n   Check only: nothing was changed.\n"));
        Path scripts = s.resolve("cosmiocraft").resolve("release").resolve("server");
        same(List.of("bash", scripts.resolve("update.sh").toString(), "--server-dir", s.toString(), "--yes", "--check"),
            PackUpdate.command(s, false, true, Map.of()));
        List<String> ps = PackUpdate.command(s, true, false, Map.of("SystemRoot", "W"));
        yes(ps.get(0).endsWith("powershell.exe") && ps.contains(scripts.resolve("update.ps1").toString()), ps.toString());
        same(List.of("-ServerDir", s.toString(), "-Yes"), ps.subList(ps.size() - 3, ps.size()));

        // The job. Without the release's update script the page keeps the terminal's way.
        Config config = new Config(s);
        Files.createDirectories(config.data);
        LogBook log = new LogBook(s, java.time.ZoneId.of("UTC"));
        Pack pack = new Pack(s);
        boolean[] gameRuns = {true};
        String[] busy = {null};
        String[] service = {null};
        String[] says = {""};
        int[] status = {0};
        java.util.concurrent.CountDownLatch[] go = {new java.util.concurrent.CountDownLatch(1)};
        List<List<String>> ran = java.util.Collections.synchronizedList(new ArrayList<>());
        PackUpdate job = new PackUpdate(config, pack, new UpdateLock(s), new ActionNotes(config.data, log), new PackUpdate.Server() {
            @Override
            public void refuseBusy() throws RequestError {
                if (busy[0] != null) throw new RequestError(busy[0], "Busy.");
            }

            @Override
            public boolean running() {
                return gameRuns[0];
            }

            @Override
            public String serviceState() {
                return service[0];
            }
        }, (command, dir, env, output) -> {
            ran.add(command);
            Files.writeString(output, says[0]);
            if (command.contains("--check") || command.contains("-Check")) Files.copy(planFile, Path.of(env.get(UpdateReport.ENV)));
            else if (status[0] == 0) write(s.resolve("cosmiocraft/pending/ready"), "version=1.1.0\n");
            go[0].await();
            return status[0];
        });
        same(false, job.toJson().get("can"));
        same("script", job.toJson().get("cannot"));
        refused("update.cannot", () -> job.start("check", null));
        write(scripts.resolve("update.sh"), "#!/bin/sh\n");
        write(scripts.resolve("update.ps1"), "\r\n");
        write(scripts.resolve("dashboard.jar"), "jar");
        same(true, job.toJson().get("can"));
        pack.latest("1.0.0");
        refused("update.none", () -> job.start("check", null));
        pack.latest("1.1.0");
        busy[0] = "backup.busy";
        refused("backup.busy", () -> job.start("update", null));
        busy[0] = null;
        gameRuns[0] = false;
        service[0] = "activating";
        refused("control.busy", () -> job.start("update", null));
        gameRuns[0] = true;
        service[0] = null;
        refused("request.incomplete", () -> job.start("rollback", null));
        same(0, ran.size());

        // A check: the page sees the stage while it runs, then the plan. Nothing goes in the logbook.
        says[0] = "\n== Downloading CosmioCraft 1.1.0\n\n== CosmioCraft 1.0.0 -> 1.1.0\n\n== Downloading 2 mods\n   [1/2] A\n";
        job.start("check", "192.0.2.7");
        for (int i = 0; i < 100 && ran.isEmpty(); i++) Thread.sleep(20);
        Map<String, Object> under = Json.object(job.toJson().get("job"));
        same("check", under.get("kind"));
        same("1.1.0", under.get("version"));
        same("mods", under.get("stage"));
        same(1, under.get("done"));
        refused("update.running", () -> job.start("update", null));
        go[0].countDown();
        for (int i = 0; i < 100 && job.busy(); i++) Thread.sleep(20);
        Map<String, Object> last = Json.object(job.toJson().get("last"));
        same(true, last.get("ok"));
        same("1.1.0", Json.object(last.get("plan")).get("to"));
        yes(!job.toJson().containsKey("job"), "the job has ended");
        yes(ran.get(0).contains("--check") || ran.get(0).contains("-Check"), ran.toString());
        yes(log.newest(10).stream().noneMatch(e -> e.kind().equals(LogBook.DASHBOARD)), "a check is not an action");

        // An update that stops: its reason, and an action in the logbook.
        go[0] = new java.util.concurrent.CountDownLatch(0);
        status[0] = 1;
        says[0] = "== Downloading CosmioCraft 1.1.0\n\nSTOPPED: there isn't enough free space for the downloads.\n   Nothing was changed.\n";
        job.start("update", "192.0.2.7");
        for (int i = 0; i < 100 && job.busy(); i++) Thread.sleep(20);
        last = Json.object(job.toJson().get("last"));
        same(false, last.get("ok"));
        same("there isn't enough free space for the downloads. Nothing was changed.", last.get("message"));
        same("updateFailed", log.newest(10).get(0).detail().get("what"));

        // One that downloads while the game runs waits for the next start; after that there is nothing newer to get.
        status[0] = 0;
        says[0] = "== Ready for the next start\n";
        job.start("update", "192.0.2.7");
        for (int i = 0; i < 100 && job.busy(); i++) Thread.sleep(20);
        last = Json.object(job.toJson().get("last"));
        same(true, last.get("ok"));
        same("waiting", last.get("outcome"));
        LogBook.Event noted = log.newest(10).get(0);
        same("updateDownloaded", noted.detail().get("what"));
        same("1.1.0", noted.detail().get("version"));
        same("192.0.2.7", noted.detail().get("from"));
        refused("update.none", () -> job.start("update", null));
    }

    /** An Ed25519 signature of a text, in base64, as SHA256SUMS.sig holds it. */
    private static String sign(java.security.KeyPair pair, String text) throws Exception {
        java.security.Signature s = java.security.Signature.getInstance("Ed25519");
        s.initSign(pair.getPrivate());
        s.update(text.getBytes(StandardCharsets.UTF_8));
        return java.util.Base64.getEncoder().encodeToString(s.sign());
    }

    private interface Asked {
        void run() throws RequestError;
    }

    private static void refused(String code, Asked asked) {
        try {
            asked.run();
        } catch (RequestError e) {
            same(code, e.problem().code());
            return;
        }
        throw new AssertionError("not refused with " + code);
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
        same(".", UpdateFiles.relative(s, s));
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
                yes(new UpdateServer(u).heldOpen(log), "a log the game has open");
            }
        }
        yes(!new UpdateServer(u).heldOpen(log), "a log nothing has open");
        same("starting\nx".substring(0, Machine.WINDOWS ? 10 : 9), text(log));
        yes(!new UpdateServer(u).heldOpen(s.resolve("logs/missing.log")), "no log");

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
        yes(UpdateLive.lsofNames(lsof, srv, Set.of()), "the server in lsof's list");
        yes(!UpdateLive.lsofNames(lsof, srv, Set.of(200L)), "the updater itself");
        yes(!UpdateLive.lsofNames("p200\nfcwd\nn/srv/mc2\n", srv, Set.of()), "another folder");
        yes(!UpdateLive.lsofNames("", srv, Set.of()), "no Java programs");
    }
}
