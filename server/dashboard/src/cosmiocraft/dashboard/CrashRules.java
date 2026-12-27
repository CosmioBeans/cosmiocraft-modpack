package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeSet;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * The pack's crash rules on a server: known ways the game fails, each with a title and advice for the server's owner,
 * which the Health page shows under a crash report. They are the installed release's {@code pack/crash-rules.json},
 * made from {@code pack/crash-rules.toml}: the file the CosmioCraft app reads for its Help page, so a failure has one
 * description. Only the rules that carry {@code server_advice} are tried here; the others are about the game on a
 * player's computer (a shader pack, the launcher's memory).
 *
 * <p>A rule's conditions are the app's: every pattern of {@code text} is found in the report; {@code added_jar}
 * names a jar in {@code mods/} that the release doesn't list; {@code named_added_jar} needs such a jar named in the
 * report outside its mod list, which names every jar; {@code missing_pinned_jar} needs a jar the release lists that
 * {@code mods/} lacks. The first rule that matches is the cause.
 */
final class CrashRules {
    /** The format of crash-rules.json this reads; a file in another format gives no rules. */
    static final long FORMAT = 1;
    /** How long a report's cause is kept before the rules and the mods folder are read again. */
    private static final long FRESH_MS = 5 * 60_000;
    /** A line of a crash report's mod list: "name.jar |Name |id |version |Manifest: ...". */
    private static final Pattern MOD_LIST_LINE = Pattern.compile("(?m)^[ \\t]*[^|\\n]+?\\.jar[ \\t]*\\|[^\\n]*$");

    record Rule(String id, List<Pattern> text, Pattern addedJar, boolean namedAddedJar, boolean missingPinnedJar,
                Map<String, Object> title, Map<String, Object> advice) {}

