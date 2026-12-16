package io.github.cosmiobeans.cosmiocraft.session;

import com.google.gson.JsonObject;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Everything one game session measured, from start to exit. Only the game's render thread changes it; the session file
 * is a snapshot of it ({@link SessionReport}). Nothing here allocates per frame.
 */
public final class SessionData {
    public final String id;
    public final ZonedDateTime started;
    public String modVersion = "";
    public String minecraft = "";
    public String neoForge = "";
    public int modCount;
    public Optional<String> packVersion = Optional.empty();
    public String packVersionSource = "none";
    public String fingerprint = "";
    public List<String> packDifferences = List.of();
    public String javaVersion = "";
    public int processors;
    public String operatingSystem = "";
    /** The computer's memory in MB; -1 when Java can't say. */
    public double computerMemoryMb = -1;
    /** The graphics card and driver as OpenGL names them; null until the title screen. */
    public String graphicsCard;
    public String graphicsDriver;
    /** JVM start to the first title screen, in milliseconds; -1 until then. */
    public long startupMs = -1;
    public boolean iris;
    /** Whether a shader pack was on when last checked; null when Iris isn't loaded or can't say. */
    public Boolean shaders;
    public boolean distantHorizons;
    /** A few of the game's settings that change frame rates, as option name to value. */
    public final Map<String, Object> settings = new LinkedHashMap<>();
    public final FrameHistogram frames = new FrameHistogram();
    public final Freeze.Log freezes = new Freeze.Log();
    public final ResourceStats resources = new ResourceStats();
    public final List<WorldVisit> worlds = new ArrayList<>();
    /** The fixed tests run to their end. */
    public final List<TestResult> tests = new ArrayList<>();
    /** "clean exit" once the game closed normally; null while it runs. */
    public String ended;
    /** The breadcrumb the session before this one left, when that session did not end with a clean exit. */
    public JsonObject previous;

    public SessionData(String id, ZonedDateTime started) {
        this.id = id;
        this.started = started;
    }

    /** One stay in a world: a server, or a world played alone. */
    public static final class WorldVisit {
        /** "server" or "singleplayer". */
        public final String kind;
        /** The server's name in the game's server list, or "singleplayer". */
        public final String name;
        /** The server entry the CosmioCraft app put in the list (named "CosmioCraft"). */
        public final boolean appServer;
        public final ZonedDateTime joinStarted;
        /** The join's start to the end of terrain loading, in milliseconds; -1 until then. */
        public long joinMs = -1;
        public ZonedDateTime left;
        public Optional<String> serverPack = Optional.empty();
        public final FrameHistogram frames = new FrameHistogram();
        /** Seconds counted per dimension, by dimension id. */
        public final Map<String, Double> dimensionSeconds = new LinkedHashMap<>();
        public final TickStats serverTick = new TickStats();
        /** "connected", "not connected", or null when the server has no voice chat or the game can't tell. */
        public String voiceChat;

        public WorldVisit(String kind, String name, boolean appServer, ZonedDateTime joinStarted) {
            this.kind = kind;
            this.name = name;
            this.appServer = appServer;
            this.joinStarted = joinStarted;
        }
    }

    /** The server's tick times as it reported them every 5 s. */
    public static final class TickStats {
        public int samples;
        public double averageSum;
        public double averageWorst;
        public double tickWorst;
        /** Reports whose average was over 50 ms, the length of a tick at 20 ticks per second. */
        public int over50;

        public void add(double averageMs, double worstMs) {
            samples++;
            averageSum += averageMs;
            averageWorst = Math.max(averageWorst, averageMs);
            tickWorst = Math.max(tickWorst, worstMs);
            if (averageMs > 50) {
                over50++;
            }
        }
    }

    /** Java memory, garbage collection and processor use, sampled every 2 s. */
    public static final class ResourceStats {
        public int samples;
        public double heapUsedMbSum;
        public double heapUsedMbMax;
        public double heapCommittedMbMax;
        public double heapMaxMb;
        public long gcCount;
        public long gcMs;
        public long gcMsWorstInterval;
        /** Collections of the whole heap since the game started. */
        public long fullGcCount;
        public double processCpuSum;
        public int processCpuSamples;
        public double renderThreadCpuSum;
        public int renderThreadCpuSamples;

        public void add(ResourceSample sample) {
            samples++;
            heapUsedMbSum += sample.heapUsedMb();
            heapUsedMbMax = Math.max(heapUsedMbMax, sample.heapUsedMb());
            heapCommittedMbMax = Math.max(heapCommittedMbMax, sample.heapCommittedMb());
            heapMaxMb = sample.heapMaxMb();
            gcCount += sample.gcCount();
            gcMs += sample.gcMs();
            gcMsWorstInterval = Math.max(gcMsWorstInterval, sample.gcMs());
            if (sample.processCpuPercent() >= 0) {
                processCpuSum += sample.processCpuPercent();
                processCpuSamples++;
            }
            if (sample.renderThreadCpuPercent() >= 0) {
                renderThreadCpuSum += sample.renderThreadCpuPercent();
                renderThreadCpuSamples++;
            }
        }
    }

    /**
     * One 2-second sample.
     *
     * @param gcCount                garbage collections in the interval
     * @param gcMs                   milliseconds the collections took in the interval
     * @param processCpuPercent      the game's share of all processors, 0 to 100; -1 when Java can't say
     * @param renderThreadCpuPercent the render thread's use of one processor, 0 to 100; -1 when Java can't say
     */
    public record ResourceSample(double heapUsedMb, double heapCommittedMb, double heapMaxMb, long gcCount, long gcMs,
            double processCpuPercent, double renderThreadCpuPercent) {
    }

    /** What one fixed test measured, and where: results compare only from the same place with the same view. */
    public record TestResult(ZonedDateTime time, int seconds, FrameHistogram frames, String dimension, int x, int y, int z,
            int renderDistance, int width, int height, Boolean shaders) {
    }

    /**
     * What only a live line has: the computer and the graphics card now. Every figure is -1 when unknown.
     *
     * @param memoryFreeMb       the computer's memory that programs can still get
     * @param processMemoryMb    the memory the whole game has asked the system for
     * @param computerCpuPercent all programs' share of all processors
     * @param graphicsLagMs      how far the graphics card trailed the game
     * @param videoMemoryMb      the graphics card's own memory
     * @param videoMemoryFreeMb  what is free of it
     */
    public record LiveSample(double memoryFreeMb, double memoryTotalMb, double processMemoryMb, double computerCpuPercent,
            double graphicsLagMs, double videoMemoryMb, double videoMemoryFreeMb) {
    }
}
