package io.github.cosmiobeans.cosmiocraft_server;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.integration.ChunkyHooks;
import io.github.cosmiobeans.cosmiocraft_server.integration.FtbQuestsHooks;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import org.slf4j.Logger;

/**
 * The server-only mod. {@code dist = Dist.DEDICATED_SERVER} means NeoForge constructs this class only on a dedicated
 * server; in a player's game the jar would load but do nothing.
 *
 * <p>Server-only also means: no network channels, no registered content (blocks, items, entities and the like) and
 * only {@link ModConfig.Type#COMMON} settings, because NeoForge sends {@code SERVER} settings to every player.
 */
@Mod(value = CosmioCraftServer.MOD_ID, dist = Dist.DEDICATED_SERVER)
public final class CosmioCraftServer {
    public static final String MOD_ID = "cosmiocraft_server";
    private static final Logger LOGGER = LogUtils.getLogger();

    public CosmioCraftServer(IEventBus modBus, ModContainer container) {
        container.registerConfig(ModConfig.Type.COMMON, ServerToolsConfig.SPEC);
        NeoForge.EVENT_BUS.addListener(CosmioCraftServer::onServerStarted);
        LOGGER.info("CosmioCraft server tools {} loaded", container.getModInfo().getVersion());
    }

    private static void onServerStarted(ServerStartedEvent event) {
        LOGGER.info("CosmioCraft server tools: optional mods present: {}", OptionalMods.present());
        // Each optional mod's classes are touched only after ModList says the mod is there.
        if (OptionalMods.isLoaded(OptionalMods.FTB_QUESTS)) {
            FtbQuestsHooks.register();
        }
        if (OptionalMods.isLoaded(OptionalMods.CHUNKY)) {
            ChunkyHooks.register();
        }
    }
}
