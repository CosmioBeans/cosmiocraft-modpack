package io.github.cosmiobeans.cosmiocraft_server.health;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * Measuring a join: its login step and the longest tick after it, two joins apart, a join without a start, a start
 * without a join, and clearing.
 */
class JoinTimesTest {
    private static final Instant T0 = Instant.parse("2026-12-23T12:00:00Z");
    private static final UUID ANA = UUID.nameUUIDFromBytes(new byte[] {1});
    private static final UUID BRUNO = UUID.nameUUIDFromBytes(new byte[] {2});
    private static final long MS = 1_000_000L;

    @Test
    void aJoinBetweenTwoTicksCountsItsLoginStepAndTheLongTick() {
        JoinTimes times = new JoinTimes();
        assertTrue(times.tick(0).isEmpty());
        assertTrue(times.tick(50 * MS).isEmpty());
        // The login step runs between two ticks: it starts 5 ms after one and takes 3 s.
        times.started(ANA, 55 * MS);
        times.joined(ANA, "Ana", T0, 3055 * MS);
        assertTrue(times.tick(3060 * MS).isEmpty(), "the second after the join is not over");
        for (long at = 3110; at < 4055; at += 50) {
            assertTrue(times.tick(at * MS).isEmpty());
        }
        List<JoinTimes.Time> done = times.tick(4060 * MS);
        assertEquals(1, done.size());
        JoinTimes.Time time = done.get(0);
        assertEquals(ANA, time.id());
        assertEquals("Ana", time.name());
        assertEquals(T0, time.joined());
        assertEquals(3000.0, time.loginMs(), 0.001);
        assertEquals(3010.0, time.worstTickMs(), 0.001, "from the tick before the join to the one after it");
        assertTrue(times.tick(4110 * MS).isEmpty(), "reported once");
    }

    @Test
    void aSlowTickAfterTheJoinIsTheWorst() {
        JoinTimes times = new JoinTimes();
        times.tick(0);
        times.started(ANA, 1 * MS);
        times.joined(ANA, "Ana", T0, 21 * MS);
        times.tick(50 * MS);
        times.tick(100 * MS);
        times.tick(700 * MS);
        times.tick(750 * MS);
        List<JoinTimes.Time> done = times.tick(1021 * MS);
        assertEquals(1, done.size());
        assertEquals(20.0, done.get(0).loginMs(), 0.001);
        assertEquals(600.0, done.get(0).worstTickMs(), 0.001);
    }

    @Test
    void twoJoinsAreMeasuredApart() {
        JoinTimes times = new JoinTimes();
        times.tick(0);
        times.started(ANA, 10 * MS);
        times.joined(ANA, "Ana", T0, 110 * MS);
        times.tick(120 * MS);
        times.started(BRUNO, 500 * MS);
        times.joined(BRUNO, "Bruno", T0.plusMillis(900), 900 * MS);
        times.tick(910 * MS);
        List<JoinTimes.Time> first = times.tick(1110 * MS);
        assertEquals(1, first.size());
        assertEquals("Ana", first.get(0).name());
        assertEquals(100.0, first.get(0).loginMs(), 0.001);
        assertEquals(790.0, first.get(0).worstTickMs(), 0.001, "the other join's tick falls in this one's second");
        List<JoinTimes.Time> second = times.tick(1900 * MS);
        assertEquals(1, second.size());
        assertEquals("Bruno", second.get(0).name());
        assertEquals(400.0, second.get(0).loginMs(), 0.001);
        assertEquals(790.0, second.get(0).worstTickMs(), 0.001);
    }

    @Test
    void aJoinWithoutAStartHasNoLoginTime() {
        JoinTimes times = new JoinTimes();
        times.tick(0);
        times.joined(ANA, "Ana", T0, 10 * MS);
        List<JoinTimes.Time> done = times.tick(1010 * MS);
        assertEquals(1, done.size());
        assertTrue(done.get(0).loginMs() < 0);
    }

    @Test
    void aStartWithoutAJoinIsForgotten() {
        JoinTimes times = new JoinTimes();
        times.tick(0);
        times.started(ANA, 10 * MS);
        // The login was refused; the same player joins two minutes later through a login step that was not seen.
        times.tick(61_000 * MS);
        times.joined(ANA, "Ana", T0, 120_000 * MS);
        List<JoinTimes.Time> done = times.tick(121_000 * MS);
        assertEquals(1, done.size());
        assertTrue(done.get(0).loginMs() < 0, "the old start is not this join's");
    }

    @Test
    void clearingForgetsEverything() {
        JoinTimes times = new JoinTimes();
        times.tick(0);
        times.started(ANA, 10 * MS);
        times.joined(ANA, "Ana", T0, 20 * MS);
        times.clear();
        assertTrue(times.tick(5000 * MS).isEmpty());
        times.joined(BRUNO, "Bruno", T0, 5000 * MS);
        List<JoinTimes.Time> done = times.tick(6000 * MS);
        assertEquals(1, done.size());
        assertEquals(1000.0, done.get(0).worstTickMs(), 0.001, "the gap before the clearing is not counted");
    }
}
