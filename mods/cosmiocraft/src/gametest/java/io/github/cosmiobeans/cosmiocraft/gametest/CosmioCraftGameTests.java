package io.github.cosmiobeans.cosmiocraft.gametest;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * GameTests run on a real server by {@code gradlew runGameTestServer}. They live in the gametest source set, so they
 * never ship in the jar. "empty" is the 1x1x1 structure in src/gametest/resources/data/cosmiocraft/structure.
 */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class CosmioCraftGameTests {
    private CosmioCraftGameTests() {
    }

    @GameTest(template = "empty")
    public static void modLoadsOnTheServer(GameTestHelper helper) {
        helper.assertTrue(ModList.get().isLoaded(CosmioCraft.MOD_ID), "the mod is not loaded");
        helper.succeed();
    }
}
