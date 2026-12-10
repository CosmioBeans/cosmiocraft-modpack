package io.github.cosmiobeans.cosmiocraft_server.gametest;

import io.github.cosmiobeans.cosmiocraft_server.CosmioCraftServer;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * GameTests run on a real server by {@code gradlew runGameTestServer}. They live in the gametest source set, so they
 * never ship in the jar. "empty" is the 1x1x1 structure in src/gametest/resources/data/cosmiocraft_server/structure.
 */
@GameTestHolder(CosmioCraftServer.MOD_ID)
@PrefixGameTestTemplate(false)
public final class ServerToolsGameTests {
    private ServerToolsGameTests() {
    }

    @GameTest(template = "empty")
    public static void modLoadsOnTheServer(GameTestHelper helper) {
        helper.assertTrue(ModList.get().isLoaded(CosmioCraftServer.MOD_ID), "the mod is not loaded");
        helper.assertTrue(ServerToolsConfig.SPEC.isLoaded(), "the COMMON settings are not loaded");
        helper.assertFalse(Translations.get("es_ar", "fml.menu.mods.info.description.cosmiocraft_server")
                .equals(Translations.get("en_us", "fml.menu.mods.info.description.cosmiocraft_server")),
                "the Spanish text is missing from the jar");
        helper.succeed();
    }
}
