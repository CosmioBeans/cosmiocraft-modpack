package io.github.cosmiobeans.cosmiocraft.client.map;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.Optional;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * The colors of the dots on Xaero's Minimap, one per kind: monsters red, animals and villagers green, the
 * player's own pets purple, items aqua, everything else dark gray. The map itself comes with one yellow for every
 * living thing but players, which are white. The kind "tracked", the players a source tells of, isn't drawn as a dot or
 * a face by the map's radar: {@link MapPlayers} is that source, and its faces have a frame in the player's color, which
 * the radar's own would cover.
 *
 * <p>The map keeps its kinds in two files: the one a new profile of its settings starts from ({@link #DEFAULTS}) and
 * the one of the profile a player has ({@link #PROFILE}). As the game starts, before the map reads them
 * (META-INF/neoforge.mods.toml has this mod load before it), a missing first file is written and one with the map's
 * own colors gets the pack's; only then is the second looked at, and only the colors that are still the map's own
 * change there. So this happens once: a color a player picked stays, and so does one a player sets back to the map's
 * own.
 */
public final class MapColors {
    private static final Logger LOGGER = LogUtils.getLogger();
    static final String DEFAULTS = "xaero/minimap/default_radar_categories_client.json";
    static final String PROFILE = "xaero/minimap/profiles/entity_radar_categories/default.cfg.json";
    private static final String KINDS = "/assets/cosmiocraft/map/radar_categories.json";
    private static final String NAME = "gui.xaero_entity_category_";
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    /** No color of its own: a kind takes its parent's. */
    private static final int NONE = -1;

    /** A kind's color as the map comes with it, and as the pack has it; numbers of the game's sixteen chat colors. */
    private record Change(int before, int after) {
    }

    private static final Map<String, Change> CHANGES = Map.of(
            "living", new Change(14, 10),
            "hostile", new Change(NONE, 12),
            "hostile_tamed", new Change(NONE, 13),
            "friendly", new Change(NONE, 10),
            "friendly_tamed", new Change(NONE, 13),
            "items", new Change(12, 11),
            "other_entities", new Change(5, 8));
    private static final String TRACKED = "tracked";
    private static final String DISPLAYED = "displayed";

    private MapColors() {
    }

    public static void prepare(Path configFolder) {
        if (!ModList.get().isLoaded("xaerominimap")) {
            return;
        }
        try (InputStream in = MapColors.class.getResourceAsStream(KINDS)) {
            if (in != null) {
                prepare(configFolder, new String(in.readAllBytes(), StandardCharsets.UTF_8));
            }
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft: cannot set the minimap's colors: {}", e.toString());
        }
    }

    /** True when something was written. */
    static boolean prepare(Path configFolder, String fresh) throws IOException {
        Path defaults = configFolder.resolve(DEFAULTS);
        Path profile = configFolder.resolve(PROFILE);
        if (Files.isRegularFile(defaults)) {
            Optional<String> changed = recolored(Files.readString(defaults, StandardCharsets.UTF_8));
            if (changed.isEmpty()) {
                return false;
            }
            write(defaults, changed.get());
        } else {
            write(defaults, fresh);
        }
        if (Files.isRegularFile(profile)) {
            Optional<String> changed = recolored(Files.readString(profile, StandardCharsets.UTF_8));
            if (changed.isPresent()) {
                write(profile, changed.get());
            }
        }
        return true;
    }

    /** The kinds with the pack's colors where they have the map's own; empty where none has or the text is no tree. */
    static Optional<String> recolored(String text) {
        try {
            JsonElement root = JsonParser.parseString(text);
            return root.isJsonObject() && recolor(root.getAsJsonObject())
                    ? Optional.of(GSON.toJson(root)) : Optional.empty();
        } catch (JsonParseException | IllegalStateException | NumberFormatException e) {
            return Optional.empty();
        }
    }

    private static boolean recolor(JsonObject kind) {
        boolean changed = false;
        if (kind.get("name") instanceof JsonElement name && name.isJsonPrimitive()
                && kind.get("settingOverrides") instanceof JsonObject settings) {
            String id = name.getAsString().startsWith(NAME) ? name.getAsString().substring(NAME.length()) : "";
            Change change = CHANGES.get(id);
            JsonElement color = settings.get("color");
            if (change != null && (color == null ? NONE : color.getAsInt()) == change.before()) {
                settings.addProperty("color", (double) change.after());
                changed = true;
            }
            if (id.equals(TRACKED) && !settings.has(DISPLAYED)) {
                settings.addProperty(DISPLAYED, false);
                changed = true;
            }
        }
        if (kind.get("subCategories") instanceof JsonArray children) {
            for (JsonElement child : children) {
                if (child instanceof JsonObject inner) {
                    changed |= recolor(inner);
                }
            }
        }
        return changed;
    }

    private static void write(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Path temporary = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(temporary, text, StandardCharsets.UTF_8);
        Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
    }
}
