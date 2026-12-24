package io.github.cosmiobeans.cosmiocraft.session;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Turns a {@link SessionData} into the session file's JSON (format {@value #FORMAT}), and a live sample into one line
 * of {@code live.jsonl}. docs/session-files.md describes both; change it with them.
 */
public final class SessionReport {
    /** The session file's format. It goes up only when a field changes meaning or goes away; new fields don't raise it. */
    public static final int FORMAT = 1;
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().serializeNulls().create();
    private static final Gson GSON_LINE = new GsonBuilder().disableHtmlEscaping().serializeNulls().create();
    /** At most this many dimensions are listed per world, the longest stays first. */
    private static final int DIMENSIONS_LISTED = 8;
    /** At most this many freezes come with the render thread's stack. */
    private static final int STACKS_LISTED = 5;
    /** A bucket as Gson indents it, over four lines; JSON text never holds a raw line break inside a string. */
    private static final Pattern BUCKET = Pattern.compile("\\[\\n\\s*(null|[0-9.]+),\\n\\s*([0-9]+)\\n\\s*\\]");

    private SessionReport() {
    }

    /** The session file's text: indented JSON, with each frame bucket on one line. */
    public static String text(SessionData data, ZonedDateTime now) {
        return BUCKET.matcher(GSON.toJson(json(data, now))).replaceAll("[$1, $2]") + "\n";
    }

    /** The session as a JSON object with its format's version. What was not measured is null, not zero. */
    public static JsonObject json(SessionData data, ZonedDateTime now) {
        JsonObject root = new JsonObject();
        root.addProperty("format", FORMAT);
        root.addProperty("id", data.id);
        root.addProperty("mod", data.modVersion);
        root.addProperty("started", time(data.started));
        root.addProperty("updated", time(now));
        root.addProperty("ended", data.ended);
        JsonObject pack = new JsonObject();
        pack.addProperty("version", data.packVersion.orElse(null));
        pack.addProperty("version_from", data.packVersionSource);
        pack.addProperty("fingerprint", data.fingerprint);
        JsonArray differences = new JsonArray();
        data.packDifferences.forEach(differences::add);
        pack.add("differences", differences);
        root.add("pack", pack);
        JsonObject game = new JsonObject();
        game.addProperty("minecraft", data.minecraft);
        game.addProperty("neoforge", data.neoForge);
        game.addProperty("mods", data.modCount);
        game.addProperty("java", data.javaVersion);
        game.addProperty("processors", data.processors);
        game.addProperty("os", data.operatingSystem);
        game.addProperty("memory_mb", known(data.computerMemoryMb, 0));
        game.addProperty("graphics_card", data.graphicsCard);
        game.addProperty("graphics_driver", data.graphicsDriver);
        root.add("game", game);
        root.addProperty("startup_ms", data.startupMs < 0 ? null : data.startupMs);
        JsonObject extras = new JsonObject();
        extras.addProperty("iris", data.iris);
        extras.addProperty("shaders", data.shaders);
        extras.addProperty("distant_horizons", data.distantHorizons);
        root.add("extras", extras);
        root.add("settings", settings(data.settings));
        root.add("frames", frames(data.frames, true));
        root.add("freezes", freezes(data.freezes));
        JsonArray tests = new JsonArray();
        data.tests.forEach(test -> tests.add(test(test)));
        root.add("tests", tests);
        root.add("memory", memory(data.resources));
        root.add("cpu", cpu(data.resources));
        JsonArray worlds = new JsonArray();
        for (SessionData.WorldVisit visit : data.worlds) {
            worlds.add(world(visit, now));
        }
        root.add("worlds", worlds);
        root.add("previous", data.previous == null ? JsonNull.INSTANCE : data.previous);
        return root;
    }

    private static JsonObject settings(Map<String, Object> values) {
        JsonObject settings = new JsonObject();
        for (Map.Entry<String, Object> setting : values.entrySet()) {
            Object value = setting.getValue();
            if (value instanceof Number number) {
                settings.addProperty(setting.getKey(), number);
            } else if (value instanceof Boolean flag) {
                settings.addProperty(setting.getKey(), flag);
            } else {
                settings.addProperty(setting.getKey(), value == null ? null : String.valueOf(value));
            }
        }
        return settings;
    }

