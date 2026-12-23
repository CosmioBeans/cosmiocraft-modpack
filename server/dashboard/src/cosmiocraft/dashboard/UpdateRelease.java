package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A release of the pack as the server updater reads it: the folder unpacked from CosmioCraft-x.y.z.tar.gz or .zip,
 * with pack/release.json and the server's lists that tools/build-release.py writes beside it. Every name and address
 * in the lists is checked here, so that a damaged or altered release changes nothing.
 */
final class UpdateRelease {
    /** Thrown for a release that can't be used; the message says why, for the updater's STOPPED line. */
    static final class BadRelease extends IOException {
        BadRelease(String message) {
            super(message);
        }
    }

    /** A mod for the server's mods folder (pack/server-mods.tsv). */
    record Mod(String file, String sha512, long size, String url, String name) {}

    /** A file in another folder of the server, such as a gun pack in tacz/ (pack/server-packs.tsv). */
    record PackFile(String folder, String file, String sha512, long size, String url, String name) {
        /** folder/file, as cosmiocraft/state and the backup's manifest have it. */
        String path() {
            return folder + "/" + file;
        }
    }

    /**
     * A setting in a mod's config file. kind: toml, json or lines. target: the key (toml, lines) or the JSON path's
     * names; section: TOML only; separator: lines only. The texts are in ConfigEdit's byte-for-character form.
     */
    record Setting(String kind, String file, String section, List<String> path, String key, String separator,
                   String value, String why) {
        /** Its name in messages and in cosmiocraft/state: the key, or the JSON path's names joined by dots. */
        String name() {
            return kind.equals("json") ? String.join(".", path) : key;
        }

        /** Its id in cosmiocraft/state: file|section|key (TOML) or file|name. */
        String id() {
            return kind.equals("toml") ? file + "|" + section + "|" + key : file + "|" + name();
        }
    }

    /**
     * The sites the pack's mods and NeoForge come from; on github.com, only the pack's own release files. A copy of
     * mod_hosts and loader_host in pack/facts.conf, which tools/test-tools.py compares with it.
     */
    static final Set<String> MOD_HOSTS = Set.of("cdn.modrinth.com", "maven.ftb.dev", "maven.tamaized.com",
        "maven.neoforged.net");

    final Path dir;
    final String name;
    final String version;
    final String repository;
    final String minecraft;
    final String neoforge;
    final String neoforgeUrl;
    final String neoforgeSha256;
    final int serverJava;

    private UpdateRelease(Path dir, Map<String, Object> json) throws BadRelease {
        this.dir = dir;
        name = text(json, "name");
        version = text(json, "version");
        repository = text(json, "repository");
        minecraft = Json.string(json.get("minecraft"));
        Map<String, Object> nf = Json.object(json.get("neoforge"));
        neoforge = text(nf, "version");
        neoforgeUrl = text(nf, "installer_url");
        neoforgeSha256 = text(nf, "installer_sha256").toLowerCase(java.util.Locale.ROOT);
        Object java = json.get("server_java");
        serverJava = java instanceof Number n ? n.intValue() : 21;
        if (!name.matches("[A-Za-z0-9]+")) throw new BadRelease("the release's name isn't a plain name: " + name);
        if (!version.matches("[0-9A-Za-z.+-]{1,40}")) throw new BadRelease("the release's version isn't a version: " + version);
        if (!repository.matches("[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+")) {
            throw new BadRelease("the release's repository isn't OWNER/NAME: " + repository);
        }
        if (!neoforgeSha256.matches("[0-9a-f]{64}")) throw new BadRelease("the release's NeoForge installer has no SHA-256.");
    }

    private static String text(Map<String, Object> json, String key) throws BadRelease {
        String v = Json.string(json.get(key));
        if (v == null || v.isBlank()) throw new BadRelease("the release's release.json has no " + key + ".");
        return v.strip();
    }

    /** The release in this folder (the one that has pack/ and server/). */
    static UpdateRelease read(Path dir) throws IOException {
        Path file = dir.resolve("pack").resolve("release.json");
        if (!Files.isRegularFile(file)) throw new BadRelease(dir + " isn't a release of the pack: it has no pack/release.json.");
        try {
            return new UpdateRelease(dir, Json.object(Json.parse(Files.readString(file, StandardCharsets.UTF_8))));
        } catch (Json.JsonException e) {
            throw new BadRelease("the release's release.json isn't valid JSON.");
        }
    }

