package io.github.cosmiobeans.cosmiocraft_server.net;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class ThrottleTest {
    private static final Instant T0 = Instant.parse("2026-12-01T12:00:00Z");
    private static final String ADDRESS = "203.0.113.5";
    private static final Throttle.Settings DEFAULTS = new Throttle.Settings(true, 5, Duration.ofMinutes(10),
            Duration.ofMinutes(15));

    @Test
    void theFifthRefusalWithinTenMinutesBlocksForFifteen() {
        Throttle throttle = new Throttle();
        for (int i = 0; i < 4; i++) {
            assertNull(throttle.recordRefusal(ADDRESS, T0.plusSeconds(i * 60L), DEFAULTS));
        }
        assertNull(throttle.blockedUntil(ADDRESS, T0.plusSeconds(240)));
        Instant until = throttle.recordRefusal(ADDRESS, T0.plusSeconds(300), DEFAULTS);
        assertEquals(T0.plusSeconds(300).plus(Duration.ofMinutes(15)), until);
        assertEquals(until, throttle.blockedUntil(ADDRESS, T0.plusSeconds(301)));
        assertEquals(until, throttle.blocks(T0.plusSeconds(301)).get(ADDRESS));
        assertNull(throttle.blockedUntil(ADDRESS, until), "the block ends at its end time");
        assertTrue(throttle.blocks(until).isEmpty());
    }

    @Test
    void refusalsOutsideTheWindowDoNotAddUp() {
        Throttle throttle = new Throttle();
        for (int i = 0; i < 10; i++) {
            // One refusal every three minutes: never five within ten minutes.
            assertNull(throttle.recordRefusal(ADDRESS, T0.plusSeconds(i * 180L), DEFAULTS));
        }
    }

    @Test
    void otherAddressesAreNotAffected() {
        Throttle throttle = new Throttle();
        for (int i = 0; i < 5; i++) {
            throttle.recordRefusal(ADDRESS, T0.plusSeconds(i), DEFAULTS);
        }
        assertNull(throttle.blockedUntil("203.0.113.6", T0.plusSeconds(10)));
    }

    @Test
    void aDisabledThrottleNeverBlocks() {
        Throttle throttle = new Throttle();
        Throttle.Settings off = new Throttle.Settings(false, 5, Duration.ofMinutes(10), Duration.ofMinutes(15));
        for (int i = 0; i < 20; i++) {
            assertNull(throttle.recordRefusal(ADDRESS, T0.plusSeconds(i), off));
        }
        assertNull(throttle.blockedUntil(ADDRESS, T0.plusSeconds(21)));
    }

    @Test
    void countingStartsAgainAfterABlock() {
        Throttle throttle = new Throttle();
        for (int i = 0; i < 5; i++) {
            throttle.recordRefusal(ADDRESS, T0.plusSeconds(i), DEFAULTS);
        }
        Instant after = T0.plus(Duration.ofMinutes(20));
        for (int i = 0; i < 4; i++) {
            assertNull(throttle.recordRefusal(ADDRESS, after.plusSeconds(i), DEFAULTS));
        }
        assertEquals(after.plusSeconds(4).plus(Duration.ofMinutes(15)),
                throttle.recordRefusal(ADDRESS, after.plusSeconds(4), DEFAULTS));
    }

    @Test
    void heldLoginsExpireAfterADay() {
        Holds holds = new Holds();
        holds.add("Steve", ADDRESS, T0);
        assertEquals(1, holds.list(T0.plusSeconds(60)).size());
        assertEquals(ADDRESS, holds.take("steve", T0.plusSeconds(60)).address());
        assertNull(holds.take("steve", T0.plusSeconds(61)), "taken once");
        holds.add("Alex", ADDRESS, T0);
        assertNull(holds.take("Alex", T0.plus(Holds.EXPIRY).plusSeconds(1)));
    }
}
