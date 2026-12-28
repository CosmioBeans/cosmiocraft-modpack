package io.github.cosmiobeans.cosmiocraft_server.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Server firsts, chapter completions, Common Works thresholds and the "since the last session" list. */
class RecordsTest {
    private static final Instant T0 = Instant.parse("2026-12-01T12:00:00Z");
    private static final List<Integer> THRESHOLDS = List.of(100, 250, 500, 1000, 2500);

    @Test
    void onlyTheFirstArrivalCounts() {
        Records records = new Records();
        assertNotNull(records.firstArrival("minecraft:the_nether", "Steve", "u1", T0));
        assertNull(records.firstArrival("minecraft:the_nether", "Alex", "u2", T0.plusSeconds(5)));
        assertEquals("Steve", records.dimensions().get("minecraft:the_nether").name());
        assertTrue(records.takeRecordsDirty());
        assertFalse(records.takeRecordsDirty());
    }

    @Test
    void onlyTheFirstEarnerCounts() {
        Records records = new Records();
        assertNotNull(records.firstAdvancement("cosmiocraft:liftoff", "Liftoff", "Steve", "u1", T0));
        assertNull(records.firstAdvancement("cosmiocraft:liftoff", "Liftoff", "Alex", "u2", T0));
    }

    @Test
    void whatIsSharedNamesTheNewestFirstsAndNoIds() {
        Records records = new Records();
        records.firstArrival("minecraft:overworld", "Steve", "u1", T0);
        records.firstArrival("minecraft:the_nether", "Steve", "u1", T0.plusSeconds(60));
        records.firstArrival("minecraft:the_end", "Alex", "u2", T0.plusSeconds(120));
        records.firstArrival("aether:the_aether", "Alex", "u2", T0.plusSeconds(180));
        records.firstAdvancement("cosmiocraft:liftoff", "Liftoff", "Steve", "u1", T0.plusSeconds(30));
        records.chapterCompleted("1A2B", "Basics", "p1", "Builders", List.of("Steve"), T0.plusSeconds(90));
        records.chapterCompleted("1A2B", "Basics", "p2", "Miners", List.of("Alex"), T0.plusSeconds(95));

        String shared = Json.COMPACT.toJson(records.shared(2));
        assertEquals("{\"dimensions\":[{\"id\":\"aether:the_aether\",\"name\":\"Alex\",\"time\":"
                + T0.plusSeconds(180).getEpochSecond() + "},{\"id\":\"minecraft:the_end\",\"name\":\"Alex\",\"time\":"
                + T0.plusSeconds(120).getEpochSecond() + "}],\"advancements\":[{\"id\":\"cosmiocraft:liftoff\","
                + "\"title\":\"Liftoff\",\"name\":\"Steve\",\"time\":" + T0.plusSeconds(30).getEpochSecond()
                + "}],\"chapters\":[{\"id\":\"1A2B\",\"title\":\"Basics\",\"party\":\"Builders\",\"time\":"
                + T0.plusSeconds(90).getEpochSecond() + "}]}", shared);
        // No player or party id, no members, and not the first join.
        assertFalse(shared.contains("u1") || shared.contains("p1") || shared.contains("overworld"));
    }

    @Test
    void everyChapterCompletionIsKeptAndTheFirstMarked() {
        Records records = new Records();
        assertTrue(records.chapterCompleted("1A2B", "Basics", "p1", "Builders", List.of("Steve"), T0).first());
        assertFalse(records.chapterCompleted("1A2B", "Basics", "p2", "Miners", List.of("Alex"), T0).first());
        assertEquals(2, records.chapters().size());
    }

