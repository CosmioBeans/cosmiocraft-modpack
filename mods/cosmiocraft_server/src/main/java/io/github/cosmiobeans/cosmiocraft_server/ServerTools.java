package io.github.cosmiobeans.cosmiocraft_server;

import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.control.ControlFile;
import io.github.cosmiobeans.cosmiocraft_server.control.Countdown;
import io.github.cosmiobeans.cosmiocraft_server.control.DashboardLink;
import io.github.cosmiobeans.cosmiocraft_server.files.AtomicFiles;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.files.EventLog;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import io.github.cosmiobeans.cosmiocraft_server.files.ModPaths;
import io.github.cosmiobeans.cosmiocraft_server.files.Writer;
import io.github.cosmiobeans.cosmiocraft_server.health.Health;
import io.github.cosmiobeans.cosmiocraft_server.health.JoinTimes;
import io.github.cosmiobeans.cosmiocraft_server.integration.ChunkyHooks;
import io.github.cosmiobeans.cosmiocraft_server.integration.EasyAuthHooks;
import io.github.cosmiobeans.cosmiocraft_server.integration.FtbQuestsHooks;
import io.github.cosmiobeans.cosmiocraft_server.net.Connections;
import io.github.cosmiobeans.cosmiocraft_server.net.StatusField;
import io.github.cosmiobeans.cosmiocraft_server.world.CommonWorks;
import io.github.cosmiobeans.cosmiocraft_server.world.Milestones;
import io.github.cosmiobeans.cosmiocraft_server.world.Pregen;
import io.github.cosmiobeans.cosmiocraft_server.world.RulesFile;
import io.github.cosmiobeans.cosmiocraft_server.world.WeekQuests;
import io.github.cosmiobeans.cosmiocraft_server.world.WorldCertificate;
import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import net.minecraft.SharedConstants;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.game.ClientboundSetTitleTextPacket;
import net.minecraft.network.protocol.game.ClientboundSetTitlesAnimationPacket;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.storage.LevelResource;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.entity.player.AdvancementEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.level.LevelEvent;
import net.neoforged.neoforge.event.server.ServerAboutToStartEvent;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.event.server.ServerStoppingEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.internal.versions.neoforge.NeoForgeVersion;
import org.slf4j.Logger;

/**
 * The running mod: the writer thread, the event file, the state snapshot and the parts that feed them. One instance
 * per game process; {@link #active()} gives it to the mixins.
 *
 * <p>Threads: game events arrive on the server thread, logins on network threads, Chunky's progress on Chunky's
 * threads. Each of them only builds small objects and hands them to the writer thread, which does every file read
 * and write while the server runs. The only exceptions are reads at startup, before players can join.
 */
public final class ServerTools {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static volatile ServerTools active;

    public final ModPaths paths;
    public final ZoneId zone = ZoneId.systemDefault();
    public final Writer writer = new Writer("CosmioCraft server tools writer", 4096);
    public final StatusField status = new StatusField();
    public final Connections connections;
    public final Milestones milestones;
    public final CommonWorks works;
    public final WeekQuests week;
    public final Health health;
    private final JoinTimes joinTimes = new JoinTimes();
    public final Pregen pregen;
    private final RulesFile rules;
    public final DashboardLink dashboard;
    private final EventLog eventLog;
    private final String modVersion;
    private final Countdown countdown = new Countdown();
    private final AtomicLong eventFailures = new AtomicLong();
    private volatile ControlFile control = ControlFile.NONE;
    private volatile String packVersion;

    // One server run; server thread only unless noted.
    private volatile MinecraftServer server;
    private String runId;
    private Instant runStart;
    private boolean stopping;
    private Instant lastSecond = Instant.EPOCH;
    private Instant lastSnapshot = Instant.EPOCH;
    private Instant lastHeartbeat;
    private volatile boolean savingPaused;
    private boolean newWorld;
    private boolean spawnFromConfig;
    private JsonObject finalState;

