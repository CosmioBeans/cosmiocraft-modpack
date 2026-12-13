package io.github.cosmiobeans.cosmiocraft_server.control;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.health.LagWatch;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

/** control.json, release.json, the countdown, lag detection and the spawn setting. */
class ControlTest {
    private static final long RESTART = 1_765_400_000L;

    @Test
    void controlFileValues() {
        ControlFile control = ControlFile.parse("{\"v\":1,\"restartAt\":1765400000,\"maintenance\":true}");
        assertEquals(RESTART, control.restartAt());
        assertTrue(control.maintenance());
        assertEquals(ControlFile.NONE, ControlFile.parse("{\"v\":1}"));
        assertNull(ControlFile.parse("{\"v\":1,\"restartAt\":null}").restartAt());
        assertNull(ControlFile.parse("{\"v\":1,\"restartAt\":-5}").restartAt());
        assertNull(ControlFile.parse("{\"v\":1,\"restartAt\":\"soon\"}").restartAt());
        assertFalse(ControlFile.parse("{\"v\":1,\"maintenance\":\"yes\"}").maintenance());
    }

    @Test
    void aMissingOrForeignControlFileMeansNothingPlanned() {
        assertEquals(ControlFile.NONE, ControlFile.parse(null));
        assertEquals(ControlFile.NONE, ControlFile.parse("not json"));
        assertEquals(ControlFile.NONE, ControlFile.parse("{\"v\":2,\"restartAt\":1765400000}"));
    }

    @Test
    void thePackVersionComesFromReleaseJson() {
        assertEquals("1.4.0", ControlFile.packVersion("{\"version\":\" 1.4.0 \",\"other\":1}"));
        assertNull(ControlFile.packVersion("{\"name\":\"x\"}"));
        assertNull(ControlFile.packVersion("broken"));
        assertNull(ControlFile.packVersion(null));
    }

    @Test
    void theCountdownShowsEachMarkOnce() {
        Countdown countdown = new Countdown();
        assertNull(countdown.due(RESTART, RESTART - 700));
        assertEquals(10, countdown.due(RESTART, RESTART - 600));
        assertNull(countdown.due(RESTART, RESTART - 590));
        assertNull(countdown.due(RESTART, RESTART - 400));
        assertEquals(5, countdown.due(RESTART, RESTART - 299));
        assertEquals(1, countdown.due(RESTART, RESTART - 60));
        assertNull(countdown.due(RESTART, RESTART - 30));
        assertNull(countdown.due(RESTART, RESTART + 30));
    }

    @Test
    void aLatePlanSkipsMarksAlreadyPastAndANewPlanStartsOver() {
        Countdown countdown = new Countdown();
        assertNull(countdown.due(RESTART, RESTART - 200), "planned 200 s ahead: 10 and 5 are past");
        assertEquals(1, countdown.due(RESTART, RESTART - 45));
        long later = RESTART + 3600;
        assertEquals(10, countdown.due(later, later - 600));
        assertNull(countdown.due(null, later - 300));
        assertEquals(5, countdown.due(later, later - 300), "removing the plan forgets the marks shown");
    }

    @Test
    void aLagStartsAfterTheHoldTimeAndEndsOnce() {
        LagWatch watch = new LagWatch();
        Instant t0 = Instant.parse("2026-12-01T12:00:00Z");
        Duration hold = Duration.ofSeconds(10);
        assertNull(watch.update("minecraft:overworld", 20, 30, t0, 50, hold));
        assertNull(watch.update("minecraft:overworld", 60, 90, t0.plusSeconds(1), 50, hold));
        assertNull(watch.update("minecraft:overworld", 70, 120, t0.plusSeconds(6), 50, hold));
        LagWatch.Change start = watch.update("minecraft:overworld", 65, 80, t0.plusSeconds(11), 50, hold);
        assertTrue(start.lagging());
        assertEquals(10, start.seconds());
        assertEquals(120, start.worstMs());
        assertTrue(watch.lagging("minecraft:overworld"));
        assertNull(watch.update("minecraft:overworld", 65, 80, t0.plusSeconds(12), 50, hold));
        assertFalse(watch.lagging("minecraft:the_nether"));
        LagWatch.Change end = watch.update("minecraft:overworld", 30, 40, t0.plusSeconds(20), 50, hold);
        assertFalse(end.lagging());
        assertFalse(watch.lagging("minecraft:overworld"));
        assertNull(watch.update("minecraft:overworld", 30, 40, t0.plusSeconds(21), 50, hold));
    }

    @Test
    void aShortSpikeIsNoLag() {
        LagWatch watch = new LagWatch();
        Instant t0 = Instant.parse("2026-12-01T12:00:00Z");
        Duration hold = Duration.ofSeconds(10);
        assertNull(watch.update("d", 80, 90, t0, 50, hold));
        assertNull(watch.update("d", 80, 90, t0.plusSeconds(9), 50, hold));
        assertNull(watch.update("d", 10, 20, t0.plusSeconds(10), 50, hold));
        assertNull(watch.update("d", 80, 90, t0.plusSeconds(11), 50, hold), "the hold time starts again");
    }

    @Test
    void theSpawnSettingIsThreeWholeNumbers() {
        assertEquals(new ServerToolsConfig.Spawn(120, 72, -48), ServerToolsConfig.Spawn.parse(" 120, 72,-48 "));
        assertNull(ServerToolsConfig.Spawn.parse(""));
        assertNull(ServerToolsConfig.Spawn.parse("1,2"));
        assertNull(ServerToolsConfig.Spawn.parse("1,2,x"));
    }
}