    private static JsonObject freezes(Freeze.Log log) {
        JsonObject freezes = new JsonObject();
        freezes.addProperty("from_ms", Freeze.THRESHOLD_MS);
        freezes.addProperty("count", log.count());
        freezes.addProperty("seconds", round(log.seconds(), 1));
        JsonObject causes = new JsonObject();
        log.causes().forEach((cause, total) -> {
            JsonObject json = new JsonObject();
            json.addProperty("count", total.count());
            json.addProperty("seconds", round(total.seconds(), 1));
            causes.add(cause, json);
        });
        freezes.add("causes", causes);
        // A stack takes about a KB, so only the longest freezes have theirs.
        List<Freeze> withStack = log.longest().stream()
                .sorted(Comparator.comparingDouble(Freeze::ms).reversed()).limit(STACKS_LISTED).toList();
        JsonArray longest = new JsonArray();
        for (Freeze freeze : log.longest()) {
            longest.add(freeze(freeze, withStack.contains(freeze)));
        }
        freezes.add("longest", longest);
        return freezes;
    }

    private static JsonObject freeze(Freeze freeze, boolean stack) {
        JsonObject json = new JsonObject();
        json.addProperty("time", time(freeze.time()));
        json.addProperty("ms", round(freeze.ms(), 0));
        json.addProperty("cause", freeze.cause());
        json.addProperty("gc_ms", round(freeze.gcMs(), 0));
        json.addProperty("render_cpu_ms", known(freeze.renderCpuMs(), 0));
        json.addProperty("stopped_ms", round(freeze.stoppedMs(), 0));
        json.addProperty("memory_free_mb", known(freeze.memoryFreeMb(), 0));
        json.addProperty("dimension", freeze.dimension());
        json.addProperty("screen", freeze.screen());
        json.addProperty("loading", freeze.loading());
        json.addProperty("mod", freeze.where().mod());
        json.addProperty("at", freeze.where().at());
        if (stack) {
            JsonArray lines = new JsonArray();
            freeze.where().stack().forEach(lines::add);
            json.add("stack", lines);
        }
        return json;
    }

    /** A fixed test's result. */
    public static JsonObject test(SessionData.TestResult result) {
        JsonObject test = new JsonObject();
        test.addProperty("time", time(result.time()));
        test.addProperty("seconds", result.seconds());
        test.addProperty("fps_average", round(result.frames().averageFps(), 1));
        test.addProperty("fps_low_1pct", round(result.frames().lowFps(0.01), 1));
        test.addProperty("fps_low_0_1pct", round(result.frames().lowFps(0.001), 1));
        test.addProperty("ms_longest", round(result.frames().longestMs(), 1));
        test.addProperty("dimension", result.dimension());
        JsonArray place = new JsonArray();
        place.add(result.x());
        place.add(result.y());
        place.add(result.z());
        test.add("place", place);
        test.addProperty("render_distance", result.renderDistance());
        test.addProperty("window_width", result.width());
        test.addProperty("window_height", result.height());
        test.addProperty("shaders", result.shaders());
        return test;
    }

    /** The fixed test's part of a live line: "waiting", "running", "done" or "stopped". */
    public static JsonObject testState(String state, int seconds, SessionData.TestResult result) {
        JsonObject test = new JsonObject();
        test.addProperty("state", state);
        test.addProperty("seconds", seconds);
        test.add("result", result == null ? JsonNull.INSTANCE : test(result));
        return test;
    }

    /** A rounded figure, or null for a negative one: unknown. */
    private static Number known(double value, int decimals) {
        return value < 0 ? null : round(value, decimals);
    }

