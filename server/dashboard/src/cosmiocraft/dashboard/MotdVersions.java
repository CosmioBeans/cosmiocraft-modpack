package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The versions in the server list's message. Where the message names the pack, Minecraft or NeoForge with a version
 * ("CosmioCraft 1.2.3", "Minecraft 1.21.1", "NeoForge 21.1.267"), the release's version is written there. Spaces and
 * formatting codes may stand between the name and the number. A name without a number gets none, and nothing else
 * in the message changes.
 */
final class MotdVersions {
    /**
     * A formatting code as a message holds it: the section sign and the code's letter. In server.properties the
     * sign is also an escape (the dashboard writes those) or two bytes of UTF-8, which read as ISO 8859-1 put a
     * capital A with a circumflex before it.
     */
    private static final String CODE = "(?:\\u00C2?\\u00A7|\\\\u00[aA]7)[0-9A-Za-z]";
    private static final String GAP = "(?:[ \\t]|" + CODE + ")+";
    private static final String NUMBER = "[0-9]+(?:\\.[0-9]+){1,3}";
    private static final Pattern PLAIN = Pattern.compile(NUMBER);

    /** A release's three versions under the names a message gives them. */
    record Versions(String pack, String version, String minecraft, String neoforge) {
        static Versions of(Map<String, Object> release) {
            String name = Json.string(release.get("name"));
            return new Versions(name == null || name.isEmpty() ? "CosmioCraft" : name, Json.string(release.get("version")),
                Json.string(release.get("minecraft")), Json.string(Json.object(release.get("neoforge")).get("version")));
        }

        /** Each name with its version, the pack first. */
        List<String[]> named() {
            List<String[]> all = new ArrayList<>();
            all.add(new String[] {pack, version});
            all.add(new String[] {"Minecraft", minecraft});
            all.add(new String[] {"NeoForge", neoforge});
            return all;
        }
    }

    private MotdVersions() {
    }

    /**
     * The message with the release's versions where it names them. changed, when given, receives each name with its
     * new version ("NeoForge 21.1.267") where the number was another one. A version that is no plain number, such as
     * a test build's, is written nowhere.
     */
    static String stamp(String message, Versions versions, List<String> changed) {
        String out = message;
        for (String[] pair : versions.named()) {
            String name = pair[0];
            String version = pair[1];
            if (name == null || name.isEmpty() || version == null || !PLAIN.matcher(version).matches()) continue;
            Matcher m = Pattern.compile("(" + Pattern.quote(name) + GAP + ")(" + NUMBER + ")").matcher(out);
            StringBuilder next = new StringBuilder();
            boolean other = false;
            while (m.find()) {
                other |= !m.group(2).equals(version);
                m.appendReplacement(next, Matcher.quoteReplacement(m.group(1) + version));
            }
            m.appendTail(next);
            out = next.toString();
            if (other && changed != null) changed.add(name + " " + version);
        }
        return out;
    }
}
