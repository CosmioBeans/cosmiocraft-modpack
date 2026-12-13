package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.nio.file.Files;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import org.slf4j.Logger;

/**
 * Pregeneration while the server is empty: pauses running Chunky tasks when a player joins and continues them when
 * the last player leaves, unless the pack updater's lock exists. Records Chunky's progress. Works through
 * {@link Tasks}, which the Chunky integration provides; without Chunky it does nothing.
 */
public final class Pregen {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final Duration PROGRESS_GAP = Duration.ofSeconds(60);

    /** Chunky's tasks, by world name (the dimension id). Called on the writer thread. */
    public interface Tasks {
        boolean isRunning(String world);

        boolean pause(String world);

        boolean resume(String world);
    }

    private final ServerTools tools;
    private volatile Tasks tasks;
    /** Worlds this mod paused; writer thread only. */
    private final Set<String> paused = new TreeSet<>();
    private volatile List<String> pausedView = List.of();
    private volatile boolean lockHeld;
    private final Map<String, JsonObject> progress = new ConcurrentHashMap<>();
    private final Map<String, Instant> lastProgressEvent = new ConcurrentHashMap<>();

    public Pregen(ServerTools tools) {
        this.tools = tools;
    }

    public void attach(Tasks chunky) {
        this.tasks = chunky;
    }

    public void detach() {
        this.tasks = null;
    }

    /** Server thread: the number of players changed. The work happens on the writer thread. */
    public void playersChanged(MinecraftServer server, int players) {
        if (tasks == null || !ServerToolsConfig.PREGEN_PAUSE.get()) {
            return;
        }
        List<String> worlds = new ArrayList<>();
        for (ServerLevel level : server.getAllLevels()) {
            worlds.add(level.dimension().location().toString());
        }
        tools.writer.submit(() -> apply(players, worlds));
    }

    private void apply(int players, List<String> worlds) {
        Tasks chunky = tasks;
        if (chunky == null) {
            return;
        }
        lockHeld = Files.exists(tools.paths.updateLock());
        if (lockHeld) {
            LOGGER.debug("CosmioCraft server tools: the update lock exists; Chunky's tasks are left alone");
            return;
        }
        List<String> changed = new ArrayList<>();
        if (players > 0) {
            for (String world : worlds) {
                if (!paused.contains(world) && chunky.isRunning(world) && chunky.pause(world)) {
                    paused.add(world);
                    changed.add(world);
                }
            }
            if (!changed.isEmpty()) {
                tools.event(Event.of("pregen-paused").put("worlds", changed).put("players", players));
                LOGGER.info("CosmioCraft server tools: paused Chunky in {} while players are online", changed);
            }
        } else {
            for (String world : paused) {
                if (chunky.resume(world)) {
                    changed.add(world);
                }
            }
            paused.clear();
            if (!changed.isEmpty()) {
                tools.event(Event.of("pregen-continued").put("worlds", changed));
                LOGGER.info("CosmioCraft server tools: continued Chunky in {}; no players online", changed);
            }
        }
        pausedView = List.copyOf(paused);
    }

    /** Chunky's thread: a task reported progress. One event a minute per world, and one when it finishes. */
    public void progress(String world, long chunks, boolean complete, float percent, double rate, long etaSeconds) {
        Instant now = Instant.now();
        JsonObject item = new JsonObject();
        item.addProperty("chunks", chunks);
        item.addProperty("percent", Math.round(percent * 100) / 100.0);
        item.addProperty("rate", Math.round(rate * 10) / 10.0);
        item.addProperty("etaSeconds", etaSeconds);
        item.addProperty("complete", complete);
        item.addProperty("time", Json.time(now));
        progress.put(world, item);
        Instant last = lastProgressEvent.get(world);
        if (complete || last == null || Duration.between(last, now).compareTo(PROGRESS_GAP) >= 0) {
            lastProgressEvent.put(world, now);
            tools.event(Event.of(complete ? "pregen-done" : "pregen-progress", now)
                    .put("world", world)
                    .put("chunks", chunks)
                    .put("percent", Math.round(percent * 100) / 100.0)
                    .put("rate", Math.round(rate * 10) / 10.0)
                    .put("etaSeconds", etaSeconds));
        }
    }

    public JsonObject json() {
        JsonObject json = new JsonObject();
        json.addProperty("chunky", tasks != null);
        json.addProperty("updateLock", lockHeld);
        JsonArray pausedJson = new JsonArray();
        pausedView.forEach(pausedJson::add);
        json.add("pausedByMod", pausedJson);
        JsonObject tasksJson = new JsonObject();
        new TreeMap<>(progress).forEach(tasksJson::add);
        json.add("tasks", tasksJson);
        return json;
    }
}