    /** Frame figures; with {@code buckets}, also every bucket that counted frames, as [upper edge in ms, frames]. */
    static JsonObject frames(FrameHistogram histogram, boolean buckets) {
        JsonObject frames = new JsonObject();
        frames.addProperty("counted", histogram.frames());
        frames.addProperty("seconds", round(histogram.seconds(), 1));
        boolean any = histogram.frames() > 0;
        frames.addProperty("fps_average", any ? round(histogram.averageFps(), 1) : null);
        frames.addProperty("fps_low_1pct", any ? round(histogram.lowFps(0.01), 1) : null);
        frames.addProperty("fps_low_0_1pct", any ? round(histogram.lowFps(0.001), 1) : null);
        frames.addProperty("ms_p50", any ? round(histogram.percentileMs(0.50), 2) : null);
        frames.addProperty("ms_p95", any ? round(histogram.percentileMs(0.95), 2) : null);
        frames.addProperty("ms_p99", any ? round(histogram.percentileMs(0.99), 2) : null);
        frames.addProperty("ms_p99_9", any ? round(histogram.percentileMs(0.999), 2) : null);
        frames.addProperty("ms_longest", any ? round(histogram.longestMs(), 2) : null);
        if (buckets) {
            frames.add("buckets", buckets(histogram));
        }
        return frames;
    }

    /** Every bucket that counted frames, as [upper edge in ms, frames]. */
    private static JsonArray buckets(FrameHistogram histogram) {
        JsonArray list = new JsonArray();
        for (int i = 0; i < FrameHistogram.BUCKETS; i++) {
            long count = histogram.count(i);
            if (count > 0) {
                JsonArray bucket = new JsonArray();
                double edge = FrameHistogram.upperEdgeMs(i);
                if (Double.isInfinite(edge)) {
                    bucket.add(JsonNull.INSTANCE);
                } else {
                    bucket.add(edge);
                }
                bucket.add(count);
                list.add(bucket);
            }
        }
        return list;
    }

    private static JsonObject memory(SessionData.ResourceStats stats) {
        JsonObject memory = new JsonObject();
        boolean any = stats.samples > 0;
        memory.addProperty("samples", stats.samples);
        memory.addProperty("heap_used_mb_average", any ? round(stats.heapUsedMbSum / stats.samples, 0) : null);
        memory.addProperty("heap_used_mb_max", any ? round(stats.heapUsedMbMax, 0) : null);
        memory.addProperty("heap_committed_mb_max", any ? round(stats.heapCommittedMbMax, 0) : null);
        memory.addProperty("heap_max_mb", any ? round(stats.heapMaxMb, 0) : null);
        memory.addProperty("gc_count", stats.gcCount);
        memory.addProperty("gc_ms", stats.gcMs);
        memory.addProperty("gc_ms_worst_2s", stats.gcMsWorstInterval);
        memory.addProperty("gc_full_count", stats.fullGcCount);
        return memory;
    }

    private static JsonObject cpu(SessionData.ResourceStats stats) {
        JsonObject cpu = new JsonObject();
        cpu.addProperty("process_percent_average",
                stats.processCpuSamples > 0 ? round(stats.processCpuSum / stats.processCpuSamples, 1) : null);
        cpu.addProperty("render_thread_percent_average",
                stats.renderThreadCpuSamples > 0 ? round(stats.renderThreadCpuSum / stats.renderThreadCpuSamples, 1) : null);
        return cpu;
    }

