package io.github.cosmiobeans.cosmiocraft.spawn;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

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
}
