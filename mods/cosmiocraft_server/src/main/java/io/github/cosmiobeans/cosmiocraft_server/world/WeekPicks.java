package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/**
 * What week.json holds: the repeatable quests picked for this week, one for each {@link Kind}, the parties that have
 * done them, and the day each player was last told. Knows nothing of FTB Quests: quests, parties and players are ids.
 * Server thread only.
 */
final class WeekPicks {
    static final int FORMAT = 1;

    /** The kinds of quest, each picked from chapters of the group "Always Something to Do", by chapter key. */
    enum Kind {
        REMATCH("boss_rematches"),
        HUNT("bounties"),
        DELIVERY("supply_runs", "common_works");

        final List<String> chapters;

        Kind(String... chapters) {
            this.chapters = List.of(chapters);
        }
    }

    private final Map<Kind, String> picks = new LinkedHashMap<>();
    private final Map<Kind, String> before = new HashMap<>();
    private final Map<String, Set<String>> done = new HashMap<>();
    private final Map<String, String> told = new HashMap<>();
    private String week = "";
    private boolean dirty;

    /** A week is named by its Monday. */
    static String week(LocalDate day) {
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString();
    }

    /** Starts the week the day is in, if it is another one than now; the old picks are remembered, to be avoided. */
    boolean turn(LocalDate day) {
        String now = week(day);
        if (now.equals(week)) {
            return false;
        }
        week = now;
        before.clear();
        before.putAll(picks);
        picks.clear();
        done.clear();
        told.clear();
        dirty = true;
        return true;
    }

    List<Kind> missing() {
        List<Kind> kinds = new ArrayList<>(List.of(Kind.values()));
        kinds.removeAll(picks.keySet());
        return kinds;
    }

    /**
     * Picks one of the open quests for a kind: the same one for the same week and the same quests, and last week's only
     * when there is no other. With no open quest the kind stays without one.
     */
    void pick(Kind kind, List<String> open) {
        TreeSet<String> choice = new TreeSet<>(open);
        if (choice.size() > 1 && before.containsKey(kind)) {
            choice.remove(before.get(kind));
        }
        if (choice.isEmpty()) {
            return;
        }
        List<String> sorted = List.copyOf(choice);
        int at = (int) Long.remainderUnsigned(hash(week + "|" + kind), sorted.size());
        picks.put(kind, sorted.get(at));
        dirty = true;
    }

    /** Whether a finished quest is one of the week's and the party's first time with it; it counts as done then. */
    boolean finish(String quest, String party) {
        if (!picks.containsValue(quest) || !done.computeIfAbsent(quest, key -> new HashSet<>()).add(party)) {
            return false;
        }
        dirty = true;
        return true;
    }

    /** The week's quests the party has not done yet. */
    List<String> left(String party) {
        return picks.values().stream().filter(quest -> !done.getOrDefault(quest, Set.of()).contains(party)).toList();
    }

    /** Whether the player has not been told on this day yet; the player counts as told then. */
    boolean tell(String player, LocalDate day) {
        if (day.toString().equals(told.put(player, day.toString()))) {
            return false;
        }
        dirty = true;
        return true;
    }

    boolean takeDirty() {
        boolean was = dirty;
        dirty = false;
        return was;
    }

    void markDirty() {
        dirty = true;
    }

    JsonObject json() {
        JsonObject root = new JsonObject();
        root.addProperty("v", FORMAT);
        root.addProperty("week", week);
        root.add("picks", kinds(picks));
        root.add("before", kinds(before));
        JsonObject parties = new JsonObject();
        done.forEach((quest, ids) -> {
            JsonArray list = new JsonArray();
            ids.stream().sorted().forEach(list::add);
            parties.add(quest, list);
        });
        root.add("done", parties);
        JsonObject days = new JsonObject();
        told.forEach(days::addProperty);
        root.add("told", days);
        return root;
    }

    void read(JsonObject root) {
        week = root.get("week").getAsString();
        readKinds(root, "picks", picks);
        readKinds(root, "before", before);
        done.clear();
        for (Map.Entry<String, JsonElement> quest : root.getAsJsonObject("done").entrySet()) {
            Set<String> parties = new HashSet<>();
            quest.getValue().getAsJsonArray().forEach(id -> parties.add(id.getAsString()));
            done.put(quest.getKey(), parties);
        }
        told.clear();
        root.getAsJsonObject("told").entrySet().forEach(day -> told.put(day.getKey(), day.getValue().getAsString()));
    }

    private static JsonObject kinds(Map<Kind, String> quests) {
        JsonObject json = new JsonObject();
        quests.forEach((kind, quest) -> json.addProperty(kind.name(), quest));
        return json;
    }

    private static void readKinds(JsonObject root, String key, Map<Kind, String> into) {
        into.clear();
        JsonObject json = root.getAsJsonObject(key);
        for (Kind kind : Kind.values()) {
            if (json.has(kind.name())) {
                into.put(kind, json.get(kind.name()).getAsString());
            }
        }
    }

    /**
     * A chapter's id in the quest book, from its key, as FTB Quests writes it: what {@code stable_id} and {@code hexid}
     * in tools/build-quests.py make.
     */
    static String chapterId(String key) {
        long value = hash("cosmiocraft-quests|chapter|" + key) & Long.MAX_VALUE;
        return String.format("%016X", value > 1 ? value : value + 2);
    }

    private static long hash(String text) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return java.nio.ByteBuffer.wrap(digest).getLong();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
