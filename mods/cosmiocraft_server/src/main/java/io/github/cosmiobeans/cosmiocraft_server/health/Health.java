package io.github.cosmiobeans.cosmiocraft_server.health;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.mixin.LevelTickersAccessor;
import java.time.Duration;
import java.time.Instant;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import org.slf4j.Logger;

/**
 * Health by dimension, from the tick times NeoForge keeps for each dimension (the last 100 ticks, as
 * {@code /neoforge tps} shows them): mean and worst milliseconds, loaded chunks, entities, ticking block entities
 * and players. Server thread only.
 */
public final class Health {
    private static final Logger LOGGER = LogUtils.getLogger();

    private final ServerTools tools;
    private final LagWatch lag = new LagWatch();

    public Health(ServerTools tools) {
        this.tools = tools;
    }

    public static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }

    /** Mean of the recorded entries; ticks not yet run (zero) are left out. */
    public static double mean(long[] nanos) {
        if (nanos == null) {
            return 0;
        }
        long sum = 0;
        int count = 0;
        for (long value : nanos) {
            if (value > 0) {
                sum += value;
                count++;
            }
        }
        return count == 0 ? 0 : (double) sum / count;
    }

    public static long worst(long[] nanos) {
        long worst = 0;
        if (nanos != null) {
            for (long value : nanos) {
                worst = Math.max(worst, value);
            }
        }
        return worst;
    }

    /** Every second: writes a lag event when a dimension's mean stays above the threshold, and when it recovers. */
    public void checkLag(MinecraftServer server, Instant now) {
        double threshold = ServerToolsConfig.LAG_MILLISECONDS.get();
        Duration hold = Duration.ofSeconds(ServerToolsConfig.LAG_SECONDS.get());
        for (ServerLevel level : server.getAllLevels()) {
            long[] times = server.getTickTime(level.dimension());
            String id = level.dimension().location().toString();
            LagWatch.Change change = lag.update(id, mean(times) / 1_000_000.0, worst(times) / 1_000_000.0, now,
                    threshold, hold);
            if (change == null) {
                continue;
            }
            tools.event(Event.of(change.lagging() ? "lag" : "lag-end", now)
                    .put("dimension", id)
                    .put("meanMs", round(change.meanMs()))
                    .put("worstMs", round(change.worstMs()))
                    .put("seconds", change.seconds())
                    .put("players", level.players().size()));
            if (change.lagging()) {
                LOGGER.info("CosmioCraft server tools: {} lags: {} ms per tick on average for {} s", id,
                        round(change.meanMs()), change.seconds());
            }
        }
    }

    /** The dimensions for the state snapshot. */
    public JsonArray dimensions(MinecraftServer server) {
        JsonArray list = new JsonArray();
        for (ServerLevel level : server.getAllLevels()) {
            long[] times = server.getTickTime(level.dimension());
            String id = level.dimension().location().toString();
            JsonObject item = new JsonObject();
            item.addProperty("id", id);
            item.addProperty("meanMs", round(mean(times) / 1_000_000.0));
            item.addProperty("worstMs", round(worst(times) / 1_000_000.0));
            item.addProperty("lagging", lag.lagging(id));
            item.addProperty("chunks", level.getChunkSource().getLoadedChunksCount());
            int entities = 0;
            for (var ignored : level.getAllEntities()) {
                entities++;
            }
            item.addProperty("entities", entities);
            item.addProperty("blockEntities", ((LevelTickersAccessor) level).cosmiocraft_server$blockEntityTickers().size());
            item.addProperty("players", level.players().size());
            list.add(item);
        }
        return list;
    }
}
