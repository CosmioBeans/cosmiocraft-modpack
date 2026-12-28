package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * The world's records, kept in {@code <world>/cosmiocraft/}: server firsts and chapter completions
 * (records.json), Common Works thresholds (works.json) and when each player last left (players.json). Used on the
 * server thread only; the writer thread gets copies.
 */
public final class Records {
    public static final int FORMAT = 1;
    static final String OVERWORLD = "minecraft:overworld";

    /** The first player to do something: arrive in a dimension or earn an advancement. */
    public record First(String key, String title, String name, String uuid, Instant time) {
    }

    /** A party's completion of a quest chapter. {@code first} marks the first party to complete it. */
    public record Chapter(String id, String title, String partyId, String partyName, List<String> members,
            Instant time, boolean first) {
    }

    /** Something that happened after a player's last session, for the "since the last session" line. */
    public record Since(String kind, String key, String title, String who, Instant time) {
    }

    private final Map<String, First> dimensions = new LinkedHashMap<>();
    private final Map<String, First> advancements = new LinkedHashMap<>();
    private final List<Chapter> chapters = new ArrayList<>();
    private final Map<String, Map<Integer, Instant>> works = new TreeMap<>();
    private final Map<String, JsonObject> players = new LinkedHashMap<>();
    private boolean recordsDirty;
    private boolean worksDirty;
    private boolean playersDirty;

    /** Records the arrival if nobody arrived in the dimension before; returns the new first, else null. */
    public First firstArrival(String dimension, String name, String uuid, Instant now) {
        if (dimensions.containsKey(dimension)) {
            return null;
        }
        First first = new First(dimension, dimension, name, uuid, now);
        dimensions.put(dimension, first);
        recordsDirty = true;
        return first;
    }

    /** Records the earner if nobody earned the advancement before; returns the new first, else null. */
    public First firstAdvancement(String id, String title, String name, String uuid, Instant now) {
        if (advancements.containsKey(id)) {
            return null;
        }
        First first = new First(id, title, name, uuid, now);
        advancements.put(id, first);
        recordsDirty = true;
        return first;
    }

    /** Records a party's chapter completion; the result says whether it was the first party. */
    public Chapter chapterCompleted(String id, String title, String partyId, String partyName, List<String> members,
            Instant time) {
        boolean first = chapters.stream().noneMatch(chapter -> chapter.id().equals(id));
        Chapter chapter = new Chapter(id, title, partyId, partyName, List.copyOf(members), time, first);
        chapters.add(chapter);
        recordsDirty = true;
        return chapter;
    }

    /** Thresholds the score reaches that were not reached before, lowest first; they are recorded as reached. */
    public List<Integer> reachWorks(String goal, int score, List<Integer> thresholds, Instant now) {
        Map<Integer, Instant> reached = works.computeIfAbsent(goal, key -> new TreeMap<>());
        List<Integer> fresh = new ArrayList<>();
        for (int threshold : thresholds.stream().sorted().distinct().toList()) {
            if (score >= threshold && !reached.containsKey(threshold)) {
                reached.put(threshold, now);
                fresh.add(threshold);
            }
        }
        if (!fresh.isEmpty()) {
            worksDirty = true;
        }
        return fresh;
    }

    public void left(String uuid, String name, Instant now) {
        JsonObject player = new JsonObject();
        player.addProperty("name", name);
        player.addProperty("lastLeave", Json.time(now));
        players.put(uuid, player);
        playersDirty = true;
    }

    public Instant lastLeave(String uuid) {
        return Json.instant(players.get(uuid), "lastLeave");
    }

    /**
     * Firsts and chapter completions after the given time, oldest first. The first arrival in the overworld (the
     * first join) is left out, as it is from the chat.
     */
    public List<Since> since(Instant after) {
        List<Since> items = new ArrayList<>();
        for (First first : dimensions.values()) {
            if (first.time().isAfter(after) && !OVERWORLD.equals(first.key())) {
                items.add(new Since("dimension", first.key(), first.key(), first.name(), first.time()));
            }
        }
        for (First first : advancements.values()) {
            if (first.time().isAfter(after)) {
                items.add(new Since("advancement", first.key(), first.title(), first.name(), first.time()));
            }
        }
        for (Chapter chapter : chapters) {
            if (chapter.time().isAfter(after)) {
                items.add(new Since("chapter", chapter.id(), chapter.title(), chapter.partyName(), chapter.time()));
            }
        }
        items.sort(Comparator.comparing(Since::time));
        return items;
    }

