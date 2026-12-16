package io.github.cosmiobeans.cosmiocraft.client.session;

import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.network.ServerTickPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.session.FrameHistogram;
import io.github.cosmiobeans.cosmiocraft.session.Freeze;
import io.github.cosmiobeans.cosmiocraft.session.SessionData;
import io.github.cosmiobeans.cosmiocraft.session.SessionFiles;
import io.github.cosmiobeans.cosmiocraft.session.SessionReport;
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryUsage;
import java.lang.management.ThreadMXBean;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import io.github.cosmiobeans.cosmiocraft.client.refusal.RefusalScreen;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.DisconnectedScreen;
import net.minecraft.client.gui.screens.GenericMessageScreen;
import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.client.gui.screens.LoadingOverlay;
import net.minecraft.client.gui.screens.ProgressScreen;
import net.minecraft.client.gui.screens.ReceivingLevelScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.Level;
import net.neoforged.fml.ModList;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RenderFrameEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.client.gui.ModMismatchDisconnectedScreen;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.GameShuttingDownEvent;
import org.slf4j.Logger;

/**
 * Measures the session for the CosmioCraft app and keeps the breadcrumb (docs/session-files.md). Frames count only
 * while the window is focused, a world is loaded and no screen is open, because Dynamic FPS lowers the frame rate
 * otherwise. Counting a frame is arithmetic on fixed arrays; files are written on a background thread.
 */
public final class SessionRecorder {
    /** The server entry the CosmioCraft app adds to the game's server list. */
    public static final String APP_SERVER_NAME = "CosmioCraft";
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final long SAMPLE_NANOS = 2_000_000_000L;
    private static final long WRITE_NANOS = 60_000_000_000L;
    private static SessionRecorder instance;

