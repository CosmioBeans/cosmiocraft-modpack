package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.GuideWords;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * What the Guide knows from the pack's own files: {@code assets/cosmiocraft/guide/<language>.json}, which
 * {@code tools/build-guide.py} writes from {@code pack/}.
 *
 * @param words the language's words: which say nothing in a question, and which stand for each other
 * @param notes the Guide's own notes, in English where the language has none
 * @param keys  the pack's keys
 * @param mods  the pack's mods
 */
record GuideTexts(GuideWords words, List<Note> notes, List<Key> keys, List<Mod> mods) {
    private static final String FOLDER = "/assets/cosmiocraft/guide/";

    /** A note: the items beside its text, and the number of its quest in the quest book's own writing, or empty. */
    record Note(String id, String title, String text, List<String> words, List<String> items, String mob, String quest) {
    }

    record Key(String id, String label, String about) {
    }

    record Mod(String slug, String name, String about, String link) {
    }

    /** The texts for one of the game's languages ("es_mx"). Empty when the files are missing. */
    static GuideTexts load(String code) {
        JsonObject english = file("en");
        String language = code.length() < 2 ? "en" : code.substring(0, 2).toLowerCase(Locale.ROOT);
        JsonObject own = language.equals("en") ? english : file(language);
        JsonObject texts = own.size() == 0 ? english : own;
        JsonArray notes = texts.has("notes") && !texts.getAsJsonArray("notes").isEmpty() ? texts.getAsJsonArray("notes")
                : rows(english, "notes");
        List<Note> read = new ArrayList<>();
        for (JsonElement element : notes) {
            JsonObject note = element.getAsJsonObject();
            read.add(new Note(text(note, "id"), text(note, "title"), text(note, "text"), list(note, "words"),
                    list(note, "items"), text(note, "mob"), text(note, "quest")));
        }
        List<Key> keys = new ArrayList<>();
        for (JsonElement element : rows(texts, "keys")) {
            JsonArray row = element.getAsJsonArray();
            keys.add(new Key(row.get(0).getAsString(), row.get(1).getAsString(), row.get(2).getAsString()));
        }
        List<Mod> mods = new ArrayList<>();
        for (JsonElement element : rows(texts, "mods")) {
            JsonArray row = element.getAsJsonArray();
            mods.add(new Mod(row.get(0).getAsString(), row.get(1).getAsString(), row.get(2).getAsString(),
                    row.get(3).getAsString()));
        }
        return new GuideTexts(words(code, texts), read, keys, mods);
    }

    private static GuideWords words(String code, JsonObject texts) {
        JsonObject words = texts.has("words") ? texts.getAsJsonObject("words") : new JsonObject();
        Map<String, List<String>> same = new HashMap<>();
        if (words.has("same")) {
            words.getAsJsonObject("same").keySet().forEach(word -> same.put(word, list(words.getAsJsonObject("same"), word)));
        }
        Map<String, GuidePage.Kind> asks = new HashMap<>();
        if (words.has("asks")) {
            words.getAsJsonObject("asks").entrySet().forEach(entry -> asks.put(entry.getKey(),
                    GuidePage.Kind.valueOf(entry.getValue().getAsString().toUpperCase(Locale.ROOT))));
        }
        return GuideWords.of(code, list(words, "empty"), same, asks);
    }

    private static JsonObject file(String language) {
        try (InputStream in = GuideTexts.class.getResourceAsStream(FOLDER + language + ".json")) {
            return in == null ? new JsonObject()
                    : JsonParser.parseReader(new InputStreamReader(in, StandardCharsets.UTF_8)).getAsJsonObject();
        } catch (IOException | RuntimeException e) {
            return new JsonObject();
        }
    }

    private static JsonArray rows(JsonObject from, String name) {
        return from.has(name) ? from.getAsJsonArray(name) : new JsonArray();
    }

    private static String text(JsonObject from, String name) {
        return from.has(name) ? from.get(name).getAsString() : "";
    }

    private static List<String> list(JsonObject from, String name) {
        List<String> list = new ArrayList<>();
        rows(from, name).forEach(element -> list.add(element.getAsString()));
        return List.copyOf(list);
    }
}