    /** Whether the updater may download from this address. */
    boolean allowed(String url) {
        return allowed(url, repository);
    }

    /**
     * Read as text, the way the earlier updaters did, so that the addresses the mods' sites give out (with brackets
     * or percent signs in their file names) pass as they are: https, then exactly one of the hosts, then a path.
     */
    static boolean allowed(String url, String repository) {
        if (url == null || !url.startsWith("https://")) return false;
        for (int i = 0; i < url.length(); i++) {
            if (url.charAt(i) <= ' ' || url.charAt(i) == 0x7f) return false;
        }
        String rest = url.substring("https://".length());
        int slash = rest.indexOf('/');
        if (slash <= 0 || slash == rest.length() - 1) return false;
        String host = rest.substring(0, slash);
        if (MOD_HOSTS.contains(host)) return true;
        if (!host.equals("github.com") || repository == null || repository.isEmpty()) return false;
        String prefix = "/" + repository + "/releases/download/";
        String path = rest.substring(slash);
        if (!path.startsWith(prefix) || path.contains("?") || path.contains("#")) return false;
        String[] parts = path.substring(prefix.length()).split("/", -1);
        return parts.length == 2 && !parts[0].isEmpty() && !parts[1].isEmpty() && !parts[0].equals("..")
            && !parts[1].equals("..");
    }

    // ---- the lists ----------------------------------------------------------------------------------------------

    private static final Pattern JAR = Pattern.compile("[^\\\\/:*?\"<>|\\x00-\\x1f.][^\\\\/:*?\"<>|\\x00-\\x1f]*\\.jar");
    private static final Pattern FOLDER = Pattern.compile("[A-Za-z0-9_-][A-Za-z0-9._-]*");
    private static final Pattern PACK_ZIP = Pattern.compile("[^\\\\/:*?\"<>|\\x00-\\x1f.][^\\\\/:*?\"<>|\\x00-\\x1f]*\\.zip");
    private static final Pattern SHA512 = Pattern.compile("[0-9a-fA-F]{128}");

    private List<String> lines(String name, boolean bytes) throws IOException {
        Path file = dir.resolve("pack").resolve(name);
        if (!Files.isRegularFile(file)) return List.of();
        String text = bytes ? new String(Files.readAllBytes(file), StandardCharsets.ISO_8859_1)
            : Files.readString(file, StandardCharsets.UTF_8);
        List<String> out = new ArrayList<>();
        for (String l : new ConfigEdit.Lines(text).lines) {
            if (!l.isBlank()) out.add(l);
        }
        return out;
    }

    /** pack/server-mods.tsv: file, SHA-512, size, URL, name. */
    List<Mod> mods() throws IOException {
        if (!Files.isRegularFile(dir.resolve("pack").resolve("server-mods.tsv"))) {
            throw new BadRelease("the release has no pack/server-mods.tsv.");
        }
        List<Mod> out = new ArrayList<>();
        for (String l : lines("server-mods.tsv", false)) {
            String[] f = l.split("\t", -1);
            if (f.length < 4) throw new BadRelease("this release's list of mods has a line it can't read: " + l);
            String file = f[0];
            if (!JAR.matcher(file).matches()) throw new BadRelease("this release lists a mod file that isn't a plain .jar name: " + file);
            if (!SHA512.matcher(f[1]).matches()) throw new BadRelease("this release lists " + file + " without a SHA-512.");
            if (!allowed(f[3])) throw new BadRelease("this release downloads " + file + " from a site the pack doesn't use: " + f[3]);
            out.add(new Mod(file, f[1].toLowerCase(java.util.Locale.ROOT), size(f[2], file), f[3],
                f.length >= 5 && !f[4].isBlank() ? f[4] : file));
        }
        return out;
    }

