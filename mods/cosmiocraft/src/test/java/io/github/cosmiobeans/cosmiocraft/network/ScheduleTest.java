package io.github.cosmiobeans.cosmiocraft.network;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.Map;
import java.util.OptionalLong;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

/** The server's schedule as another mod hands it over. */
class ScheduleTest {
    private static final long NOW = 1_900_000_000L;

    @Test
    void aTimeAheadIsTheSecondsUntilIt() {
        Map<String, Long> times = Map.of(Schedule.RESTART_AT, NOW + 7200, Schedule.BACKUP_AT, NOW + 90);
        assertEquals(OptionalLong.of(7200), Schedule.until(times, Schedule.RESTART_AT, NOW));
        assertEquals(OptionalLong.of(90), Schedule.until(times, Schedule.BACKUP_AT, NOW));
    }

    @Test
    void aTimeThatHasComeOrIsNotThereIsNoTime() {
        assertEquals(OptionalLong.empty(), Schedule.until(Map.of(Schedule.RESTART_AT, NOW), Schedule.RESTART_AT, NOW));
        assertEquals(OptionalLong.empty(), Schedule.until(Map.of(), Schedule.RESTART_AT, NOW));
        assertEquals(OptionalLong.empty(), Schedule.until(Map.of(Schedule.BACKUP_AT, "soon"), Schedule.BACKUP_AT, NOW));
        assertEquals(OptionalLong.empty(), Schedule.until(null, Schedule.BACKUP_AT, NOW));
        assertEquals(OptionalLong.empty(), Schedule.until("a map, it says", Schedule.BACKUP_AT, NOW));
    }

    @Test
    void aMessageThatIsNoWayToAskAnswersNothing() {
        Supplier<Map<String, Long>> real = () -> Map.of(Schedule.RESTART_AT, NOW + 60);
        assertEquals(Map.of(Schedule.RESTART_AT, NOW + 60), Schedule.asker(real).get());
        assertNull(Schedule.asker("schedule").get());
        assertNull(Schedule.asker(null).get());
    }
}
