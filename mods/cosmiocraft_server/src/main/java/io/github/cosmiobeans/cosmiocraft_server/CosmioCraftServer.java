package io.github.cosmiobeans.cosmiocraft_server;

import com.mojang.logging.LogUtils;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import org.slf4j.Logger;

/**
 * The server-only mod. {@code dist = Dist.DEDICATED_SERVER} means NeoForge constructs this class only on a dedicated
 * server; in a player's game the jar would load but do nothing, and its mixins apply only on a dedicated server.
 *
 * <p>Server-only also means: no network channels, no registered content (blocks, items, entities and the like) and
 * only {@link ModConfig.Type#COMMON} settings, because NeoForge sends {@code SERVER} settings to every player.
 *
 * <p>What it does is in {@link ServerTools}; the files it writes are described in docs/server-files.md.
 */
@Mod(value = CosmioCraftServer.MOD_ID, dist = Dist.DEDICATED_SERVER)
public final class CosmioCraftServer {
    public static final String MOD_ID = "cosmiocraft_server";
    private static final Logger LOGGER = LogUtils.getLogger();

    public CosmioCraftServer(IEventBus modBus, ModContainer container) {
        container.registerConfig(ModConfig.Type.COMMON, ServerToolsConfig.SPEC);
        String version = container.getModInfo().getVersion().toString();
        ServerTools.install(version);
        LOGGER.info("CosmioCraft server tools {} loaded", version);
    }
}