    /** What a crash is, by a rule: the rule's id, its title and advice by language, and the jars it is about. */
    record Cause(String id, Map<String, Object> title, Map<String, Object> advice, List<String> jars) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", id);
            m.put("title", title);
            m.put("advice", advice);
            if (!jars.isEmpty()) m.put("jars", jars);
            return m;
        }
    }

    /** The mods folder against the release: the jars the release doesn't list, and its jars that are not there. */
    record Jars(List<String> added, List<String> missing) {}

    private record Kept(long reportTime, long readAt, Cause cause) {}

    private final Path server;
    private final Map<String, Kept> kept = new HashMap<>();

    CrashRules(Path server) {
        this.server = server;
    }

    /**
     * The cause of a crash report, or null when no rule matches it. file and time: the report's name and when it was
     * written, which a kept answer goes by; text: reads the report when the answer has to be made.
     */
    synchronized Map<String, Object> cause(String file, long time, Supplier<String> text) {
        long now = System.currentTimeMillis();
        Kept k = kept.get(file);
        if (k == null || k.reportTime() != time || now - k.readAt() > FRESH_MS) {
            List<Rule> rules = rules();
            String report = rules.isEmpty() ? null : text.get();
            Cause cause = report == null ? null : match(rules, report, jars(server));
            k = new Kept(time, now, cause);
            if (kept.size() > 50) kept.clear();
            kept.put(file, k);
        }
        return k.cause() == null ? null : k.cause().toJson();
    }

    /** The installed release's rules; none where the release has no rules file. */
    List<Rule> rules() {
        Path file = server.resolve("cosmiocraft/release/pack/crash-rules.json");
        try {
            return Files.isRegularFile(file) ? read(Files.readString(file, StandardCharsets.UTF_8)) : List.of();
        } catch (IOException e) {
            return List.of();
        }
    }

    /** The rules of a crash-rules.json that have advice for a server. A rule this can't read is left out. */
    static List<Rule> read(String json) {
        Map<String, Object> root;
        try {
            String text = json.startsWith("\uFEFF") ? json.substring(1) : json;
            root = Json.object(Json.parse(text));
        } catch (RuntimeException e) {
            return List.of();
        }
        if (!(root.get("format") instanceof Number format) || format.longValue() != FORMAT) return List.of();
        List<Rule> out = new ArrayList<>();
        for (Object o : Json.array(root.get("rules"))) {
            if (!(o instanceof Map<?, ?>)) continue;
            Map<String, Object> r = Json.object(o);
            String id = Json.string(r.get("id"));
            Map<String, Object> title = words(r.get("title"));
            Map<String, Object> advice = words(r.get("server_advice"));
            if (id == null || id.isEmpty() || title == null || advice == null) continue;
            try {
                List<Pattern> text = new ArrayList<>();
                for (Object p : Json.array(r.get("text"))) text.add(pattern(p));
                Pattern addedJar = r.get("added_jar") == null ? null : pattern(r.get("added_jar"));
                boolean named = Boolean.TRUE.equals(r.get("named_added_jar"));
                boolean missing = Boolean.TRUE.equals(r.get("missing_pinned_jar"));
                if (text.isEmpty() && addedJar == null && !named && !missing) continue;
                out.add(new Rule(id, text, addedJar, named, missing, title, advice));
            } catch (IllegalArgumentException e) {
                // no pattern, or one Java does not read (a PatternSyntaxException is one of these): left out
            }
        }
        return out;
    }

    private static Pattern pattern(Object source) {
        if (!(source instanceof String s) || s.isEmpty()) throw new IllegalArgumentException("not a pattern");
        return Pattern.compile(s, Pattern.CASE_INSENSITIVE);
    }

    /** Texts by language; null without an English one, which every other language falls back to. */
    private static Map<String, Object> words(Object value) {
        if (!(value instanceof Map<?, ?> raw)) return null;
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<?, ?> e : raw.entrySet()) {
            if (e.getKey() instanceof String lang && e.getValue() instanceof String text && !text.isBlank()) out.put(lang, text);
        }
        return out.containsKey("en") ? out : null;
    }

    /** The first rule that matches the report, with the jars it is about; null when none does. */
    static Cause match(List<Rule> rules, String report, Jars jars) {
        // A jar the mod list names is only loaded; one named elsewhere (a stack frame, an error) took part.
        String outside = MOD_LIST_LINE.matcher(report).replaceAll("").toLowerCase(Locale.ROOT);
        for (Rule rule : rules) {
            if (!rule.text().stream().allMatch(p -> p.matcher(report).find())) continue;
            TreeSet<String> about = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
            if (rule.addedJar() != null) {
                for (String jar : jars.added()) if (rule.addedJar().matcher(jar).find()) about.add(jar);
                if (about.isEmpty()) continue;
            }
            if (rule.namedAddedJar()) {
                List<String> named = new ArrayList<>();
                for (String jar : jars.added()) if (outside.contains(jar.toLowerCase(Locale.ROOT))) named.add(jar);
                if (named.isEmpty()) continue;
                about.addAll(named);
            }
            if (rule.missingPinnedJar()) {
                if (jars.missing().isEmpty()) continue;
                about.clear();
                about.addAll(jars.missing());
            }
            return new Cause(rule.id(), rule.title(), rule.advice(), List.copyOf(about));
        }
        return null;
    }

    /**
     * The server's mods folder against the installed release's list (pack/server-mods.tsv, a jar's name first on each
     * line). Without that list nothing is known, and both are empty.
     */
    static Jars jars(Path server) {
        Path list = server.resolve("cosmiocraft/release/pack/server-mods.tsv");
        TreeSet<String> pinned = new TreeSet<>();
        TreeSet<String> present = new TreeSet<>();
        try {
            if (!Files.isRegularFile(list)) return new Jars(List.of(), List.of());
            for (String line : Files.readAllLines(list, StandardCharsets.UTF_8)) {
                String name = line.contains("\t") ? line.substring(0, line.indexOf('\t')) : line;
                if (name.endsWith(".jar")) pinned.add(name);
            }
            Path mods = server.resolve("mods");
            if (Files.isDirectory(mods)) {
                try (DirectoryStream<Path> dir = Files.newDirectoryStream(mods, "*.jar")) {
                    for (Path p : dir) if (Files.isRegularFile(p)) present.add(p.getFileName().toString());
                }
            }
        } catch (IOException e) {
            return new Jars(List.of(), List.of());
        }
        List<String> added = new ArrayList<>();
        for (String jar : present) if (!pinned.contains(jar)) added.add(jar);
        List<String> missing = new ArrayList<>();
        for (String jar : pinned) if (!present.contains(jar)) missing.add(jar);
        return new Jars(added, missing);
    }
}