    private final Minecraft minecraft;
    private final SessionFiles files;
    private final SessionData data;
    private final ExecutorService writer = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "CosmioCraft session files");
        thread.setDaemon(true);
        return thread;
    });
    private final FrameHistogram window = new FrameHistogram();
    private final FreezeWatch freezeWatch = new FreezeWatch();
    /** The freezes since the last live line; emptied every 2 s. */
    private final List<Freeze> newFreezes = new ArrayList<>();
    /** Made on the render thread once lines are asked for; null while none are. */
    private GraphicsCard graphicsCard;
    private final ThreadMXBean threads = ManagementFactory.getThreadMXBean();
    private final long pid = ProcessHandle.current().pid();

    private long lastFrameNanos;
    private boolean lastFrameCounted;
    /** The current frame can be a freeze: a world showed and the window had the focus as it started. */
    private boolean lastFrameWatched;
    private String lastFrameScreen;
    private boolean lastFrameReloading;
    private ResourceKey<Level> lastDimension;
    private long dimensionChangedNanos;
    private long joinedNanos;
    private String notCounted = "no world";
    private String phase = "loading";
    private String where;
    private long joinStartNanos;
    private ZonedDateTime joinStartTime;
    private SessionData.WorldVisit visit;
    private long nextSampleNanos;
    private long lastSampleNanos;
    private long nextWriteNanos;
    private long lastGcCount = -1;
    private long lastGcMs;
    private long lastRenderCpuNanos = -1;
    private double lastServerTickMs = -1;
    private Optional<String> pendingServerPack = Optional.empty();
    private int serverVoicePort = -1;
    private String lastServerAddress;
    private String pendingAddress;
    private String dimension;
    private long dimensionSinceNanos;
    private volatile boolean liveActive;
    private volatile boolean testAsked;
    /** The fixed test the app asked for last; null before the first. */
    private FixedTest test;
    private boolean closed;

    private SessionRecorder(Minecraft minecraft, SessionFiles files, SessionData data) {
        this.minecraft = minecraft;
        this.files = files;
        this.data = data;
    }

    /** Starts the session: called once as the client part of the mod loads. */
    public static SessionRecorder start() {
        Minecraft minecraft = Minecraft.getInstance();
        SessionFiles files = new SessionFiles(FMLPaths.GAMEDIR.get().resolve(SessionFiles.FOLDER));
        ZonedDateTime now = ZonedDateTime.now();
        SessionData data = new SessionData(files.newSessionId(now), now);
        PackIdentity identity = CosmioCraft.identity();
        data.modVersion = CosmioCraft.modVersion();
        data.minecraft = CosmioCraft.versionOf("minecraft");
        data.neoForge = CosmioCraft.versionOf("neoforge");
        data.modCount = ModList.get().size();
        data.packVersion = identity.version();
        data.packVersionSource = identity.versionSource();
        data.fingerprint = identity.fingerprint();
        data.packDifferences = identity.differences();
        data.javaVersion = System.getProperty("java.version", "");
        data.processors = Runtime.getRuntime().availableProcessors();
        data.computerMemoryMb = GameResources.totalMemoryMb();
        data.operatingSystem = System.getProperty("os.name", "") + " " + System.getProperty("os.arch", "");
        data.iris = Extras.iris();
        data.distantHorizons = Extras.distantHorizons();
        files.readBreadcrumb()
                .filter(crumb -> !"clean exit".equals(crumb.has("phase") && crumb.get("phase").isJsonPrimitive() ? crumb.get("phase").getAsString() : ""))
                .ifPresent(crumb -> data.previous = crumb);
        SessionRecorder recorder = new SessionRecorder(minecraft, files, data);
        instance = recorder;
        recorder.writer.execute(() -> {
            try {
                files.prune(SessionFiles.KEEP - 1);
            } catch (IOException e) {
                LOGGER.warn("CosmioCraft: can't remove old session files", e);
            }
        });
        recorder.setPhase("loading", null);
        recorder.writeSession();
        NeoForge.EVENT_BUS.addListener(recorder::onFrame);
        NeoForge.EVENT_BUS.addListener(recorder::onFrameDrawn);
        NeoForge.EVENT_BUS.addListener(recorder::onClientTick);
        NeoForge.EVENT_BUS.addListener(recorder::onScreenOpening);
        NeoForge.EVENT_BUS.addListener(recorder::onLoggingIn);
        NeoForge.EVENT_BUS.addListener(recorder::onLoggingOut);
        NeoForge.EVENT_BUS.addListener(recorder::onShutdown);
        return recorder;
    }

    public static SessionRecorder get() {
        return instance;
    }

    /** "in world: CosmioCraft", "joining: singleplayer", "title screen": the breadcrumb as one phrase. */
    public String phaseText() {
        return where == null ? phase : phase + ": " + where;
    }

    public boolean inWorld() {
        return visit != null;
    }

    /** The server's voice chat port its CosmioCraft mod reported at this join, or -1. */
    public int serverVoicePort() {
        return serverVoicePort;
    }

    public SessionData.WorldVisit visit() {
        return visit;
    }

    /** Joining has finished: terrain is loaded and the world shows. */
    public boolean joined() {
        return visit != null && visit.joinMs >= 0;
    }

    /** A join started and the world doesn't show yet. */
    public boolean isJoining() {
        return "joining".equals(phase);
    }

    /**
     * The address of the server the game last joined, or tried to join from the title screen's server line; null when
     * unknown. A join from the server list is known only once it reaches the world.
     */
    public String lastServerAddress() {
        return lastServerAddress;
    }

    /** The title screen's server line starts a join to {@code address}. */
    public void joiningAddress(String address) {
        pendingAddress = address;
    }

    // ---------------------------------------------------------------- frames

    private void onFrame(RenderFrameEvent.Pre event) {
        long now = System.nanoTime();
        boolean counted;
        if (!minecraft.isWindowActive()) {
            counted = false;
            notCounted = "not focused";
        } else if (minecraft.level == null || visit == null) {
            counted = false;
            notCounted = "no world";
        } else if (minecraft.screen != null) {
            counted = false;
            notCounted = "screen open";
        } else {
            counted = true;
            notCounted = null;
        }
        if (counted && lastFrameCounted) {
            long nanos = now - lastFrameNanos;
            // A fixed test runs without the player's frame limit, so its frames don't count for the session.
            if (test == null || test.state() != FixedTest.State.RUNNING) {
                data.frames.record(nanos);
                visit.frames.record(nanos);
            }
            window.record(nanos);
        }
        watchFreeze(now);
        if (test != null && !test.over()) {
            test.frame(now, lastFrameNanos, counted && joined());
        }
        lastFrameNanos = now;
        lastFrameCounted = counted;
    }

    /** Notes the frame that just ended when it was a freeze, then lets the watch follow the one that starts. */
    private void watchFreeze(long now) {
        boolean watched = joined() && minecraft.level != null && minecraft.isWindowActive();
        if (watched && lastFrameWatched) {
            double ms = (now - lastFrameNanos) / 1e6;
            if (ms >= Freeze.THRESHOLD_MS) {
                FreezeWatch.Watched seen = freezeWatch.explain(lastFrameNanos);
                Freeze freeze = new Freeze(ZonedDateTime.now().minusNanos(now - lastFrameNanos), ms, seen.gcMs(),
                        seen.renderCpuMs(), seen.stoppedMs(), seen.memoryFreeMb(), data.computerMemoryMb,
                        lastDimension == null ? null : lastDimension.location().toString(), lastFrameScreen,
                        loading(lastFrameNanos), seen.where());
                data.freezes.add(freeze);
                newFreezes.add(freeze);
                LOGGER.info("CosmioCraft: the game froze for {} ms ({})", Math.round(ms), freeze.cause());
            }
        }
        if (minecraft.level != null && minecraft.level.dimension() != lastDimension) {
            if (lastDimension != null) {
                dimensionChangedNanos = now;
            }
            lastDimension = minecraft.level.dimension();
        } else if (minecraft.level == null) {
            lastDimension = null;
            dimensionChangedNanos = 0;
        }
        lastFrameWatched = watched;
        lastFrameScreen = minecraft.screen == null ? null : minecraft.screen.getClass().getSimpleName();
        lastFrameReloading = minecraft.getOverlay() instanceof LoadingOverlay;
        freezeWatch.frame(watched ? now : 0);
    }

    /** What the game was loading at {@code nanos}, or null. */
    private String loading(long nanos) {
        long recent = TimeUnit.SECONDS.toNanos(Freeze.LOADING_SECONDS);
        if (lastFrameReloading) {
            return Freeze.RESOURCES;
        }
        if (dimensionChangedNanos != 0 && nanos - dimensionChangedNanos < recent) {
            return Freeze.DIMENSION;
        }
        return nanos - joinedNanos < recent ? Freeze.JOIN : null;
    }

    private void onFrameDrawn(RenderFrameEvent.Post event) {
        if (liveActive && lastFrameCounted) {
            if (graphicsCard == null) {
                graphicsCard = new GraphicsCard();
            }
            graphicsCard.frameDrawn();
        }
    }

    // ---------------------------------------------------------------- phases and joins

    private void onScreenOpening(ScreenEvent.Opening event) {
        Screen screen = event.getNewScreen();
        if (screen instanceof TitleScreen) {
            if (data.startupMs < 0) {
                data.startupMs = ManagementFactory.getRuntimeMXBean().getUptime();
                LOGGER.info("CosmioCraft: title screen reached {} ms after the game started", data.startupMs);
                captureSettings();
                writeSession();
            }
            if (visit == null) {
                setPhase("title screen", null);
            }
        } else if (screen instanceof ConnectScreen && visit == null) {
            startJoin(null);
        } else if (screen instanceof LevelLoadingScreen && visit == null) {
            startJoin("singleplayer");
        } else if (visit == null && isJoining() && screen != null && !isJoinScreen(screen)) {
            // A join that ended without a world (refused, or the server didn't answer): back in the menus.
            setPhase("title screen", null);
        }
    }

    /** Screens a join shows, including the ones that say why it failed. */
    private static boolean isJoinScreen(Screen screen) {
        return screen instanceof ReceivingLevelScreen || screen instanceof ProgressScreen || screen instanceof GenericMessageScreen
                || screen instanceof DisconnectedScreen || screen instanceof ModMismatchDisconnectedScreen
                || screen instanceof RefusalScreen;
    }

    private void startJoin(String place) {
        joinStartNanos = System.nanoTime();
        joinStartTime = ZonedDateTime.now();
        lastServerAddress = pendingAddress;
        pendingAddress = null;
        pendingServerPack = Optional.empty();
        serverVoicePort = -1;
        setPhase("joining", place);
    }

    private void onLoggingIn(ClientPlayerNetworkEvent.LoggingIn event) {
        ServerData server = minecraft.getCurrentServer();
        boolean local = minecraft.isLocalServer();
        String name = local ? "singleplayer" : server != null ? server.name : "server";
        if (!local && server != null) {
            lastServerAddress = server.ip;
        }
        if (joinStartTime == null) {
            joinStartNanos = System.nanoTime();
            joinStartTime = ZonedDateTime.now();
        }
        visit = new SessionData.WorldVisit(local ? "singleplayer" : "server", name, !local && server != null
                && APP_SERVER_NAME.equals(server.name), joinStartTime);
        visit.serverPack = pendingServerPack;
        data.worlds.add(visit);
        captureSettings();
        setPhase("joining", name);
    }

    private void onLoggingOut(ClientPlayerNetworkEvent.LoggingOut event) {
        if (closed) {
            // The game disconnects once more as it closes, after GameShuttingDownEvent.
            return;
        }
        if (test != null) {
            test.stop();
        }
        if (visit != null) {
            flushDimension(System.nanoTime());
            visit.left = ZonedDateTime.now();
            visit = null;
            joinStartTime = null;
            lastServerTickMs = -1;
            writeSession();
        }
        setPhase("title screen", null);
    }

    private void finishJoinIfLoaded() {
        if (visit == null || visit.joinMs >= 0 || minecraft.level == null || minecraft.player == null) {
            return;
        }
        Screen screen = minecraft.screen;
        if (screen instanceof ReceivingLevelScreen || screen instanceof LevelLoadingScreen || screen instanceof ConnectScreen
                || screen instanceof ProgressScreen || screen instanceof GenericMessageScreen) {
            return;
        }
        joinedNanos = System.nanoTime();
        visit.joinMs = (joinedNanos - joinStartNanos) / 1_000_000;
        LOGGER.info("CosmioCraft: joined {} in {} ms", visit.name, visit.joinMs);
        data.shaders = Extras.shadersOn();
        setPhase("in world", visit.name);
        writeSession();
    }

    // ---------------------------------------------------------------- server messages

    public void onPack(PackPayload payload) {
        pendingServerPack = payload.pack();
        serverVoicePort = payload.voicePort();
        if (visit != null) {
            visit.serverPack = payload.pack();
        }
    }

    public void onServerTick(ServerTickPayload payload) {
        lastServerTickMs = payload.averageMs();
        if (visit != null) {
            visit.serverTick.add(payload.averageMs(), payload.worstMs());
        }
    }

    // ---------------------------------------------------------------- every tick

    private void onClientTick(ClientTickEvent.Post event) {
        finishJoinIfLoaded();
        long now = System.nanoTime();
        if (nextSampleNanos == 0) {
            nextSampleNanos = now + SAMPLE_NANOS;
            nextWriteNanos = now + WRITE_NANOS;
            lastSampleNanos = now;
            sample(now);
            return;
        }
        if (now - nextSampleNanos >= 0) {
            nextSampleNanos = now + SAMPLE_NANOS;
            SessionData.ResourceSample sample = sample(now);
            data.resources.add(sample);
            data.resources.fullGcCount = GameResources.fullCollections();
            flushDimension(now);
            if (visit != null) {
                data.shaders = Extras.shadersOn();
            }
            writeLiveLine(sample);
        }
        if (now - nextWriteNanos >= 0) {
            nextWriteNanos = now + WRITE_NANOS;
            writeSession();
        }
    }

    /** Writes the last 2 s as a live line when the app asks for them, and starts the next 2 s. */
    private void writeLiveLine(SessionData.ResourceSample sample) {
        if (!writer.isShutdown()) {
            if (liveActive) {
                captureSettings();
                SessionData.LiveSample live = new SessionData.LiveSample(GameResources.freeMemoryMb(), data.computerMemoryMb,
                        GameResources.processMemoryMb(), GameResources.computerCpuPercent(),
                        graphicsCard == null ? -1 : graphicsCard.takeLagMs(),
                        graphicsCard == null ? -1 : graphicsCard.memoryMb(),
                        graphicsCard == null ? -1 : graphicsCard.freeMemoryMb());
                String line = SessionReport.liveLine(ZonedDateTime.now(), phaseText(), notCounted, window, sample, live,
                        lastServerTickMs, minecraft.level == null ? null : minecraft.level.dimension().location().toString(),
                        data.settings, newFreezes, test == null ? null : SessionReport.testState(
                                test.state().name().toLowerCase(Locale.ROOT), test.seconds(), test.result()));
                writer.execute(() -> writeLive(line));
                if (testAsked) {
                    testAsked = false;
                    if (test == null || test.over()) {
                        test = new FixedTest(minecraft, data);
                    }
                }
            } else {
                // The app no longer measures, so nothing waits for a test's result.
                testAsked = false;
                if (test != null) {
                    test.stop();
                }
                writer.execute(this::startLiveIfAsked);
            }
        }
        window.clear();
        newFreezes.clear();
    }

    /** Adds the time since the last call to the dimension the player was in. */
    private void flushDimension(long now) {
        String current = visit != null && minecraft.level != null ? minecraft.level.dimension().location().toString() : null;
        if (visit != null && dimension != null && dimensionSinceNanos != 0) {
            visit.dimensionSeconds.merge(dimension, (now - dimensionSinceNanos) / 1e9, Double::sum);
        }
        dimension = current;
        dimensionSinceNanos = now;
    }

    /** Java memory, garbage collection and processor use since the last sample. */
    private SessionData.ResourceSample sample(long now) {
        MemoryUsage heap = ManagementFactory.getMemoryMXBean().getHeapMemoryUsage();
        long gcCount = GameResources.collections();
        long gcMs = GameResources.collectionMs();
        long gcCountDelta = lastGcCount < 0 ? 0 : gcCount - lastGcCount;
        long gcMsDelta = lastGcCount < 0 ? 0 : gcMs - lastGcMs;
        lastGcCount = gcCount;
        lastGcMs = gcMs;
        double renderCpu = -1;
        if (threads.isCurrentThreadCpuTimeSupported()) {
            long cpu = threads.getCurrentThreadCpuTime();
            long wall = now - lastSampleNanos;
            if (lastRenderCpuNanos >= 0 && cpu >= 0 && wall > 0) {
                renderCpu = Math.min(100, (cpu - lastRenderCpuNanos) * 100.0 / wall);
            }
            lastRenderCpuNanos = cpu;
        }
        lastSampleNanos = now;
        double mb = 1024.0 * 1024.0;
        return new SessionData.ResourceSample(heap.getUsed() / mb, heap.getCommitted() / mb, heap.getMax() / mb,
                gcCountDelta, gcMsDelta, GameResources.processCpuPercent(), renderCpu);
    }

    private void captureSettings() {
        Options options = minecraft.options;
        if (data.graphicsCard == null) {
            data.graphicsCard = GraphicsCard.name();
            data.graphicsDriver = GraphicsCard.driver();
        }
        data.settings.put("render_distance", options.renderDistance().get());
        data.settings.put("simulation_distance", options.simulationDistance().get());
        data.settings.put("graphics", options.graphicsMode().get().toString());
        if (test == null || test.state() != FixedTest.State.RUNNING) {
            // A fixed test lifts both for its minute; the player's own stay on record.
            data.settings.put("max_fps", options.framerateLimit().get());
            data.settings.put("vsync", options.enableVsync().get());
        }
        data.settings.put("refresh_rate", minecraft.getWindow().getRefreshRate());
        data.settings.put("fullscreen", options.fullscreen().get());
        data.settings.put("window_width", minecraft.getWindow().getWidth());
        data.settings.put("window_height", minecraft.getWindow().getHeight());
    }

    // ---------------------------------------------------------------- files

    private void setPhase(String newPhase, String newWhere) {
        if (writer.isShutdown()) {
            return;
        }
        phase = newPhase;
        where = newWhere;
        JsonObject crumb = SessionFiles.breadcrumb(data.id + ".json", newPhase, newWhere, ZonedDateTime.now(), pid);
        writer.execute(() -> {
            try {
                files.writeBreadcrumb(crumb);
            } catch (IOException e) {
                LOGGER.warn("CosmioCraft: can't write the session breadcrumb", e);
            }
        });
    }

    private void writeSession() {
        if (writer.isShutdown()) {
            return;
        }
        String text = SessionReport.text(data, ZonedDateTime.now());
        writer.execute(() -> {
            try {
                files.write(files.sessionFile(data.id), text);
            } catch (IOException e) {
                LOGGER.warn("CosmioCraft: can't write the session file", e);
            }
        });
    }

    /** Looks whether the app asks for live lines; the first one is written 2 s later. */
    private void startLiveIfAsked() {
        try {
            if (files.liveRequested()) {
                files.startLive();
                files.takeTestRequest();
                // The first call loads the library it uses, and starts the 2 s of the first line.
                GameResources.computerCpuPercent();
                liveActive = true;
            }
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft: can't start live.jsonl", e);
        }
    }

    private void writeLive(String line) {
        try {
            if (!files.liveRequested()) {
                liveActive = false;
                return;
            }
            files.appendLive(line);
            if (files.takeTestRequest()) {
                testAsked = true;
            }
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft: can't write live.jsonl", e);
        }
    }

    private void onShutdown(GameShuttingDownEvent event) {
        if (closed) {
            return;
        }
        closed = true;
        if (test != null) {
            test.stop();
        }
        if (visit != null) {
            flushDimension(System.nanoTime());
            visit.left = ZonedDateTime.now();
        }
        data.ended = "clean exit";
        setPhase("clean exit", null);
        writeSession();
        writer.shutdown();
        try {
            if (!writer.awaitTermination(3, TimeUnit.SECONDS)) {
                LOGGER.warn("CosmioCraft: the session files were not all written before the game closed");
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
