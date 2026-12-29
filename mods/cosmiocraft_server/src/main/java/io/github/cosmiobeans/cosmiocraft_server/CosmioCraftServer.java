package io.github.cosmiobeans.cosmiocraft_server;

import com.mojang.logging.LogUtils;
import java.util.Map;
import java.util.function.Supplier;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.InterModComms;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.fml.event.lifecycle.InterModEnqueueEvent;
import org.slf4j.Logger;

/**
 * The server-only mod. {@code dist = Dist.DEDICATED_SERVER} means NeoForge constructs this class only on a dedicated
 * server; in a player's game the jar would load but do nothing, and its mixins apply only on a dedicated server.
 *
 * <p>Server-only also means: no network channels, no registered content (blocks, items, entities and the like) and
 * only {@link ModConfig.Type#COMMON} settings, because NeoForge sends {@code SERVER} settings to every player.
 *
 * <p>What it does is in {@link ServerTools}; the files it writes are described in docs/server-files.md.
 *
 * <p>The one thing it hands to another mod: CosmioCraft, the pack's mod of both sides, is given a way to ask for the
 * times of the next restart and the next scheduled backup ({@link ServerTools#schedule()}), by NeoForge's messages
 * between mods. CosmioCraft sends them to the players' games, whose pause menu shows them. Without that mod the
 * message goes nowhere.
 */
@Mod(value = CosmioCraftServer.MOD_ID, dist = Dist.DEDICATED_SERVER)
public final class CosmioCraftServer {
    public static final String MOD_ID = "cosmiocraft_server";
    /** The pack's mod of both sides, and the name of the message it takes the times by. */
    static final String SHARED_MOD = "cosmiocraft";
    static final String SCHEDULE_MESSAGE = "schedule";
    private static final Logger LOGGER = LogUtils.getLogger();

    public CosmioCraftServer(IEventBus modBus, ModContainer container) {
        container.registerConfig(ModConfig.Type.COMMON, ServerToolsConfig.SPEC);
        String version = container.getModInfo().getVersion().toString();
        ServerTools.install(version);
        modBus.addListener((InterModEnqueueEvent event) -> InterModComms.sendTo(SHARED_MOD, SCHEDULE_MESSAGE,
                () -> (Supplier<Map<String, Long>>) ServerTools::schedule));
        LOGGER.info("CosmioCraft server tools {} loaded", version);
    }
}
