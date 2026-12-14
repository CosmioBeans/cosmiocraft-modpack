package io.github.cosmiobeans.cosmiocraft_server.integration;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.world.Pregen;
import org.popcraft.chunky.ChunkyProvider;
import org.popcraft.chunky.api.ChunkyAPI;
import org.slf4j.Logger;

/**
 * Chunky's API. Load this class only when Chunky is installed, and only once the server has started: Chunky creates
 * its API while the server starts and drops it when the server stops.
 *
 * <p>Chunky 1.4.23's API is older than Chunky's current source: it has no start event, and its complete event carries
 * only the world. That event comes whenever a task ends, finished, paused or cancelled alike; the progress event's
 * {@code complete()} tells a finished task apart, so only the progress event is used.
 */
public final class ChunkyHooks {
    private static final Logger LOGGER = LogUtils.getLogger();

    private ChunkyHooks() {
    }

    /** Subscribes to Chunky's progress and returns the task controls the pregeneration feature uses. */
    public static Pregen.Tasks register(Pregen pregen) {
        ChunkyAPI api = ChunkyProvider.get().getApi();
        api.onGenerationProgress(event -> {
            long eta = event.hours() * 3600 + event.minutes() * 60 + event.seconds();
            pregen.progress(event.world(), event.chunks(), event.complete(), event.progress(), event.rate(), eta);
            if (event.complete() && ServerToolsConfig.LOG_OPTIONAL_MOD_EVENTS.get()) {
                LOGGER.info("Chunky: the task in {} finished", event.world());
            }
        });
        api.onGenerationComplete(event -> {
            if (ServerToolsConfig.LOG_OPTIONAL_MOD_EVENTS.get()) {
                LOGGER.info("Chunky: the task in {} ended", event.world());
            }
        });
        LOGGER.debug("Chunky API version {}", api.version());
        return new Pregen.Tasks() {
            @Override
            public boolean isRunning(String world) {
                return api().isRunning(world);
            }

            @Override
            public boolean pause(String world) {
                return api().pauseTask(world);
            }

            @Override
            public boolean resume(String world) {
                return api().continueTask(world);
            }
        };
    }

    private static ChunkyAPI api() {
        return ChunkyProvider.get().getApi();
    }
}