    /** pack/server-packs.tsv: folder, file, SHA-512, size, URL, name. */
    List<PackFile> packs() throws IOException {
        List<PackFile> out = new ArrayList<>();
        for (String l : lines("server-packs.tsv", false)) {
            String[] f = l.split("\t", -1);
            if (f.length < 5) throw new BadRelease("this release's list of pack files has a line it can't read: " + l);
            if (!FOLDER.matcher(f[0]).matches()) throw new BadRelease("this release names a folder that isn't a plain folder name: " + f[0]);
            if (!PACK_ZIP.matcher(f[1]).matches()) throw new BadRelease("this release lists a pack file that isn't a plain .zip name: " + f[1]);
            if (!SHA512.matcher(f[2]).matches()) throw new BadRelease("this release lists " + f[1] + " without a SHA-512.");
            if (!allowed(f[4])) throw new BadRelease("this release downloads " + f[1] + " from a site the pack doesn't use: " + f[4]);
            out.add(new PackFile(f[0], f[1], f[2].toLowerCase(java.util.Locale.ROOT), size(f[3], f[1]), f[4],
                f.length >= 6 && !f[5].isBlank() ? f[5] : f[1]));
        }
        return out;
    }

    private static long size(String text, String file) throws BadRelease {
        try {
            long n = Long.parseLong(text.strip());
            if (n >= 0) return n;
        } catch (NumberFormatException ignored) {
            // reported below
        }
        throw new BadRelease("this release lists " + file + " without its size.");
    }

    /** Whether a pack file path from cosmiocraft/state is one this updater could have written: folder/file.zip. */
    static boolean plainPackPath(String path) {
        int slash = path.indexOf('/');
        return slash > 0 && slash == path.lastIndexOf('/') && FOLDER.matcher(path.substring(0, slash)).matches()
            && PACK_ZIP.matcher(path.substring(slash + 1)).matches() && !path.contains("..");
    }

    /** A path the release names inside the server folder: relative, no drive, no "..", no backslashes. */
    static boolean plainPath(String path) {
        if (path == null || path.isEmpty() || path.startsWith("/") || path.contains("\\") || path.contains(":")) return false;
        for (String part : path.split("/", -1)) {
            if (part.isEmpty() || part.equals(".") || part.equals("..")) return false;
        }
        return true;
    }

    /** pack/server-mirror.txt: the folders the pack owns outright (the quest book), replaced as a whole. */
    List<String> mirrors() throws IOException {
        List<String> out = new ArrayList<>();
        for (String l : lines("server-mirror.txt", false)) {
            String p = l.strip();
            if (plainPath(p)) out.add(p);
        }
        return out;
    }

    private static final Pattern JSON_PATH = Pattern.compile("\\[\\s*\"(.*)\"\\s*\\]");
    private static final Pattern JSON_NAME = Pattern.compile("[\\x20-\\x7e&&[^\"\\\\]]+");

    /**
     * The settings the pack sets in mods' config files: pack/server-settings.tsv (file, section, key, value, why) and
     * pack/server-other-settings.tsv (kind, file, path or key, separator, value, why). A kind a later release adds is
     * skipped, as is a line whose file isn't a plain path inside the server folder.
     */
    List<Setting> settings() throws IOException {
        List<Setting> out = new ArrayList<>();
        for (String l : lines("server-settings.tsv", true)) {
            String[] f = l.split("\t", 5);
            if (f.length < 4 || !plainPath(f[0]) || f[2].isEmpty()) continue;
            String why = f.length >= 5 && !f[4].isEmpty() ? f[4] : f[2] + " in " + f[0];
            out.add(new Setting("toml", f[0], f[1], List.of(), f[2], "", f[3], why));
        }
        for (String l : lines("server-other-settings.tsv", true)) {
            String[] f = l.split("\t", 6);
            if (f.length < 5 || !plainPath(f[1]) || f[2].isEmpty()) continue;
            List<String> path = List.of();
            if (f[0].equals("json")) {
                Matcher m = JSON_PATH.matcher(f[2]);
                if (!m.matches()) continue;
                path = List.of(m.group(1).split("\"\\s*,\\s*\"", -1));
                if (path.stream().anyMatch(n -> !JSON_NAME.matcher(n).matches())) continue;
            } else if (!f[0].equals("lines")) {
                continue;
            }
            Setting s = new Setting(f[0], f[1], "", path, f[0].equals("lines") ? f[2] : "", f[3], f[4], "");
            String why = f.length >= 6 && !f[5].isEmpty() ? f[5] : s.name() + " in " + f[1];
            out.add(new Setting(s.kind(), s.file(), "", path, s.key(), s.separator(), s.value(), why));
        }
        return out;
    }
}
