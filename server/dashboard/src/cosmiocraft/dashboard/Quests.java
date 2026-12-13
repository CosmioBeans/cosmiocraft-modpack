package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;

/**
 * FTB Teams parties and their FTB Quests progress: the quest book from config/ftbquests/quests/, the parties from
 * world/ftbteams/, and each team's completed quests from world/ftbquests/. Every file is optional: a server without
 * these mods has no parties.
 *
 * <p>The book's titles come from its language files, config/ftbquests/quests/lang/&lt;locale&gt;.snbt: en_us has
 * every text, and each other locale only the texts translated into it. A title is the page's language's where that
 * file has it, else the English one.
 */
public final class Quests {
    record Chapter(String id, String title, String group, int groupOrder, int order, Set<String> quests) {}

    public record Team(String id, String name, String color, boolean party, List<String> members) {}

    /** The book's locale for each of the dashboard's languages (as the page names them, in lower case). */
    private static final Map<String, String> LOCALES = Map.ofEntries(
        Map.entry("de", "de_de"), Map.entry("es", "es_es"), Map.entry("fr", "fr_fr"), Map.entry("it", "it_it"),
        Map.entry("ja", "ja_jp"), Map.entry("ko", "ko_kr"), Map.entry("pl", "pl_pl"), Map.entry("pt-br", "pt_br"),
        Map.entry("ru", "ru_ru"), Map.entry("tr", "tr_tr"), Map.entry("zh-hans", "zh_cn"));
    private static final String ENGLISH = "en_us";

    private final Path server;
    /** The world's folder, by server.properties' level-name as it is now. */
    private final Supplier<Path> world;

    public Quests(Path server, Supplier<Path> world) {
        this.server = server;
        this.world = world;
    }

    /** The book's locale for a dashboard language (de, pt-BR, zh-Hans, ...): en_us for English or one it lacks. */
    static String locale(String language) {
        if (language == null) return ENGLISH;
        return LOCALES.getOrDefault(language.strip().toLowerCase(java.util.Locale.ROOT), ENGLISH);
    }

    /** The parties, with their members (UUIDs) and progress, and everyone else's own progress, titles in English. */
    public Map<String, Object> summary(Map<String, String> namesByUuid) {
        return summary(namesByUuid, null);
    }

