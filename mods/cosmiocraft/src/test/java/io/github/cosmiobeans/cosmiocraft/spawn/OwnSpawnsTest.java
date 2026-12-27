package io.github.cosmiobeans.cosmiocraft.spawn;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Which mobs a dimension keeps: its own mods' mobs, the game's where the dimension lists them, none from elsewhere; a
 * wild monster enters only a dimension that lists its mod, and the game's own dimensions take every monster.
 */
class OwnSpawnsTest {
    private static final List<String> AETHER = List.of("aether", "deep_aether");

    @Test
    void aDimensionsOwnMobsStay() {
        assertTrue(OwnSpawns.stays("aether", AETHER));
        assertTrue(OwnSpawns.stays("deep_aether", AETHER));
    }

    @Test
    void mobsFromElsewhereGo() {
        assertFalse(OwnSpawns.stays("minecraft", AETHER));
        assertFalse(OwnSpawns.stays("born_in_chaos_v1", AETHER));
        assertFalse(OwnSpawns.stays("creeperoverhaul", AETHER));
    }

    @Test
    void theGamesMobsStayWhereTheDimensionListsThem() {
        assertTrue(OwnSpawns.stays("minecraft", List.of("twilightforest", "minecraft")));
    }

    @Test
    void aWildMonsterEntersOnlyADimensionThatListsItsMod() {
        List<OwnSpawns> rules = List.of(new OwnSpawns(AETHER, AETHER),
                new OwnSpawns(List.of("twilightforest"), List.of("twilightforest", "minecraft")));
        assertFalse(OwnDimensions.mayEnter("minecraft", "aether", rules));
        assertFalse(OwnDimensions.mayEnter("born_in_chaos_v1", "twilightforest", rules));
        assertTrue(OwnDimensions.mayEnter("minecraft", "twilightforest", rules));
        assertTrue(OwnDimensions.mayEnter("deep_aether", "aether", rules));
    }

    @Test
    void theGamesOwnDimensionsTakeEveryMonster() {
        List<OwnSpawns> rules = List.of(new OwnSpawns(AETHER, AETHER));
        assertTrue(OwnDimensions.mayEnter("aether", "minecraft", rules));
        assertTrue(OwnDimensions.mayEnter("born_in_chaos_v1", "minecraft", rules));
        assertTrue(OwnDimensions.mayEnter("minecraft", "aether", List.of()));
    }

    /** A stored room of Applied Energistics 2 takes the monsters that stand in it, and no spawn of another mod. */
    @Test
    void aDimensionThatHoldsWhatPlayersPutThereTakesEveryMonster() {
        List<String> stored = List.of("ae2");
        List<OwnSpawns> rules = List.of(new OwnSpawns(stored, stored, true), new OwnSpawns(AETHER, AETHER));
        assertTrue(OwnDimensions.mayEnter("minecraft", "ae2", rules));
        assertTrue(OwnDimensions.mayEnter("born_in_chaos_v1", "ae2", rules));
        assertFalse(OwnSpawns.stays("born_in_chaos_v1", stored));
        assertFalse(OwnDimensions.mayEnter("minecraft", "aether", rules));
    }
}
