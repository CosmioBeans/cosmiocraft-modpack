package io.github.cosmiobeans.cosmiocraft_server.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft_server.world.WeekPicks.Kind;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** This week's quests: when a week turns, what is picked, who has done it and who has been told. */
class WeekPicksTest {
    private static final LocalDate MONDAY = LocalDate.of(2026, 12, 28);
    private static final List<String> HUNTS = List.of("A", "B", "C", "D");

    @Test
    void aWeekRunsFromMondayToSunday() {
        WeekPicks picks = new WeekPicks();
        assertTrue(picks.turn(MONDAY));
        assertFalse(picks.turn(MONDAY.plusDays(6)));
        assertTrue(picks.turn(MONDAY.plusDays(7)));
        assertEquals("2026-12-28", WeekPicks.week(LocalDate.of(2027, 1, 3)));
    }

    @Test
    void everyWeekHasAnotherQuestAndEachHasItsTurn() {
        WeekPicks picks = new WeekPicks();
        Set<String> seen = new HashSet<>();
        String last = "";
        for (int week = 0; week < 60; week++) {
            picks.turn(MONDAY.plusWeeks(week));
            picks.pick(Kind.HUNT, HUNTS);
            String now = picks.left("party").get(0);
            assertNotEquals(last, now);
            seen.add(now);
            last = now;
        }
        assertEquals(Set.copyOf(HUNTS), seen);
    }

    @Test
    void aKindWithNoOpenQuestWaitsAndTheOnlyOneComesAgain() {
        WeekPicks picks = new WeekPicks();
        picks.turn(MONDAY);
        picks.pick(Kind.REMATCH, List.of());
        assertTrue(picks.missing().contains(Kind.REMATCH));
        for (int week = 1; week < 3; week++) {
            picks.turn(MONDAY.plusWeeks(week));
            picks.pick(Kind.REMATCH, List.of("ONLY"));
            assertEquals(List.of("ONLY"), picks.left("party"));
            assertFalse(picks.missing().contains(Kind.REMATCH));
        }
    }

    @Test
    void aPartyGetsEachQuestOnceAWeek() {
        WeekPicks picks = new WeekPicks();
        picks.turn(MONDAY);
        picks.pick(Kind.HUNT, List.of("A"));
        assertFalse(picks.finish("B", "builders"));
        assertTrue(picks.finish("A", "builders"));
        assertFalse(picks.finish("A", "builders"));
        assertTrue(picks.finish("A", "miners"));
        assertEquals(List.of(), picks.left("builders"));
        assertEquals(List.of("A"), picks.left("farmers"));
        picks.turn(MONDAY.plusWeeks(1));
        picks.pick(Kind.HUNT, List.of("A"));
        assertTrue(picks.finish("A", "builders"));
    }

    @Test
    void aPlayerIsToldOnceADay() {
        WeekPicks picks = new WeekPicks();
        picks.turn(MONDAY);
        assertTrue(picks.tell("player", MONDAY));
        assertFalse(picks.tell("player", MONDAY));
        assertTrue(picks.tell("another", MONDAY));
        assertTrue(picks.tell("player", MONDAY.plusDays(1)));
    }

    @Test
    void theFileKeepsAllOfIt() {
        WeekPicks picks = new WeekPicks();
        picks.turn(MONDAY);
        picks.pick(Kind.HUNT, HUNTS);
        picks.turn(MONDAY.plusWeeks(1));
        picks.pick(Kind.HUNT, HUNTS);
        picks.pick(Kind.DELIVERY, List.of("E"));
        picks.finish("E", "builders");
        picks.tell("player", MONDAY.plusWeeks(1));
        assertTrue(picks.takeDirty());
        assertFalse(picks.takeDirty());

        WeekPicks read = new WeekPicks();
        read.read(picks.json());
        assertEquals(picks.json(), read.json());
        assertFalse(read.turn(MONDAY.plusWeeks(1)));
        assertEquals(picks.left("builders"), read.left("builders"));
    }

    @Test
    void aChapterHasTheQuestBooksId() {
        // tools/build-quests.py: hexid(stable_id("chapter", key)); tools/test-tools.py checks the same four.
        IDS.forEach((key, id) -> assertEquals(id, WeekPicks.chapterId(key)));
        for (Kind kind : Kind.values()) {
            assertTrue(IDS.keySet().containsAll(kind.chapters));
        }
    }

    private static final java.util.Map<String, String> IDS = java.util.Map.of(
            "boss_rematches", "2BC2F0C74BF78F10",
            "bounties", "0262E0F0816C0EF8",
            "common_works", "5C9BEFDED4CE169C",
            "supply_runs", "0773063AA0D049BF");
}
