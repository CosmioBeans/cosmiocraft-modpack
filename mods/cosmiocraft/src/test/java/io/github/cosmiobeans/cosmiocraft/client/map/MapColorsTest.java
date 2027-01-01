package io.github.cosmiobeans.cosmiocraft.client.map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class MapColorsTest {
    /** The kinds as the map comes with them, without what this mod doesn't look at. */
    private static final String OWN = """
            {"name": "gui.xaero_entity_category_root", "settingOverrides": {"color": 13.0}, "subCategories": [
              {"name": "gui.xaero_entity_category_living", "settingOverrides": {"color": 14.0}, "subCategories": [
                {"name": "gui.xaero_entity_category_players", "settingOverrides": {"color": 15.0}, "subCategories": [
                  {"name": "gui.xaero_entity_category_tracked", "settingOverrides": {"icons": 2.0}, "subCategories": []}]},
                {"name": "gui.xaero_entity_category_hostile", "settingOverrides": {}, "subCategories": [
                  {"name": "gui.xaero_entity_category_hostile_tamed", "settingOverrides": {}, "subCategories": []}]},
                {"name": "gui.xaero_entity_category_friendly", "settingOverrides": {}, "subCategories": [
                  {"name": "gui.xaero_entity_category_friendly_tamed", "settingOverrides": {}, "subCategories": []}]}]},
              {"name": "gui.xaero_entity_category_items", "settingOverrides": {"color": 12.0}, "subCategories": []},
              {"name": "gui.xaero_entity_category_other_entities", "settingOverrides": {"color": 5.0}, "subCategories": []}]}
            """;
    private static final Map<String, Integer> PACK = Map.of("root", 13, "living", 10, "players", 15, "hostile", 12,
            "hostile_tamed", 13, "friendly", 10, "friendly_tamed", 13, "items", 11, "other_entities", 8);

    private static Map<String, Integer> colors(String text) {
        Map<String, Integer> colors = new LinkedHashMap<>();
        collect(JsonParser.parseString(text).getAsJsonObject(), colors);
        return colors;
    }

    private static void collect(JsonObject kind, Map<String, Integer> colors) {
        JsonElement color = kind.getAsJsonObject("settingOverrides").get("color");
        if (color != null) {
            colors.put(kind.get("name").getAsString().replace("gui.xaero_entity_category_", ""), color.getAsInt());
        }
        kind.getAsJsonArray("subCategories").forEach(child -> collect(child.getAsJsonObject(), colors));
    }

    private static String shipped() throws IOException {
        try (InputStream in = MapColors.class.getResourceAsStream("/assets/cosmiocraft/map/radar_categories.json")) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    @Test
    void everyKindGetsThePacksColor() throws IOException {
        assertEquals(PACK, colors(MapColors.recolored(OWN).orElseThrow()));
        assertEquals(PACK, colors(shipped()));
        assertTrue(MapColors.recolored(shipped()).isEmpty());
    }

    @Test
    void theRadarLeavesThePlayersOfASourceOut() throws IOException {
        for (String text : new String[] {MapColors.recolored(OWN).orElseThrow(), shipped()}) {
            JsonObject tracked = kind(JsonParser.parseString(text).getAsJsonObject(), "gui.xaero_entity_category_tracked");
            assertFalse(tracked.getAsJsonObject("settingOverrides").get("displayed").getAsBoolean());
        }
        String shown = MapColors.recolored(OWN).orElseThrow().replace("\"displayed\": false", "\"displayed\": true");
        assertTrue(MapColors.recolored(shown).isEmpty(), "a player who shows them keeps them");
    }

    private static JsonObject kind(JsonObject from, String name) {
        if (from.get("name").getAsString().equals(name)) {
            return from;
        }
        for (JsonElement child : from.getAsJsonArray("subCategories")) {
            JsonObject found = kind(child.getAsJsonObject(), name);
            if (found != null) {
                return found;
            }
        }
        return null;
    }

    @Test
    void aColorAPlayerPickedStays() {
        String picked = OWN.replace("{\"color\": 12.0}", "{\"color\": 6.0}");
        assertEquals(6, colors(MapColors.recolored(picked).orElseThrow()).get("items"));
    }

    @Test
    void textOfAnotherShapeIsLeftAlone() {
        for (String text : new String[] {"", "[]", "{}", "not json", "{\"name\": 3, \"settingOverrides\": []}"}) {
            assertTrue(MapColors.recolored(text).isEmpty(), text);
        }
    }

    @Test
    void itHappensOnce(@TempDir Path config) throws IOException {
        Path defaults = config.resolve(MapColors.DEFAULTS);
        Path profile = config.resolve(MapColors.PROFILE);
        Files.createDirectories(profile.getParent());
        Files.writeString(defaults, OWN);
        Files.writeString(profile, OWN);
        assertTrue(MapColors.prepare(config, shipped()));
        assertEquals(PACK, colors(Files.readString(defaults)));
        assertEquals(PACK, colors(Files.readString(profile)));
        // The player sets the map's own colors again: they stay.
        Files.writeString(profile, OWN);
        assertFalse(MapColors.prepare(config, shipped()));
        assertEquals(OWN, Files.readString(profile));
    }

    @Test
    void aNewGameStartsWithThePacksKinds(@TempDir Path config) throws IOException {
        assertTrue(MapColors.prepare(config, shipped()));
        assertEquals(shipped(), Files.readString(config.resolve(MapColors.DEFAULTS)));
        assertFalse(Files.exists(config.resolve(MapColors.PROFILE)));
    }
}
