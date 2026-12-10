package io.github.cosmiobeans.cosmiocraft.client;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.lang.management.ManagementFactory;
import net.minecraft.client.gui.screens.TitleScreen;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * The player's-game side of the mod. NeoForge constructs this class only in a game with a window
 * ({@code dist = Dist.CLIENT}), after {@link CosmioCraft}. Every class that uses client code lives in this package.
 */
@Mod(value = CosmioCraft.MOD_ID, dist = Dist.CLIENT)
public final class CosmioCraftClient {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static boolean titleScreenSeen;

    public CosmioCraftClient(IEventBus modBus, ModContainer container) {
        NeoForge.EVENT_BUS.addListener(CosmioCraftClient::onScreenOpening);
        LOGGER.info("CosmioCraft client part loaded");
    }

    private static void onScreenOpening(ScreenEvent.Opening event) {
        if (!titleScreenSeen && event.getNewScreen() instanceof TitleScreen) {
            titleScreenSeen = true;
            LOGGER.info("CosmioCraft: title screen reached {} ms after the game started",
                    ManagementFactory.getRuntimeMXBean().getUptime());
        }
    }
}