    private ServerTools(ModPaths paths, String modVersion) {
        this.paths = paths;
        this.modVersion = modVersion;
        this.eventLog = new EventLog(paths.folder(), zone, ServerToolsConfig.EVENT_DAYS::get);
        this.connections = new Connections(this);
        this.milestones = new Milestones(this);
        this.works = new CommonWorks(this);
        this.week = new WeekQuests(this);
        this.health = new Health(this);
        this.pregen = new Pregen(this);
        this.rules = new RulesFile(this);
        this.dashboard = new DashboardLink(paths, writer, task -> {
            MinecraftServer current = server;
            if (current != null) {
                current.execute(task);
            }
        });
    }

    public static ServerTools active() {
        return active;
    }

    /** The status JSON with the {@code cosmiocraft} object, for the ping mixin; null to answer unchanged. */
    public static String statusJson(MinecraftServer server) {
        ServerTools tools = active;
        if (tools == null || server == null) {
            return null;
        }
        try {
            return tools.status.mergedFor(server.getStatusJson());
        } catch (RuntimeException e) {
            LOGGER.debug("CosmioCraft server tools: could not add the status field", e);
            return null;
        }
    }

    /** Creates the instance and registers its listeners on NeoForge's game bus. */
    static ServerTools install(String modVersion) {
        ServerTools tools = new ServerTools(new ModPaths(FMLPaths.GAMEDIR.get().toAbsolutePath().normalize()),
                modVersion);
        active = tools;
        // Every listener catches its own failures: a bug in this mod must never stop the server.
        NeoForge.EVENT_BUS.addListener((ServerAboutToStartEvent event) -> safely("start", () ->
                tools.onAboutToStart(event)));
        NeoForge.EVENT_BUS.addListener((ServerStartedEvent event) -> safely("the run start", () ->
                tools.onStarted(event)));
        NeoForge.EVENT_BUS.addListener((ServerStoppingEvent event) -> safely("the stop", () ->
                tools.onStopping(event)));
        NeoForge.EVENT_BUS.addListener((ServerStoppedEvent event) -> safely("the run stop", () ->
                tools.onStopped(event)));
        NeoForge.EVENT_BUS.addListener((ServerStoppedEvent event) -> safely("the last commands", () ->
                runLastCommands(event.getServer())));
        NeoForge.EVENT_BUS.addListener((ServerTickEvent.Pre event) -> safely("the join times", () ->
                tools.onTickStart()));
        NeoForge.EVENT_BUS.addListener((ServerTickEvent.Post event) -> safely("the periodic update", () ->
                tools.onTick(event)));
        NeoForge.EVENT_BUS.addListener((LevelEvent.CreateSpawnPosition event) -> safely("the spawn setting", () ->
                tools.onCreateSpawn(event)));
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedInEvent event) -> safely("a join", () -> {
            if (event.getEntity() instanceof ServerPlayer player) {
                // One time for all: a join's event and its timing name the same moment.
                Instant now = Instant.now();
                tools.joinTimes.joined(player.getUUID(), player.getGameProfile().getName(), now, System.nanoTime());
                tools.milestones.onJoin(player, now);
                tools.week.onJoin(player, now);
            }
        }));
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent event) -> safely("a leave", () -> {
            if (event.getEntity() instanceof ServerPlayer player) {
                tools.milestones.onLeave(player);
            }
        }));
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerChangedDimensionEvent event) -> safely(
                "a dimension change", () -> {
                    if (event.getEntity() instanceof ServerPlayer player) {
                        tools.milestones.onDimension(player, event.getFrom(), event.getTo());
                    }
                }));
        NeoForge.EVENT_BUS.addListener((AdvancementEvent.AdvancementEarnEvent event) -> safely("an advancement",
                () -> {
                    if (event.getEntity() instanceof ServerPlayer player) {
                        tools.milestones.onAdvancement(player, event.getAdvancement());
                    }
                }));
        NeoForge.EVENT_BUS.addListener((RegisterCommandsEvent event) -> safely("the commands", () ->
                ServerToolsCommands.register(event.getDispatcher(), tools)));
        tools.writer.submit(tools.connections::loadHistory);
        tools.writer.every(5, TimeUnit.SECONDS, tools::readControlFiles);
        tools.writer.every(1, TimeUnit.SECONDS, tools.dashboard::poll);
        return tools;
    }

    /** Runs a listener's work, logging instead of throwing when it fails. */
    static void safely(String what, Runnable work) {
        try {
            work.run();
        } catch (RuntimeException | LinkageError e) {
            LOGGER.warn("CosmioCraft server tools: {} failed", what, e);
        }
    }

    // Files

    /** Writes an event to today's event file, on the writer thread. Any thread. */
    public void event(Event event) {
        if (!writer.submit(() -> appendEvent(event))) {
            LOGGER.debug("CosmioCraft server tools: the writer queue is full; dropped a {} event", event.type());
        }
    }

    private void appendEvent(Event event) {
        try {
            eventLog.append(event);
        } catch (IOException e) {
            if (eventFailures.getAndIncrement() % 100 == 0) {
                LOGGER.warn("CosmioCraft server tools: cannot write {}: {}", paths.folder(), e.toString());
            }
        }
    }

    /** Rewrites a file atomically on the writer thread. Any thread. */
    public void writeFile(Path file, JsonObject content) {
        writeFile(file, content, null);
    }

    /**
     * Rewrites a file atomically on the writer thread. Any thread. When the write is dropped (the writer's queue is
     * full) or fails, {@code unwritten} runs on the server thread, so the caller marks its data as not written and
     * its next flush writes it again instead of waiting for the next change.
     */
    public void writeFile(Path file, JsonObject content, Runnable unwritten) {
        String text = Json.PRETTY.toJson(content) + "\n";
        Runnable again = () -> {
            MinecraftServer current = server;
            if (unwritten != null && current != null) {
                current.execute(unwritten);
            }
        };
        boolean queued = writer.submit(() -> {
            try {
                AtomicFiles.write(file, text);
            } catch (IOException e) {
                LOGGER.warn("CosmioCraft server tools: cannot write {}: {}", file, e.toString());
                again.run();
            }
        });
        if (!queued) {
            again.run();
        }
    }

    private void readControlFiles() {
        try {
            control = ControlFile.parse(AtomicFiles.read(paths.control()));
        } catch (IOException e) {
            control = ControlFile.NONE;
        }
        try {
            packVersion = ControlFile.packVersion(AtomicFiles.read(paths.release()));
        } catch (IOException e) {
            packVersion = null;
        }
        dashboard.readRunning();
    }

    public ControlFile control() {
        return control;
    }

    /**
     * The next restart and the next scheduled backup as control.json has them now ({@link ControlFile#schedule()}):
     * what the mod CosmioCraft asks for every few seconds, to tell each player's pause menu.
     */
    public static Map<String, Long> schedule() {
        ServerTools tools = active;
        return tools == null ? Map.of() : tools.control.schedule();
    }

    /** The pack version from release.json, or null when the file is missing. */
    public String packVersion() {
        return packVersion;
    }

    public String modVersion() {
        return modVersion;
    }

    public MinecraftServer server() {
        return server;
    }

    /** Whether the dashboard turned saving off (save-off): then only event appends happen. */
    public boolean savingPaused() {
        return savingPaused;
    }

    public String runId() {
        return runId;
    }

    // Lifecycle

    private void onAboutToStart(ServerAboutToStartEvent event) {
        server = event.getServer();
        runId = UUID.randomUUID().toString();
        runStart = Instant.now();
        stopping = false;
        lastHeartbeat = runStart;
        lastSnapshot = Instant.EPOCH;
        newWorld = false;
        spawnFromConfig = false;
        rules.reset();
        Path world = server.getWorldPath(LevelResource.ROOT).toAbsolutePath().normalize();
        // A startup read, before any player can join: the world's own records.
        milestones.load(ModPaths.worldRecords(world));
        works.load(ModPaths.worldRecords(world));
        week.load(ModPaths.worldRecords(world));
        updateStatusField();
        writer.submit(dashboard::clearOld);
    }

    private void onCreateSpawn(LevelEvent.CreateSpawnPosition event) {
        if (!(event.getLevel() instanceof ServerLevel level) || level.dimension() != net.minecraft.world.level.Level.OVERWORLD) {
            return;
        }
        newWorld = true;
        spawnFromConfig = WorldCertificate.applyConfiguredSpawn(event);
    }

    private void onStarted(ServerStartedEvent event) {
        MinecraftServer started = event.getServer();
        List<String> optional = OptionalMods.present();
        event(Event.of("run-start")
                .put("run", runId)
                .put("pack", packVersion)
                .put("mod", modVersion)
                .put("minecraft", SharedConstants.getCurrentVersion().getName())
                .put("neoforge", NeoForgeVersion.getVersion())
                .put("world", started.getWorldPath(LevelResource.ROOT).toAbsolutePath().normalize().getFileName()
                        .toString())
                .put("pid", ProcessHandle.current().pid())
                .put("optionalMods", optional));
        LOGGER.info("CosmioCraft server tools: run {} started; optional mods present: {}", runId, optional);
        WorldCertificate.onServerStarted(this, started, newWorld, spawnFromConfig);
        works.ensureObjective(started);
        connections.refreshWhitelist(started);
        // Each optional mod's classes are touched only after ModList says the mod is there.
        if (OptionalMods.isLoaded(OptionalMods.FTB_QUESTS)) {
            FtbQuestsHooks.register();
        }
        if (OptionalMods.isLoaded(OptionalMods.CHUNKY)) {
            pregen.attach(ChunkyHooks.register(pregen));
        }
        if (EasyAuthHooks.present()) {
            LOGGER.info("CosmioCraft server tools: with EasyAuth, an address counts as a name's own once the player"
                    + " has signed in");
        }
        updateStatusField();
    }

    private void onStopping(ServerStoppingEvent event) {
        stopping = true;
        // Chunky closes now too, before the players are sent away, and then fails whoever asks it something.
        pregen.detach();
        // The last snapshot is taken while the dimensions still exist; it is written once the server has stopped.
        finalState = snapshot(event.getServer(), Instant.now());
    }

    /**
     * Runs what was handed to the server after its last tick. An RCON command that arrives just then waits for the
     * server thread, and the server thread waits for RCON to end once this event is over: the game never exits
     * (vanilla 1.21.1). The world is saved and closed by now, and no more can arrive: from here on the server runs what
     * it is handed at once, on the thread that hands it over.
     */
    private static void runLastCommands(MinecraftServer server) {
        server.managedBlock(() -> server.getPendingTasksCount() == 0);
    }

    private void onStopped(ServerStoppedEvent event) {
        Instant now = Instant.now();
        joinTimes.clear();
        boolean clean = stopping;
        String run = runId;
        long uptime = runStart == null ? 0 : Duration.between(runStart, now).toSeconds();
        Instant since = runStart;
        Path crashReports = paths.crashReports();
        writer.submit(() -> appendEvent(Event.of("run-stop", now)
                .put("run", run)
                .put("uptimeSeconds", uptime)
                .put("clean", clean)
                .put("crashReport", clean ? null : newestCrashReport(crashReports, since))));
        // The server has saved; write what is pending even if saving was paused.
        milestones.flush(true);
        works.flush(true);
        week.flush();
        connections.flush(true);
        JsonObject state = finalState != null ? finalState : new JsonObject();
        finalState = null;
        if (!state.has("v")) {
            state.addProperty("v", 1);
            state.addProperty("run", run);
        }
        state.addProperty("time", Json.time(now));
        state.addProperty("stopped", Json.time(now));
        writeFile(paths.state(), state);
        writer.submit(() -> {
            try {
                eventLog.close();
            } catch (IOException e) {
                LOGGER.debug("CosmioCraft server tools: closing the event file failed", e);
            }
        });
        if (!writer.awaitIdle(10_000)) {
            LOGGER.warn("CosmioCraft server tools: {} file writes were still waiting at shutdown", writer.pending());
        }
        LOGGER.info("CosmioCraft server tools: run {} stopped ({})", run, clean ? "clean" : "after a crash");
        server = null;
    }

    private static String newestCrashReport(Path folder, Instant since) {
        if (since == null || !Files.isDirectory(folder)) {
            return null;
        }
        String newest = null;
        Instant newestTime = since;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(folder, "crash-*-server.txt")) {
            for (Path file : files) {
                Instant time = Files.getLastModifiedTime(file).toInstant();
                if (time.isAfter(newestTime)) {
                    newestTime = time;
                    newest = file.getFileName().toString();
                }
            }
        } catch (IOException e) {
            return null;
        }
        return newest;
    }

    // Ticks

    /**
     * The game starts to finish this player's login; the join times count from here (see {@link JoinTimes}). The
     * game calls its method on a network thread first, which is not the start.
     */
    public static void loginStarts(UUID id) {
        ServerTools tools = active;
        MinecraftServer current = tools == null ? null : tools.server;
        if (current != null && current.isSameThread()) {
            safely("a login's start", () -> tools.joinTimes.started(id, System.nanoTime()));
        }
    }

    private void onTickStart() {
        for (JoinTimes.Time time : joinTimes.tick(System.nanoTime())) {
            event(Event.of("join-time", time.joined())
                    .put("name", time.name())
                    .put("uuid", time.id().toString())
                    .put("loginMs", time.loginMs() < 0 ? null : Health.round(time.loginMs()))
                    .put("worstTickMs", Health.round(time.worstTickMs())));
        }
    }

    private void onTick(ServerTickEvent.Post event) {
        MinecraftServer current = event.getServer();
        Instant now = Instant.now();
        if (Duration.between(lastSecond, now).toMillis() < 1000 || current.overworld() == null) {
            return;
        }
        lastSecond = now;
        everySecond(current, now);
    }

    private void everySecond(MinecraftServer current, Instant now) {
        savingPaused = current.overworld().noSave;
        updateStatusField();
        connections.refreshWhitelist(current);
        connections.signIns(current, now);
        pregen.poll();
        health.checkLag(current, now);
        works.poll(current, now);
        week.poll(now);
        milestones.tick(current, now);
        countdown(current, now);
        if (!savingPaused) {
            milestones.flush(false);
            works.flush(false);
            week.flush();
            connections.flush(false);
            rules.poll(current, now);
        }
        if (lastHeartbeat != null && Duration.between(lastHeartbeat, now).toSeconds() >= 60) {
            lastHeartbeat = now;
            event(Event.of("heartbeat", now)
                    .put("run", runId)
                    .put("uptimeSeconds", Duration.between(runStart, now).toSeconds())
                    .put("players", current.getPlayerCount())
                    .put("meanMs", Health.round(current.getAverageTickTimeNanos() / 1_000_000.0)));
        }
        if (Duration.between(lastSnapshot, now).toSeconds() >= 10 && !savingPaused) {
            lastSnapshot = now;
            writeFile(paths.state(), snapshot(current, now));
        }
    }

    /** The most firsts of one kind, and the most Common Works goals, in the status answer: it stays a short answer. */
    private static final int SHARED_FIRSTS = 6;
    private static final int SHARED_WORKS = 8;

    private void updateStatusField() {
        MinecraftServer current = server;
        Long day = null;
        if (current != null && current.overworld() != null) {
            day = current.overworld().getDayTime() / 24000L;
        }
        ControlFile now = control;
        JsonObject shared = null;
        if (ServerToolsConfig.SHARE_MILESTONES.get()) {
            shared = milestones.records().shared(SHARED_FIRSTS);
            shared.add("works", works.shared(SHARED_WORKS));
        }
        status.update(StatusField.object(packVersion, now.nextRestart(), now.maintenance(), day, shared));
    }

    /** Warns the players before a stop or restart: a title and a chat line, each in the player's language. */
    private void countdown(MinecraftServer current, Instant now) {
        Countdown.Target target = control.target();
        Countdown.Notice notice = countdown.due(target, now.getEpochSecond());
        if (notice == null) {
            return;
        }
        List<ServerPlayer> players = current.getPlayerList().getPlayers();
        for (ServerPlayer player : players) {
            String text = countdownText(notice, player.clientInformation().language());
            player.connection.send(new ClientboundSetTitlesAnimationPacket(10, 70, 20));
            player.connection.send(new ClientboundSetTitleTextPacket(Component.literal(text)));
            player.sendSystemMessage(Component.literal(text));
        }
        if (notice.minutes()) {
            event(Event.of("countdown", now)
                    .put("kind", notice.kind())
                    .put("restartAt", target == null ? null : target.at())
                    .put("minutes", notice.roundedMinutes())
                    .put("players", players.size()));
        }
    }

    /** "Restart in 5 minutes", "Stop in 30 seconds", "Restart called off". */
    static String countdownText(Countdown.Notice notice, String language) {
        String prefix = notice.kind().equals("stop") ? "countdown.stop_" : "countdown.";
        if (notice.calledOff()) {
            return Translations.text(language, prefix + "called_off");
        }
        if (notice.seconds() < 55) {
            return Translations.text(language, prefix + "seconds", notice.seconds());
        }
        long minutes = notice.roundedMinutes();
        return minutes == 1 ? Translations.text(language, prefix + "minute")
                : Translations.text(language, prefix + "minutes", minutes);
    }

    /** The state snapshot, copied on the server thread; the writer thread only serializes and writes it. */
    private JsonObject snapshot(MinecraftServer current, Instant now) {
        JsonObject state = new JsonObject();
        state.addProperty("v", 1);
        state.addProperty("time", Json.time(now));
        state.addProperty("run", runId);
        state.addProperty("started", Json.time(runStart));
        state.addProperty("heartbeat", Json.time(lastHeartbeat));
        state.addProperty("pack", packVersion);
        state.addProperty("mod", modVersion);
        state.addProperty("minecraft", SharedConstants.getCurrentVersion().getName());
        state.addProperty("neoforge", NeoForgeVersion.getVersion());
        JsonObject world = new JsonObject();
        world.addProperty("name", current.getWorldPath(LevelResource.ROOT).toAbsolutePath().normalize()
                .getFileName().toString());
        ServerLevel overworld = current.overworld();
        world.addProperty("day", overworld == null ? null : overworld.getDayTime() / 24000L);
        world.addProperty("timeOfDay", overworld == null ? null : Math.floorMod(overworld.getDayTime(), 24000L));
        world.addProperty("gameTime", overworld == null ? null : overworld.getGameTime());
        state.add("world", world);
        JsonObject tick = new JsonObject();
        tick.addProperty("meanMs", Health.round(current.getAverageTickTimeNanos() / 1_000_000.0));
        tick.addProperty("worstMs", Health.round(Health.worst(current.getTickTimesNanos()) / 1_000_000.0));
        state.add("tick", tick);
        state.add("dimensions", health.dimensions(current));
        state.add("players", milestones.playersJson(current));
        state.add("works", works.scoresJson());
        JsonObject controlJson = new JsonObject();
        ControlFile now2 = control;
        controlJson.addProperty("restartAt", now2.restartAt());
        controlJson.addProperty("maintenance", now2.maintenance());
        if (now2.warning() != null) {
            JsonObject warning = new JsonObject();
            warning.addProperty("kind", now2.warning().kind());
            warning.addProperty("at", now2.warning().at());
            controlJson.add("warning", warning);
        }
        if (now2.backupAt() != null) {
            controlJson.addProperty("backupAt", now2.backupAt());
        }
        state.add("control", controlJson);
        state.add("pregen", pregen.json());
        state.add("connections", connections.stateJson(now));
        state.addProperty("savingPaused", savingPaused);
        JsonObject writerJson = new JsonObject();
        writerJson.addProperty("pending", writer.pending());
        writerJson.addProperty("dropped", writer.dropped());
        state.add("writer", writerJson);
        return state;
    }

    /** Sends a chat line to each online operator, in the operator's language. Server thread. */
    public void tellOperators(java.util.function.Function<String, Component> line) {
        MinecraftServer current = server;
        if (current == null) {
            return;
        }
        for (ServerPlayer player : new ArrayList<>(current.getPlayerList().getPlayers())) {
            if (current.getPlayerList().isOp(player.getGameProfile())) {
                player.sendSystemMessage(line.apply(player.clientInformation().language()));
            }
        }
    }
}