    private static JsonObject world(SessionData.WorldVisit visit, ZonedDateTime now) {
        JsonObject world = new JsonObject();
        world.addProperty("kind", visit.kind);
        world.addProperty("name", visit.name);
        world.addProperty("app_server", visit.appServer);
        world.addProperty("server_pack", visit.serverPack.orElse(null));
        world.addProperty("joined", time(visit.joinStarted));
        world.addProperty("join_ms", visit.joinMs < 0 ? null : visit.joinMs);
        world.addProperty("left", visit.left == null ? null : time(visit.left));
        ZonedDateTime end = visit.left == null ? now : visit.left;
        world.addProperty("seconds", Math.max(0, ChronoUnit.SECONDS.between(visit.joinStarted, end)));
        world.add("frames", frames(visit.frames, false));
        JsonArray dimensions = new JsonArray();
        visit.dimensionSeconds.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder()))
                .limit(DIMENSIONS_LISTED)
                .forEach(entry -> {
                    JsonObject dimension = new JsonObject();
                    dimension.addProperty("id", entry.getKey());
                    dimension.addProperty("seconds", round(entry.getValue(), 0));
                    dimensions.add(dimension);
                });
        world.add("dimensions", dimensions);
        JsonObject tick = new JsonObject();
        SessionData.TickStats stats = visit.serverTick;
        tick.addProperty("reports", stats.samples);
        tick.addProperty("ms_average", stats.samples > 0 ? round(stats.averageSum / stats.samples, 1) : null);
        tick.addProperty("ms_average_worst", stats.samples > 0 ? round(stats.averageWorst, 1) : null);
        tick.addProperty("ms_tick_worst", stats.samples > 0 ? round(stats.tickWorst, 1) : null);
        tick.addProperty("reports_over_50ms", stats.over50);
        world.add("server_tick", tick);
        world.addProperty("voice_chat", visit.voiceChat);
        return world;
    }

    /**
     * One line of live.jsonl.
     *
     * @param phase     the breadcrumb's phase
     * @param notCounted why frames aren't counted now ("not focused", "screen open", "no world"), or null when they are
     * @param window    the frames counted in the last 2 s
     * @param serverTickMs the server's last reported average tick time, or a negative number when there is none
     * @param settings  the game's settings that change frame rates, as they are now
     * @param freezes   the freezes since the last line
     * @param test      the fixed test's state ({@link #testState}), or null without one
     */
    public static String liveLine(ZonedDateTime now, String phase, String notCounted, FrameHistogram window,
            SessionData.ResourceSample sample, SessionData.LiveSample live, double serverTickMs, String dimension,
            Map<String, Object> settings, List<Freeze> freezes, JsonObject test) {
        JsonObject line = new JsonObject();
        line.addProperty("format", FORMAT);
        line.addProperty("time", time(now));
        line.addProperty("phase", phase);
        line.addProperty("not_counted", notCounted);
        boolean any = window.frames() > 0;
        line.addProperty("frames", window.frames());
        line.addProperty("fps", any ? round(window.averageFps(), 1) : null);
        line.addProperty("ms_p99", any ? round(window.percentileMs(0.99), 2) : null);
        line.addProperty("ms_longest", any ? round(window.longestMs(), 2) : null);
        line.addProperty("heap_used_mb", round(sample.heapUsedMb(), 0));
        line.addProperty("heap_max_mb", round(sample.heapMaxMb(), 0));
        line.addProperty("gc_count", sample.gcCount());
        line.addProperty("gc_ms", sample.gcMs());
        line.addProperty("cpu_process_percent", sample.processCpuPercent() < 0 ? null : round(sample.processCpuPercent(), 1));
        line.addProperty("cpu_render_thread_percent",
                sample.renderThreadCpuPercent() < 0 ? null : round(sample.renderThreadCpuPercent(), 1));
        line.addProperty("server_tick_ms", serverTickMs < 0 ? null : round(serverTickMs, 1));
        line.addProperty("dimension", dimension);
        line.addProperty("memory_free_mb", known(live.memoryFreeMb(), 0));
        line.addProperty("memory_total_mb", known(live.memoryTotalMb(), 0));
        line.addProperty("process_memory_mb", known(live.processMemoryMb(), 0));
        line.addProperty("cpu_computer_percent", known(live.computerCpuPercent(), 1));
        line.addProperty("graphics_lag_ms", known(live.graphicsLagMs(), 2));
        line.addProperty("video_memory_mb", known(live.videoMemoryMb(), 0));
        line.addProperty("video_memory_free_mb", known(live.videoMemoryFreeMb(), 0));
        line.add("buckets", buckets(window));
        line.add("settings", settings(settings));
        JsonArray list = new JsonArray();
        for (Freeze freeze : freezes) {
            list.add(freeze(freeze, false));
        }
        line.add("freezes", list);
        line.add("test", test == null ? JsonNull.INSTANCE : test);
        return GSON_LINE.toJson(line) + "\n";
    }

    /** "2026-12-10T14:03:05+01:00": local time with its offset, to the second. */
    public static String time(ZonedDateTime time) {
        return time.truncatedTo(ChronoUnit.SECONDS).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
    }

    /** A whole number for 0 decimals, otherwise the value rounded to {@code decimals}. */
    static Number round(double value, int decimals) {
        if (decimals == 0) {
            return Math.round(value);
        }
        double scale = Math.pow(10, decimals);
        return Math.round(value * scale) / scale;
    }
}
