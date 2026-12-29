package io.github.cosmiobeans.cosmiocraft_server.control;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.health.LagWatch;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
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
    void theWarningAndItsKindComeFromControlJson() {
        ControlFile c = ControlFile.parse(
                "{\"v\":1,\"restartAt\":1765400000,\"warning\":{\"kind\":\"stop\",\"at\":1765399000}}");
        assertEquals(new ControlFile.Warning("stop", 1_765_399_000L), c.warning());
        assertEquals(new Countdown.Target("stop", 1_765_399_000L), c.target(), "the warning under way comes first");
        assertEquals(RESTART, c.nextRestart(), "a stop is not a restart");
        assertNull(ControlFile.parse("{\"v\":1,\"warning\":{\"kind\":\"nap\",\"at\":1765399000}}").warning());
        assertNull(ControlFile.parse("{\"v\":1,\"warning\":{\"kind\":\"stop\"}}").warning());
        assertEquals(new Countdown.Target("restart", RESTART), ControlFile.parse(
                "{\"v\":1,\"restartAt\":1765400000}").target());
        assertNull(ControlFile.NONE.target());
    }

    @Test
    void theScheduleNamesTheNextRestartAndTheNextBackup() {
        assertEquals(Map.of(), ControlFile.NONE.schedule());
        ControlFile planned = ControlFile.parse("{\"v\":1,\"restartAt\":1900000000,\"backupAt\":1900000600}");
        assertEquals(1900000600L, planned.backupAt());
        assertEquals(Map.of(ControlFile.RESTART_AT, 1900000000L, ControlFile.BACKUP_AT, 1900000600L), planned.schedule());
        // A restart under way counts before the planned one, as in the ping; a stop is no restart.
        ControlFile warned = ControlFile.parse(
                "{\"v\":1,\"restartAt\":1900000000,\"warning\":{\"kind\":\"restart\",\"at\":1900000004}}");
        assertEquals(Map.of(ControlFile.RESTART_AT, 1900000004L), warned.schedule());
        assertEquals(Map.of(), ControlFile.parse("{\"v\":1,\"backupAt\":0}").schedule());
    }

    @Test
    void theCountdownShowsEachMarkOnce() {
        Countdown countdown = new Countdown();
        Countdown.Target restart = new Countdown.Target("restart", RESTART);
        assertNull(countdown.due(restart, RESTART - 700));
        assertEquals(600, countdown.due(restart, RESTART - 600).seconds());
        assertNull(countdown.due(restart, RESTART - 590));
        assertNull(countdown.due(restart, RESTART - 400));
        assertEquals(300, countdown.due(restart, RESTART - 299).seconds(), "a second late is still the mark");
        assertEquals(60, countdown.due(restart, RESTART - 60).seconds());
        assertEquals(30, countdown.due(restart, RESTART - 30).seconds());
        assertNull(countdown.due(restart, RESTART - 29));
        assertEquals(10, countdown.due(restart, RESTART - 10).seconds());
        assertNull(countdown.due(restart, RESTART - 5));
        assertNull(countdown.due(restart, RESTART + 30));
    }

    @Test
    void aLateWarningShowsTheTimeLeftAtOnce() {
        Countdown countdown = new Countdown();
        Countdown.Target restart = new Countdown.Target("restart", RESTART);
        Countdown.Notice first = countdown.due(restart, RESTART - 200);
        assertEquals(200, first.seconds(), "planned 200 s ahead: the time left, now");
        assertEquals(3, first.roundedMinutes());
        assertNull(countdown.due(restart, RESTART - 195));
        assertEquals(45, countdown.due(restart, RESTART - 45).seconds(), "the minute mark, seen late");
        Countdown later = new Countdown();
        assertNull(later.due(new Countdown.Target("restart", RESTART + 7200), RESTART), "two hours ahead: marks only");
    }

    @Test
    void thePlanAndItsWarningAreOneRestart() {
        Countdown countdown = new Countdown();
        assertEquals(60, countdown.due(new Countdown.Target("restart", RESTART), RESTART - 60).seconds());
        // The dashboard begins the planned restart a few seconds after the minute mark, with its own warning.
        Countdown.Target warning = new Countdown.Target("restart", RESTART + 4);
        assertNull(countdown.due(warning, RESTART - 54), "no second 1-minute notice");
        assertEquals(30, countdown.due(warning, RESTART - 26).seconds());
    }

    @Test
    void aCallOffIsShownOnlyAfterThePlayersWereTold() {
        Countdown countdown = new Countdown();
        Countdown.Target stop = new Countdown.Target("stop", RESTART);
        assertEquals(60, countdown.due(stop, RESTART - 60).seconds());
        Countdown.Notice off = countdown.due(null, RESTART - 40);
        assertTrue(off.calledOff());
        assertEquals("stop", off.kind());
        assertNull(countdown.due(null, RESTART - 39));
        Countdown quiet = new Countdown();
        assertNull(quiet.due(new Countdown.Target("restart", RESTART + 7200), RESTART));
        assertNull(quiet.due(null, RESTART + 10), "a plan nobody was told of goes quietly");
        Countdown done = new Countdown();
        assertEquals(10, done.due(stop, RESTART - 10).seconds());
        assertNull(done.due(null, RESTART), "gone at its time: it happened, it was not called off");
    }

    @Test
    void aNewPlanStartsOver() {
        Countdown countdown = new Countdown();
        long later = RESTART + 3600;
        assertEquals(600, countdown.due(new Countdown.Target("restart", later), later - 600).seconds());
        assertTrue(countdown.due(null, later - 300).calledOff());
        assertEquals(300, countdown.due(new Countdown.Target("restart", later), later - 300).seconds(),
                "removing the plan forgets the marks shown");
        assertEquals(300, countdown.due(new Countdown.Target("stop", later + 300), later).seconds(),
                "a stop instead of the restart is another countdown");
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