    /** The same, with the book's titles in a dashboard language where the book has them (see the class). */
    public Map<String, Object> summary(Map<String, String> namesByUuid, String language) {
        List<Chapter> book = book(lang(locale(language)));
        int total = 0;
        Set<String> allQuests = new LinkedHashSet<>();
        for (Chapter c : book) allQuests.addAll(c.quests());
        total = allQuests.size();

        List<Team> teams = teams();
        Set<String> inParty = new LinkedHashSet<>();
        for (Team t : teams) inParty.addAll(t.members());

        List<Map<String, Object>> out = new ArrayList<>();
        for (Team t : teams) out.add(team(t, book, namesByUuid));
        // Players who aren't in a party keep their own progress, under their own team (their UUID).
        for (Map.Entry<String, String> p : namesByUuid.entrySet()) {
            String uuid = p.getKey();
            if (inParty.contains(uuid)) continue;
            Team own = new Team(uuid, p.getValue(), null, false, List.of(uuid));
            Map<String, Object> m = team(own, book, namesByUuid);
            if ((int) m.get("done") > 0) out.add(m);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", total);
        List<Map<String, Object>> chapters = new ArrayList<>();
        for (Chapter c : book) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.id());
            m.put("title", c.title());
            m.put("group", c.group());
            m.put("quests", c.quests().size());
            chapters.add(m);
        }
        result.put("chapters", chapters);
        result.put("teams", out);
        return result;
    }

    private Map<String, Object> team(Team t, List<Chapter> book, Map<String, String> names) {
        Set<String> completed = completed(t.id());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", t.name());
        m.put("party", t.party());
        if (t.color() != null) m.put("color", t.color());
        List<String> members = new ArrayList<>();
        for (String uuid : t.members()) members.add(names.getOrDefault(uuid, uuid));
        m.put("members", members);
        int done = 0;
        List<Long> byChapter = new ArrayList<>();
        for (Chapter c : book) {
            long n = c.quests().stream().filter(completed::contains).count();
            byChapter.add(n);
            done += (int) n;
        }
        m.put("done", done);
        m.put("byChapter", byChapter);
        return m;
    }

    private Set<String> completed(String teamId) {
        Path file = world.get().resolve("ftbquests").resolve(teamId + ".snbt");
        Set<String> out = new LinkedHashSet<>();
        Object data = readSnbt(file);
        for (String id : Json.object(Json.object(data).get("completed")).keySet()) out.add(id.toUpperCase());
        return out;
    }

    List<Team> teams() {
        List<Team> out = new ArrayList<>();
        Path dir = world.get().resolve("ftbteams").resolve("party");
        if (!Files.isDirectory(dir)) return out;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(dir, "*.snbt")) {
            for (Path f : files) {
                Map<String, Object> party = Json.object(readSnbt(f));
                String id = Json.string(party.get("id"));
                if (id == null) continue;
                Map<String, Object> props = Json.object(party.get("properties"));
                String name = Json.string(props.get("ftbteams:display_name"));
                String color = Json.string(props.get("ftbteams:color"));
                List<String> members = new ArrayList<>();
                for (Map.Entry<String, Object> r : Json.object(party.get("ranks")).entrySet()) {
                    String rank = String.valueOf(r.getValue());
                    if (rank.equals("member") || rank.equals("officer") || rank.equals("owner")) members.add(r.getKey());
                }
                out.add(new Team(id, name == null || name.isBlank() ? "A party" : name, color, true, members));
            }
        } catch (IOException ignored) {
            // no parties
        }
        out.sort(Comparator.comparing(Team::name, String.CASE_INSENSITIVE_ORDER));
        return out;
    }

    private Path questsFolder() {
        return server.resolve("config").resolve("ftbquests").resolve("quests");
    }

    /**
     * The book's texts by lang key (chapter.&lt;id&gt;.title, chapter_group.&lt;id&gt;.title, quest.&lt;id&gt;.title,
     * ...): en_us, with the locale's texts over it key by key. Texts of several lines (lists) are left out.
     */
    Map<String, String> lang(String locale) {
        Path folder = questsFolder().resolve("lang");
        Map<String, String> out = new HashMap<>();
        for (String l : locale.equals(ENGLISH) ? List.of(ENGLISH) : List.of(ENGLISH, locale)) {
            for (Map.Entry<String, Object> e : Json.object(readSnbt(folder.resolve(l + ".snbt"))).entrySet()) {
                if (e.getValue() instanceof String s && !s.isBlank()) out.put(e.getKey(), s);
            }
        }
        return out;
    }

    /** The quest book's chapters in the book's own order, each with its quests' ids, titled in English. */
    List<Chapter> book() {
        return book(lang(ENGLISH));
    }

    /** The same, titled from lang (see {@link #lang}). */
    List<Chapter> book(Map<String, String> lang) {
        Path quests = questsFolder();
        Path chaptersDir = quests.resolve("chapters");
        if (!Files.isDirectory(chaptersDir)) return List.of();
        Map<String, Integer> groupOrder = new HashMap<>();
        Map<String, String> groupTitle = new HashMap<>();
        List<Object> groups = Json.array(Json.object(readSnbt(quests.resolve("chapter_groups.snbt"))).get("chapter_groups"));
        for (int i = 0; i < groups.size(); i++) {
            String id = Json.string(Json.object(groups.get(i)).get("id"));
            if (id == null) continue;
            groupOrder.put(id, i);
            String title = lang.get("chapter_group." + id + ".title");
            if (title == null) title = Json.string(Json.object(groups.get(i)).get("title"));
            if (title != null) groupTitle.put(id, title);
        }
        List<Chapter> out = new ArrayList<>();
        try (DirectoryStream<Path> files = Files.newDirectoryStream(chaptersDir, "*.snbt")) {
            for (Path f : files) {
                Map<String, Object> c = Json.object(readSnbt(f));
                String id = Json.string(c.get("id"));
                if (id == null) continue;
                String title = lang.get("chapter." + id + ".title");
                if (title == null) title = Json.string(c.get("title"));
                if (title == null) title = Json.string(c.get("filename"));
                String group = Json.string(c.get("group"));
                Set<String> qs = new LinkedHashSet<>();
                for (Object q : Json.array(c.get("quests"))) {
                    String qid = Json.string(Json.object(q).get("id"));
                    if (qid != null) qs.add(qid.toUpperCase());
                }
                out.add(new Chapter(id, title, group == null ? null : groupTitle.get(group),
                    group == null ? -1 : groupOrder.getOrDefault(group, 999),
                    (int) Json.number(c.get("order_index")), qs));
            }
        } catch (IOException ignored) {
            return List.of();
        }
        out.sort(Comparator.comparingInt(Chapter::groupOrder).thenComparingInt(Chapter::order).thenComparing(Chapter::title));
        return out;
    }

    private static Object readSnbt(Path file) {
        if (!Files.isRegularFile(file)) return null;
        try {
            return Snbt.parse(Files.readString(file, StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }
}