    /**
     * What the status answer carries when the server shares its milestones: the newest firsts of each kind, newest
     * first, by the name of the player or party. Times are Unix seconds. It leaves out every id of a player or
     * party, the members of the parties, and the first arrival in the overworld (the first join).
     */
    public JsonObject shared(int most) {
        JsonObject root = new JsonObject();
        root.add("dimensions", sharedFirsts(dimensions.values().stream()
                .filter(first -> !OVERWORLD.equals(first.key())).toList(), most, false));
        root.add("advancements", sharedFirsts(advancements.values(), most, true));
        JsonArray firstChapters = new JsonArray();
        chapters.stream().filter(Chapter::first).sorted(Comparator.comparing(Chapter::time).reversed()).limit(most)
                .forEach(chapter -> {
                    JsonObject item = new JsonObject();
                    item.addProperty("id", chapter.id());
                    item.addProperty("title", chapter.title());
                    item.addProperty("party", chapter.partyName());
                    item.addProperty("time", chapter.time().getEpochSecond());
                    firstChapters.add(item);
                });
        root.add("chapters", firstChapters);
        return root;
    }

    private static JsonArray sharedFirsts(java.util.Collection<First> firsts, int most, boolean titled) {
        JsonArray array = new JsonArray();
        firsts.stream().sorted(Comparator.comparing(First::time).reversed()).limit(most).forEach(first -> {
            JsonObject item = new JsonObject();
            item.addProperty("id", first.key());
            if (titled) {
                item.addProperty("title", first.title());
            }
            item.addProperty("name", first.name());
            item.addProperty("time", first.time().getEpochSecond());
            array.add(item);
        });
        return array;
    }

    public Map<String, First> dimensions() {
        return dimensions;
    }

    public Map<String, First> advancements() {
        return advancements;
    }

    public List<Chapter> chapters() {
        return chapters;
    }

    /** After a write that was dropped or failed: the next flush writes the file again. Server thread. */
    public void markRecordsDirty() {
        recordsDirty = true;
    }

    public void markWorksDirty() {
        worksDirty = true;
    }

    public void markPlayersDirty() {
        playersDirty = true;
    }

    public boolean takeRecordsDirty() {
        boolean was = recordsDirty;
        recordsDirty = false;
        return was;
    }

    public boolean takeWorksDirty() {
        boolean was = worksDirty;
        worksDirty = false;
        return was;
    }

    public boolean takePlayersDirty() {
        boolean was = playersDirty;
        playersDirty = false;
        return was;
    }

    // records.json

    public JsonObject recordsJson() {
        JsonObject root = new JsonObject();
        root.addProperty("v", FORMAT);
        root.add("dimensions", firstsJson(dimensions));
        root.add("advancements", firstsJson(advancements));
        JsonArray list = new JsonArray();
        for (Chapter chapter : chapters) {
            JsonObject item = new JsonObject();
            item.addProperty("chapter", chapter.id());
            item.addProperty("title", chapter.title());
            JsonObject party = new JsonObject();
            party.addProperty("id", chapter.partyId());
            party.addProperty("name", chapter.partyName());
            item.add("party", party);
            item.add("members", Json.of(chapter.members()));
            item.addProperty("time", Json.time(chapter.time()));
            item.addProperty("first", chapter.first());
            list.add(item);
        }
        root.add("chapters", list);
        return root;
    }

    private static JsonObject firstsJson(Map<String, First> firsts) {
        JsonObject object = new JsonObject();
        for (First first : firsts.values()) {
            JsonObject item = new JsonObject();
            if (!first.title().equals(first.key())) {
                item.addProperty("title", first.title());
            }
            item.addProperty("name", first.name());
            item.addProperty("uuid", first.uuid());
            item.addProperty("time", Json.time(first.time()));
            object.add(first.key(), item);
        }
        return object;
    }

