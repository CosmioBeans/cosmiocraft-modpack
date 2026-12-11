package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * Which dimension a line of "neoforge tps" is about. NeoForge names each dimension by its translation in the server's
 * English language files ("dimension.aether.the_aether": "The Aether"), or by its id when there is none
 * ("minecraft:overworld"). The ids behind the translated names come from the same language files, in the mods' jars,
 * read once and again when the mods folder changes.
 */
public final class Dimensions {
    static final Pattern ID = Pattern.compile("[a-z0-9_.-]+:[a-z0-9_./-]+");
    private static final Pattern LANG = Pattern.compile("assets/[a-z0-9_.-]+/lang/en_us\\.json");
    private static final long MAX_LANG = 4 << 20;

    private final Path mods;
    private Map<String, String> byName;
    private long modsChanged = Long.MIN_VALUE;

    public Dimensions(Path server) {
        this.mods = server.resolve("mods");
    }

    /** The key a dimension's line is kept under: its id when it is known, else the server's name for it. */
    public String key(String where) {
        String id = id(where);
        return id != null ? id : where;
    }

    /** The id of a dimension as "neoforge tps" names it, or null when it isn't known. */
    public String id(String where) {
        if (ID.matcher(where).matches()) return where;
        return names().get(where);
    }

    private synchronized Map<String, String> names() {
        long changed;
        try {
            changed = Files.getLastModifiedTime(mods).toMillis();
        } catch (IOException e) {
            changed = -1;
        }
        if (byName == null || changed != modsChanged) {
            byName = scan(mods);
            modsChanged = changed;
        }
        return byName;
    }

    /** English dimension names to ids, from every jar's assets/<namespace>/lang/en_us.json. */
    static Map<String, String> scan(Path mods) {
        Map<String, String> out = new HashMap<>();
        if (!Files.isDirectory(mods)) return out;
        try (DirectoryStream<Path> jars = Files.newDirectoryStream(mods, "*.jar")) {
            for (Path jar : jars) {
                try (ZipFile zip = new ZipFile(jar.toFile())) {
                    var entries = zip.entries();
                    while (entries.hasMoreElements()) {
                        ZipEntry e = entries.nextElement();
                        if (!LANG.matcher(e.getName()).matches() || e.getSize() > MAX_LANG) continue;
                        try (InputStream in = zip.getInputStream(e)) {
                            names(new String(in.readNBytes((int) MAX_LANG), StandardCharsets.UTF_8), out);
                        }
                    }
                } catch (IOException | RuntimeException ignored) {
                    // not a jar the dashboard can read
                }
            }
        } catch (IOException ignored) {
            // no mods folder
        }
        return out;
    }

    private static final Pattern KEY = Pattern.compile("dimension\\.([a-z0-9_.-]+?)\\.([a-z0-9_./-]+)");

    /** Adds the dimension names of one language file. */
    static void names(String json, Map<String, String> out) {
        if (!json.contains("\"dimension.")) return;
        Map<String, Object> lang;
        try {
            lang = Json.object(Json.parse(json));
        } catch (RuntimeException e) {
            return;
        }
        for (Map.Entry<String, Object> e : lang.entrySet()) {
            Matcher m = KEY.matcher(e.getKey());
            if (m.matches() && e.getValue() instanceof String name && !name.isBlank()) {
                out.putIfAbsent(name, m.group(1) + ":" + m.group(2));
            }
        }
    }
}
