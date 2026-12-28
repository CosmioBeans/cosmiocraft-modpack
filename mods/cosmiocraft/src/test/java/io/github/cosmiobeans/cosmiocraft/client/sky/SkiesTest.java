package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

/**
 * The list of the pack's skies against the two files that name its worlds a second time. A world stands in one sky;
 * {@code planet_shaders.json} calls it what its sky says, and a world that file gives to the star map has a sky; and
 * each sky's switch has its texts. So a world or a sky added in one place and not in the other fails here.
 */
class SkiesTest {
    private static JsonObject file(String path) throws IOException {
        try (InputStream in = SkiesTest.class.getResourceAsStream(path)) {
            assertNotNull(in, path);
            try (Reader reader = new InputStreamReader(in, StandardCharsets.UTF_8)) {
                return JsonParser.parseReader(reader).getAsJsonObject();
            }
        }
    }

    private static Map<String, String> shaderWorlds() throws IOException {
        Map<String, String> worlds = new TreeMap<>();
        file("/assets/cosmiocraft/planet_shaders.json").getAsJsonObject("worlds").entrySet()
                .forEach(entry -> worlds.put(entry.getKey(), entry.getValue().getAsString()));
        return worlds;
    }

    @Test
    void everySkyHasItsOwnNameAndItsOwnWorlds() {
        Set<String> names = new HashSet<>();
        Set<ResourceLocation> worlds = new HashSet<>();
        for (WorldSky sky : Skies.ALL) {
            assertTrue(names.add(sky.name()), sky.name() + " is the name of two skies");
            assertFalse(sky.worlds().isEmpty(), sky.name() + " has no world");
            for (ResourceLocation world : sky.worlds()) {
                assertTrue(worlds.add(world), world + " has two skies");
            }
        }
        assertEquals(List.of("overworld", "space", "mars", "venus", "aether", "end"),
                Skies.ALL.stream().map(WorldSky::name).toList());
    }

    @Test
    void theShaderFileCallsEveryWorldWhatItsSkySays() throws IOException {
        Map<String, String> file = shaderWorlds();
        for (WorldSky sky : Skies.ALL) {
            for (ResourceLocation world : sky.worlds()) {
                assertEquals(sky.shaderWorld(), file.get(world.toString()),
                        world + " in planet_shaders.json, against the sky " + sky.name());
            }
        }
    }

    @Test
    void everyWorldTheShaderFileGivesTheStarMapHasASky() throws IOException {
        Set<String> withSky = new HashSet<>();
        Skies.ALL.forEach(sky -> sky.worlds().forEach(world -> withSky.add(world.toString())));
        shaderWorlds().forEach((world, kinds) -> {
            List<String> each = List.of(kinds.split(" "));
            if (each.contains(ShaderPatches.HOME) || each.contains(ShaderPatches.SPACE)
                    || each.contains(ShaderPatches.THIN)) {
                assertTrue(withSky.contains(world), world + " is \"" + kinds + "\" and has no sky");
            }
        });
    }

    @Test
    void theEndIsLeftToTheShaderPacks() throws IOException {
        assertNull(Skies.END.shaderWorld());
        assertFalse(shaderWorlds().containsKey("minecraft:the_end"));
    }

    @Test
    void theSunHasTheWidthOfEachWorld() {
        assertEquals(1, Skies.SPACE.sunWidth(ResourceLocation.parse("northstar:moon")));
        assertEquals(1, Skies.OVERWORLD.sunWidth(ResourceLocation.parse("minecraft:overworld")));
        for (String world : List.of("northstar:mercury", "northstar:mercury_orbit")) {
            assertEquals(2.6, Skies.SPACE.sunWidth(ResourceLocation.parse(world)), world);
            assertTrue(Skies.SPACE.corona(ResourceLocation.parse(world)), world);
        }
        assertEquals(1.4, Skies.SPACE.sunWidth(ResourceLocation.parse("northstar:venus_orbit")));
        assertFalse(Skies.SPACE.corona(ResourceLocation.parse("northstar:venus_orbit")));
        // Mars and its orbit are two skies with one sun.
        assertEquals(Skies.MARS.sunWidth(ResourceLocation.parse("northstar:mars")),
                Skies.SPACE.sunWidth(ResourceLocation.parse("northstar:mars_orbit")));
        assertTrue(Skies.MARS.sunWidth(ResourceLocation.parse("northstar:mars")) < 1);
        assertTrue(Skies.VENUS.sunHidden());
        assertEquals(List.of(Skies.VENUS), Skies.ALL.stream().filter(WorldSky::sunHidden).toList());
    }

    @Test
    void everySkysSwitchHasItsTexts() throws IOException {
        for (String language : List.of("en_us", "es_es")) {
            JsonObject texts = file("/assets/cosmiocraft/lang/" + language + ".json");
            for (WorldSky sky : Skies.ALL) {
                String key = "cosmiocraft.configuration." + sky.name() + "Sky";
                assertTrue(texts.has(key), key + " in " + language);
                assertTrue(texts.has(key + ".tooltip"), key + ".tooltip in " + language);
            }
        }
    }
}