    public void readRecords(JsonObject root) {
        if (root == null || Json.integer(root, "v", -1) != FORMAT) {
            return;
        }
        readFirsts(Json.object(root, "dimensions"), dimensions);
        readFirsts(Json.object(root, "advancements"), advancements);
        for (JsonElement element : Json.array(root, "chapters")) {
            if (!element.isJsonObject()) {
                continue;
            }
            JsonObject item = element.getAsJsonObject();
            JsonObject party = Json.object(item, "party");
            List<String> members = new ArrayList<>();
            for (JsonElement member : Json.array(item, "members")) {
                if (member.isJsonPrimitive()) {
                    members.add(member.getAsString());
                }
            }
            Instant time = Json.instant(item, "time");
            String id = Json.string(item, "chapter");
            if (time == null || id == null) {
                continue;
            }
            boolean first = Json.bool(item, "first", false);
            chapters.add(new Chapter(id, Json.string(item, "title"), Json.string(party, "id"),
                    Json.string(party, "name"), members, time, first));
        }
    }

    private static void readFirsts(JsonObject object, Map<String, First> into) {
        for (Map.Entry<String, JsonElement> entry : object.entrySet()) {
            if (!entry.getValue().isJsonObject()) {
                continue;
            }
            JsonObject item = entry.getValue().getAsJsonObject();
            Instant time = Json.instant(item, "time");
            if (time == null) {
                continue;
            }
            String title = Json.string(item, "title");
            into.put(entry.getKey(), new First(entry.getKey(), title == null ? entry.getKey() : title,
                    Json.string(item, "name"), Json.string(item, "uuid"), time));
        }
    }

    // works.json

    public JsonObject worksJson() {
        JsonObject root = new JsonObject();
        root.addProperty("v", FORMAT);
        JsonObject goals = new JsonObject();
        for (Map.Entry<String, Map<Integer, Instant>> goal : works.entrySet()) {
            JsonObject reached = new JsonObject();
            for (Map.Entry<Integer, Instant> threshold : goal.getValue().entrySet()) {
                reached.addProperty(String.valueOf(threshold.getKey()), Json.time(threshold.getValue()));
            }
            JsonObject item = new JsonObject();
            item.add("reached", reached);
            goals.add(goal.getKey(), item);
        }
        root.add("goals", goals);
        return root;
    }

    public void readWorks(JsonObject root) {
        if (root == null || Json.integer(root, "v", -1) != FORMAT) {
            return;
        }
        for (Map.Entry<String, JsonElement> goal : Json.object(root, "goals").entrySet()) {
            if (!goal.getValue().isJsonObject()) {
                continue;
            }
            Map<Integer, Instant> reached = new TreeMap<>();
            for (Map.Entry<String, JsonElement> threshold : Json.object(goal.getValue().getAsJsonObject(), "reached")
                    .entrySet()) {
                try {
                    Instant time = Json.parseTime(threshold.getValue().getAsString());
                    if (time != null) {
                        reached.put(Integer.parseInt(threshold.getKey()), time);
                    }
                } catch (RuntimeException e) {
                    // skip a damaged entry
                }
            }
            works.put(goal.getKey(), reached);
        }
    }

    // players.json

    public JsonObject playersJson() {
        JsonObject root = new JsonObject();
        root.addProperty("v", FORMAT);
        JsonObject all = new JsonObject();
        players.forEach((uuid, player) -> all.add(uuid, player.deepCopy()));
        root.add("players", all);
        return root;
    }

    public void readPlayers(JsonObject root) {
        if (root == null || Json.integer(root, "v", -1) != FORMAT) {
            return;
        }
        for (Map.Entry<String, JsonElement> entry : Json.object(root, "players").entrySet()) {
            if (entry.getValue().isJsonObject()) {
                players.put(entry.getKey(), entry.getValue().getAsJsonObject());
            }
        }
    }
}