    @Test
    void eachThresholdIsReachedOnce() {
        Records records = new Records();
        assertEquals(List.of(), records.reachWorks("bridge", 99, THRESHOLDS, T0));
        assertEquals(List.of(100, 250), records.reachWorks("bridge", 260, THRESHOLDS, T0));
        assertTrue(records.takeWorksDirty());
        assertEquals(List.of(), records.reachWorks("bridge", 260, THRESHOLDS, T0));
        assertEquals(List.of(), records.reachWorks("bridge", 120, THRESHOLDS, T0), "a lower score reaches nothing");
        assertFalse(records.takeWorksDirty());
        assertEquals(List.of(500, 1000), records.reachWorks("bridge", 1000, THRESHOLDS, T0));
        assertEquals(List.of(100), records.reachWorks("tower", 100, THRESHOLDS, T0), "goals are separate");
    }

    @Test
    void goalThresholdsComeFromTheirOwnLine() {
        List<String> perGoal = List.of("titanium=50,100,200", "bad");
        assertEquals(List.of(50, 100, 200), CommonWorks.thresholds("titanium", THRESHOLDS, perGoal));
        assertEquals(THRESHOLDS, CommonWorks.thresholds("bridge", THRESHOLDS, perGoal));
    }

    @Test
    void theFilesReadBackAsWritten() {
        Records records = new Records();
        records.firstArrival("minecraft:the_end", "Steve", "u1", T0);
        records.firstAdvancement("cosmiocraft:liftoff", "Liftoff", "Alex", "u2", T0.plusSeconds(1));
        records.chapterCompleted("1A2B", "Basics", "p1", "Builders", List.of("Alex", "Steve"), T0.plusSeconds(2));
        records.reachWorks("bridge", 300, THRESHOLDS, T0.plusSeconds(3));
        records.left("u1", "Steve", T0.plusSeconds(4));

        Records read = new Records();
        read.readRecords(Json.parseObject(Json.COMPACT.toJson(records.recordsJson())));
        read.readWorks(Json.parseObject(Json.COMPACT.toJson(records.worksJson())));
        read.readPlayers(Json.parseObject(Json.COMPACT.toJson(records.playersJson())));
        assertEquals(records.recordsJson(), read.recordsJson());
        assertEquals(records.worksJson(), read.worksJson());
        assertEquals(records.playersJson(), read.playersJson());
        assertEquals(T0.plusSeconds(4), read.lastLeave("u1"));
        assertEquals(List.of(), read.reachWorks("bridge", 300, THRESHOLDS, T0), "reached thresholds are kept");
    }

    @Test
    void anUnknownFormatIsIgnored() {
        Records records = new Records();
        records.readRecords(Json.parseObject("{\"v\":2,\"dimensions\":{\"minecraft:the_end\":{\"time\":"
                + "\"2026-12-01T12:00:00.000Z\"}}}"));
        assertTrue(records.dimensions().isEmpty());
    }

    @Test
    void sinceListsWhatHappenedAfterALeaveOldestFirst() {
        Records records = new Records();
        Instant left = T0;
        records.firstArrival("minecraft:overworld", "Steve", "u1", T0.minusSeconds(60));
        records.firstArrival("minecraft:the_nether", "Steve", "u1", T0.minusSeconds(30));
        records.chapterCompleted("1A2B", "Basics", "p1", "Builders", List.of("Alex"), T0.plusSeconds(30));
        records.firstAdvancement("cosmiocraft:liftoff", "Liftoff", "Alex", "u2", T0.plusSeconds(20));
        records.firstArrival("minecraft:the_end", "Alex", "u2", T0.plusSeconds(10));
        List<Records.Since> since = records.since(left);
        assertEquals(List.of("dimension", "advancement", "chapter"), since.stream().map(Records.Since::kind).toList());
        assertEquals("minecraft:the_end", since.get(0).key());
        assertEquals("Builders", since.get(2).who());
    }

    @Test
    void theOverworldIsNotASinceItem() {
        Records records = new Records();
        records.firstArrival("minecraft:overworld", "Steve", "u1", T0.plusSeconds(1));
        assertTrue(records.since(T0).isEmpty());
    }
}
