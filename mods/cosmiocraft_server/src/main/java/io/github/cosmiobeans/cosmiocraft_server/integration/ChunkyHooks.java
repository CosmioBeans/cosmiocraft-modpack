package io.github.cosmiobeans.cosmiocraft_server.integration;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import org.popcraft.chunky.ChunkyProvider;
import org.popcraft.chunky.api.ChunkyAPI;
import org.slf4j.Logger;

/**
 * Chunky's API. Load this class only when Chunky is installed, and only once the server has started: Chunky creates
 * its API while the server starts and drops it when the server stops.
 */
public final class ChunkyHooks {
    private static final Logger LOGGER = LogUtils.getLogger();

    private ChunkyHooks() {
    }

    public static void register() {
        ChunkyAPI api = ChunkyProvider.get().getApi();
        api.onGenerationComplete(event -> {
            if (ServerToolsConfig.LOG_OPTIONAL_MOD_EVENTS.get()) {
                LOGGER.info("Chunky: finished pregenerating {}", event.world());
            }
        });
        LOGGER.debug("Chunky API version {}", api.version());
    }
}
