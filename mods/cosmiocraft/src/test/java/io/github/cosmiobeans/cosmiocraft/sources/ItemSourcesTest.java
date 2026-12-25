package io.github.cosmiobeans.cosmiocraft.sources;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.StringReader;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The file of where items come from: how it is read, and that the mod's own copy is there and whole. */
class ItemSourcesTest {
    @Test
    void anEntryNamesItsMobsBlocksChestsAndWays() {
        List<ItemSources> all = ItemSources.read(new StringReader("""
                {"about": "a test", "items": {
                  "quark:diamond_heart": {"mobs": ["quark:stoneling"]},
                  "aquaculture:carp": {"fishing": true, "mobs": ["aquaculture:carp"]},
                  "northstar:martian_strawberry": {"blocks": ["northstar:martian_strawberry_bush"], "chests": ["northstar"]},
                  "minecraft:pottery_sherd": {"brushing": true}
                }}"""));
        assertEquals(4, all.size());
        assertEquals(new ItemSources("quark:diamond_heart", List.of("quark:stoneling"), List.of(), List.of(), false, false),
                all.get(0));
        assertTrue(all.get(1).fishing());
        assertEquals(List.of("northstar:martian_strawberry_bush"), all.get(2).blocks());
        assertEquals(List.of("northstar"), all.get(2).chests());
        assertTrue(all.get(3).brushing());
    }

    @Test
    void whatIsNotAnIdOrASourceIsLeftOut() {
        List<ItemSources> all = ItemSources.read(new StringReader("""
                {"items": {
                  "Not An Id": {"mobs": ["minecraft:zombie"]},
                  "minecraft:bone": {"mobs": ["minecraft:skeleton", "a b", 7], "chests": ["Bad Name"], "fishing": "yes"},
                  "minecraft:stone": {},
                  "minecraft:dirt": {"mobs": "minecraft:zombie"},
                  "minecraft:sand": 3
                }}"""));
        assertEquals(List.of(new ItemSources("minecraft:bone", List.of("minecraft:skeleton"), List.of(), List.of(), false,
                false)), all);
        assertEquals(List.of(), ItemSources.read(new StringReader("[]")));
        assertEquals(List.of(), ItemSources.read(new StringReader("{\"items\": []}")));
    }

    @Test
    void theModsOwnFileIsThereAndNamesKnownDrops() {
        List<ItemSources> all = ItemSources.load();
        assertTrue(all.size() > 500, "sources.json has " + all.size() + " entries: run tools/build-sources.py");
        ItemSources blazeRod = all.stream().filter(s -> s.item().equals("minecraft:blaze_rod")).findFirst().orElseThrow();
        assertTrue(blazeRod.mobs().contains("minecraft:blaze"));
        assertFalse(all.stream().anyMatch(ItemSources::isEmpty));
        assertEquals(all.size(), all.stream().map(ItemSources::item).distinct().count());
    }
}
