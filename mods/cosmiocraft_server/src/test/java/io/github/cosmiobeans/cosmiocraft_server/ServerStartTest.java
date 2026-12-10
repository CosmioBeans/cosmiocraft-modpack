package io.github.cosmiobeans.cosmiocraft_server;

import static org.junit.jupiter.api.Assertions.assertTrue;

import net.minecraft.server.MinecraftServer;
import net.neoforged.fml.ModList;
import net.neoforged.testframework.junit.EphemeralTestServerProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

/**
 * Tests with a running server: NeoForge's test framework starts a temporary server with this mod loaded and passes
 * it to each test. The tests run in a server environment, so the mod's main class has been constructed.
 */
@ExtendWith(EphemeralTestServerProvider.class)
class ServerStartTest {
    @Test
    void theModAndItsSettingsLoadWithTheServer(MinecraftServer server) {
        assertTrue(server.isRunning());
        assertTrue(ModList.get().isLoaded(CosmioCraftServer.MOD_ID));
        assertTrue(ServerToolsConfig.SPEC.isLoaded());
    }
}
