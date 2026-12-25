package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import io.github.cosmiobeans.cosmiocraft.client.menu.PauseFacts.Clock;
import java.time.LocalTime;
import org.junit.jupiter.api.Test;

class PauseFactsTest {
    @Test
    void aWorldsDayStartsAtSixInTheMorning() {
        assertEquals(new Clock(1, 6, 0), PauseFacts.clock(0));
        assertEquals(new Clock(1, 12, 0), PauseFacts.clock(6000));
        assertEquals(new Clock(1, 18, 30), PauseFacts.clock(12500));
        assertEquals(new Clock(1, 0, 0), PauseFacts.clock(18000));
        assertEquals(new Clock(1, 5, 59), PauseFacts.clock(23999));
        assertEquals(new Clock(2, 6, 0), PauseFacts.clock(24000));
        assertEquals(new Clock(34, 14, 20), PauseFacts.clock(33 * 24000L + 8334));
    }

    @Test
    void aTimeSetBeforeTheFirstDayStillReadsAsATime() {
        assertEquals(new Clock(0, 5, 0), PauseFacts.clock(-1000));
    }

    @Test
    void aSessionIsCountedInWholeMinutes() {
        assertEquals(0, PauseFacts.minutes(59_999_999_999L));
        assertEquals(1, PauseFacts.minutes(60_000_000_000L));
        assertEquals(72, PauseFacts.minutes(72 * 60_000_000_000L + 5));
        assertEquals(0, PauseFacts.minutes(-5));
    }

    @Test
    void aDimensionWithoutATextIsNamedByItsId() {
        assertEquals("The Deep End", PauseFacts.plainName("the_deep_end"));
        assertEquals("Moon", PauseFacts.plainName("moon"));
        assertEquals("Mining World", PauseFacts.plainName("mining/world"));
    }

    @Test
    void aTimeOfDayHasOnlySpacesTheGamesFontHas() {
        String written = PauseFacts.written(LocalTime.of(14, 20));
        assertFalse(written.isBlank());
        assertFalse(written.contains("\u202f") || written.contains("\u00a0"), written);
    }
}
