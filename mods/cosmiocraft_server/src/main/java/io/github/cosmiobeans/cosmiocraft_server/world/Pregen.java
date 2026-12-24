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
 * the last player leaves. While the pack updater's lock exists the tasks are left alone, and the change is made
 * once the lock is gone. Records Chunky's progress. Works through {@link Tasks}, which the Chunky integration
 * provides; without Chunky it does nothing.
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

    /**
     * Which worlds this mod paused, and the change that waits for the update lock to go. It knows no threads and no
     * files; {@link Pregen} uses it on the writer thread only.
     */
    static final class Paused {
        private final Set<String> worlds = new TreeSet<>();
        private int waitingPlayers = -1;
        private List<String> waitingWorlds = List.of();

        /**
         * Acts on a number of players online: with players, pauses the running tasks of the worlds given; with none,
         * continues the tasks this mod paused. Returns the worlds whose task changed. With the lock nothing changes,
         * and the number waits until {@link #retry} is called without it.
         */
        List<String> apply(Tasks chunky, int players, List<String> all, boolean lock) {
            if (lock) {
                waitingPlayers = players;
                waitingWorlds = List.copyOf(all);
                return List.of();
            }
            waitingPlayers = -1;
            waitingWorlds = List.of();
            List<String> changed = new ArrayList<>();
            if (players > 0) {
                for (String world : all) {
                    if (!worlds.contains(world) && chunky.isRunning(world) && chunky.pause(world)) {
                        worlds.add(world);
                        changed.add(world);
                    }
                }
            } else {
                for (String world : worlds) {
                    if (chunky.resume(world)) {
                        changed.add(world);
                    }
                }
                worlds.clear();
            }
            return changed;
        }

        /** Whether a change waits for the lock to go. */
        boolean waits() {
            return waitingPlayers >= 0;
        }

        /** The number of players the waiting change was for, or -1. */
        int waitingPlayers() {
            return waitingPlayers;
        }

        /** Makes the waiting change, if there is one: see {@link #apply}. */
        List<String> retry(Tasks chunky, boolean lock) {
            return waits() ? apply(chunky, waitingPlayers, waitingWorlds, lock) : List.of();
        }

        List<String> worlds() {
            return List.copyOf(worlds);
        }
    }

    private final ServerTools tools;
    private volatile Tasks tasks;
    /** Writer thread only. */
    private final Paused paused = new Paused();
    private volatile List<String> pausedView = List.of();
    private volatile boolean lockHeld;
    /** A change waits for the update lock to go: {@link #poll} looks for it. */
    private volatile boolean waiting;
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

    /**
     * Server thread, once a second. A change that waited for the update lock is made once the lock is gone: without
     * this, tasks paused for players stayed paused after the last player left during an update, until the next join.
     */
    public void poll() {
        if (waiting && tasks != null) {
            tools.writer.submit(() -> {
                Tasks chunky = tasks;
                if (chunky != null && paused.waits()) {
                    int players = paused.waitingPlayers();
                    lockHeld = Files.exists(tools.paths.updateLock());
                    report(players, paused.retry(chunky, lockHeld));
                }
            });
        }
    }

    private void apply(int players, List<String> worlds) {
        Tasks chunky = tasks;
        if (chunky == null) {
            return;
        }
        lockHeld = Files.exists(tools.paths.updateLock());
        if (lockHeld) {
            LOGGER.debug("CosmioCraft server tools: the update lock exists; Chunky's tasks are left alone for now");
        }
        report(players, paused.apply(chunky, players, worlds, lockHeld));
    }

    /** Writer thread: records what a change did, and what waits. */
    private void report(int players, List<String> changed) {
        waiting = paused.waits();
        pausedView = paused.worlds();
        if (changed.isEmpty()) {
            return;
        }
        if (players > 0) {
            tools.event(Event.of("pregen-paused").put("worlds", changed).put("players", players));
            LOGGER.info("CosmioCraft server tools: paused Chunky in {} while players are online", changed);
        } else {
            tools.event(Event.of("pregen-continued").put("worlds", changed));
            LOGGER.info("CosmioCraft server tools: continued Chunky in {}; no players online", changed);
        }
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
