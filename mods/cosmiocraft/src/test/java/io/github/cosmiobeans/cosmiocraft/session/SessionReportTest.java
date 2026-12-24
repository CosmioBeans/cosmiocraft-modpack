package io.github.cosmiobeans.cosmiocraft.session;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/**
 * The report of a play session as JSON: small and versioned, nulls and not zeros for an empty session, the live line
 * as one line, the longest freezes with a few stacks, and the result of the fixed test.
 */
class SessionReportTest {
    private static final ZonedDateTime START = ZonedDateTime.of(2026, 12, 10, 14, 3, 5, 0, ZoneOffset.ofHours(1));

    /** A session of an hour in one world, with frame times spread as a real game spreads them. */
    private static SessionData session() {
        SessionData data = new SessionData("session-20261210-140305", START);
        data.modVersion = "0.1.0";
        data.packVersion = Optional.of("1.2.1");
        data.packVersionSource = "release";
        data.fingerprint = "r1-0123456789abcdef";
        data.startupMs = 41234;
        data.settings.put("render_distance", 12);
        data.settings.put("graphics", "fancy");
        data.settings.put("vsync", false);
        SessionData.WorldVisit visit = new SessionData.WorldVisit("server", "CosmioCraft", true, START.plusMinutes(1));
        visit.joinMs = 18_500;
        visit.left = START.plusMinutes(61);
        visit.serverPack = Optional.of("1.2.1");
        visit.dimensionSeconds.put("minecraft:overworld", 3000.4);
        visit.dimensionSeconds.put("minecraft:the_nether", 599.6);
        visit.serverTick.add(12.5, 31);
        visit.serverTick.add(55, 140);
        visit.voiceChat = "connected";
        data.worlds.add(visit);
        for (int i = 0; i < 200_000; i++) {
            long nanos = 6_000_000L + (i * 7919L % 40) * 500_000L + (i % 1000 == 0 ? 300_000_000L : 0);
            data.frames.record(nanos);
            visit.frames.record(nanos);
        }
        for (int i = 0; i < 1800; i++) {
            data.resources.add(new SessionData.ResourceSample(3000 + i % 500, 5000, 8192, i % 3, i % 3 * 4, 35, 60));
        }
        data.ended = "clean exit";
        return data;
    }

    @Test
    void sessionFileIsSmallVersionedJson() {
        String text = SessionReport.text(session(), START.plusMinutes(62));
        assertTrue(text.length() < 8 * 1024, "session file has " + text.length() + " characters");
        JsonObject root = JsonParser.parseString(text).getAsJsonObject();
        assertEquals(SessionReport.FORMAT, root.get("format").getAsInt());
        assertEquals("2026-12-10T14:03:05+01:00", root.get("started").getAsString());
        assertEquals("clean exit", root.get("ended").getAsString());
        assertEquals("1.2.1", root.getAsJsonObject("pack").get("version").getAsString());
        assertEquals(41234, root.get("startup_ms").getAsLong());
        assertEquals(12, root.getAsJsonObject("settings").get("render_distance").getAsInt());

        JsonObject frames = root.getAsJsonObject("frames");
        assertEquals(200_000, frames.get("counted").getAsLong());
        long inBuckets = 0;
        for (var bucket : frames.getAsJsonArray("buckets")) {
            JsonArray pair = bucket.getAsJsonArray();
            assertEquals(2, pair.size());
            inBuckets += pair.get(1).getAsLong();
        }
        assertEquals(200_000, inBuckets);
        assertTrue(text.contains("[6.5, "), "a bucket written on one line");

        JsonObject world = root.getAsJsonArray("worlds").get(0).getAsJsonObject();
        assertEquals(3600, world.get("seconds").getAsLong());
        assertEquals(18_500, world.get("join_ms").getAsLong());
        assertFalse(world.getAsJsonObject("frames").has("buckets"));
        assertEquals("minecraft:overworld", world.getAsJsonArray("dimensions").get(0).getAsJsonObject().get("id").getAsString());
        JsonObject tick = world.getAsJsonObject("server_tick");
        assertEquals(2, tick.get("reports").getAsInt());
        assertEquals(33.8, tick.get("ms_average").getAsDouble(), 1e-9);
        assertEquals(1, tick.get("reports_over_50ms").getAsInt());

        JsonObject memory = root.getAsJsonObject("memory");
        assertEquals(1800, memory.get("samples").getAsInt());
        assertEquals(8192, memory.get("heap_max_mb").getAsLong());
        assertTrue(root.get("previous").isJsonNull());
    }

    @Test
    void emptySessionHasNullsNotZeros() {
        JsonObject root = JsonParser.parseString(SessionReport.text(new SessionData("s", START), START)).getAsJsonObject();
        assertTrue(root.get("startup_ms").isJsonNull());
        assertTrue(root.getAsJsonObject("frames").get("fps_average").isJsonNull());
        assertTrue(root.getAsJsonObject("memory").get("heap_used_mb_average").isJsonNull());
        assertTrue(root.get("ended").isJsonNull());
        assertEquals(0, root.getAsJsonArray("worlds").size());
    }

