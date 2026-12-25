package io.github.cosmiobeans.cosmiocraft.sources;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Where one item comes from other than a recipe, as {@code tools/build-sources.py} read it from the loot tables of
 * the pack's mods: one entry of {@code assets/cosmiocraft/emi/sources.json}. The recipe viewer shows it as an
 * information page on the item ({@code client.emi.SourcePages}).
 *
 * @param item     the item's id
 * @param mobs     the ids of the mobs that drop it
 * @param blocks   the ids of the blocks that drop it, other than the item's own block
 * @param chests   the namespaces (mod ids) whose structures have it in their chests
 * @param fishing  whether a fishing rod catches it
 * @param brushing whether a brush takes it out of a suspicious block
 */
public record ItemSources(String item, List<String> mobs, List<String> blocks, List<String> chests, boolean fishing,
        boolean brushing) {
    /** The file inside the mod. */
    public static final String FILE = "/assets/cosmiocraft/emi/sources.json";
    private static final Pattern ID = Pattern.compile("[a-z0-9_.-]+:[a-z0-9_./-]+");
    private static final Pattern NAMESPACE = Pattern.compile("[a-z0-9_.-]+");

    /** The mod's own file. Empty when it is missing or broken: the game then has no such pages. */
    public static List<ItemSources> load() {
        try (InputStream in = ItemSources.class.getResourceAsStream(FILE)) {
            if (in == null) {
                return List.of();
            }
            return read(new InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException e) {
            return List.of();
        }
    }

    /** The entries of a sources file, in its order. An entry with a malformed id, or with no source, is left out. */
    public static List<ItemSources> read(Reader json) {
        List<ItemSources> all = new ArrayList<>();
        JsonElement root = JsonParser.parseReader(json);
        if (!root.isJsonObject() || !(root.getAsJsonObject().get("items") instanceof JsonObject items)) {
            return all;
        }
        for (Map.Entry<String, JsonElement> entry : items.entrySet()) {
            if (!ID.matcher(entry.getKey()).matches() || !(entry.getValue() instanceof JsonObject from)) {
                continue;
            }
            ItemSources sources = new ItemSources(entry.getKey(), ids(from.get("mobs"), ID), ids(from.get("blocks"), ID),
                    ids(from.get("chests"), NAMESPACE), isTrue(from.get("fishing")), isTrue(from.get("brushing")));
            if (!sources.isEmpty()) {
                all.add(sources);
            }
        }
        return all;
    }

    public boolean isEmpty() {
        return mobs.isEmpty() && blocks.isEmpty() && chests.isEmpty() && !fishing && !brushing;
    }

    private static boolean isTrue(JsonElement value) {
        return value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isBoolean() && value.getAsBoolean();
    }

    private static List<String> ids(JsonElement value, Pattern form) {
        List<String> ids = new ArrayList<>();
        if (value instanceof JsonArray array) {
            for (JsonElement element : array) {
                if (element.isJsonPrimitive() && element.getAsJsonPrimitive().isString()
                        && form.matcher(element.getAsString()).matches()) {
                    ids.add(element.getAsString());
                }
            }
        }
        return List.copyOf(ids);
    }
}