    @Test
    void liveLineIsOneLineOfJson() {
        FrameHistogram window = new FrameHistogram();
        for (int i = 0; i < 120; i++) {
            window.record(16_666_667L);
        }
        String line = SessionReport.liveLine(START, "in world: CosmioCraft", null, window,
                new SessionData.ResourceSample(3100.4, 5000, 8192, 1, 7, 33.33, -1),
                new SessionData.LiveSample(812.4, 8064, 5120, 71.26, 3.456, -1, -1), 18.25, "minecraft:overworld",
                Map.of("max_fps", 60), List.of(freeze(START, 612.4)), null);
        assertTrue(line.endsWith("\n"));
        assertEquals(1, line.split("\n", -1).length - 1);
        JsonObject json = JsonParser.parseString(line).getAsJsonObject();
        assertEquals(120, json.get("frames").getAsInt());
        assertEquals(60.0, json.get("fps").getAsDouble(), 0.05);
        assertEquals(3100, json.get("heap_used_mb").getAsLong());
        assertEquals(33.3, json.get("cpu_process_percent").getAsDouble(), 1e-9);
        assertTrue(json.get("cpu_render_thread_percent").isJsonNull());
        assertTrue(json.get("not_counted").isJsonNull());
        assertEquals(18.3, json.get("server_tick_ms").getAsDouble(), 1e-9);
        assertEquals(812, json.get("memory_free_mb").getAsInt());
        assertEquals(71.3, json.get("cpu_computer_percent").getAsDouble(), 1e-9);
        assertEquals(3.46, json.get("graphics_lag_ms").getAsDouble(), 1e-9);
        assertTrue(json.get("video_memory_mb").isJsonNull());
        assertEquals(60, json.getAsJsonObject("settings").get("max_fps").getAsInt());
        assertTrue(json.get("test").isJsonNull());
        JsonObject freeze = json.getAsJsonArray("freezes").get(0).getAsJsonObject();
        assertEquals(612, freeze.get("ms").getAsInt());
        assertEquals("garbage collection", freeze.get("cause").getAsString());
        assertFalse(freeze.has("stack"), "a live line stays short");
    }

    private static Freeze freeze(ZonedDateTime time, double ms) {
        return new Freeze(time, ms, ms * 0.9, 20, ms * 0.9, 3000, 8064, "minecraft:overworld", null, null,
                new StackSamples.Result("net.minecraft.client.Minecraft.tick", null, List.of("net.minecraft.client.Minecraft.tick:1"),
                        false, false, 3));
    }

    @Test
    void sessionKeepsTheLongestFreezesAndAFewStacks() {
        SessionData data = session();
        for (int i = 0; i < 50; i++) {
            data.freezes.add(freeze(START.plusSeconds(i), 300 + i * 10));
        }
        JsonObject freezes = JsonParser.parseString(SessionReport.text(data, START.plusMinutes(62))).getAsJsonObject()
                .getAsJsonObject("freezes");
        assertEquals(50, freezes.get("count").getAsInt());
        JsonObject causes = freezes.getAsJsonObject("causes");
        int counted = 0;
        double seconds = 0;
        for (String cause : causes.keySet()) {
            counted += causes.getAsJsonObject(cause).get("count").getAsInt();
            seconds += causes.getAsJsonObject(cause).get("seconds").getAsDouble();
        }
        assertEquals(50, counted, "the causes cover the freezes that aren't listed too");
        assertEquals(freezes.get("seconds").getAsDouble(), seconds, 0.2);
        JsonArray longest = freezes.getAsJsonArray("longest");
        assertEquals(Freeze.Log.LISTED, longest.size());
        assertEquals(600, longest.get(0).getAsJsonObject().get("ms").getAsInt(), "the shorter ones are gone, the order stays");
        int stacks = 0;
        for (var entry : longest) {
            stacks += entry.getAsJsonObject().has("stack") ? 1 : 0;
        }
        assertEquals(5, stacks);
        assertTrue(longest.get(19).getAsJsonObject().has("stack"));
    }

    @Test
    void fixedTestResultIsInTheSessionAndTheLine() {
        FrameHistogram frames = new FrameHistogram();
        for (int i = 0; i < 5500; i++) {
            frames.record(10_000_000L);
        }
        SessionData.TestResult result = new SessionData.TestResult(START, 55, frames, "minecraft:overworld", 0, 84, -3, 12,
                1920, 1017, false);
        SessionData data = session();
        data.tests.add(result);
        JsonObject inFile = JsonParser.parseString(SessionReport.text(data, START)).getAsJsonObject()
                .getAsJsonArray("tests").get(0).getAsJsonObject();
        assertEquals(100, inFile.get("fps_average").getAsDouble(), 0.1);
        assertEquals(-3, inFile.getAsJsonArray("place").get(2).getAsInt());
        JsonObject state = SessionReport.testState("done", 0, result);
        assertEquals("done", state.get("state").getAsString());
        assertEquals(inFile, state.getAsJsonObject("result"));
        assertTrue(SessionReport.testState("running", 12, null).get("result").isJsonNull());
    }
}
