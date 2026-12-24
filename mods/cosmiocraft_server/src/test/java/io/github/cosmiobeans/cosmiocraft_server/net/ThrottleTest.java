package io.github.cosmiobeans.cosmiocraft_server.net;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Blocking an address after refused logins: the fifth refusal within ten minutes blocks for fifteen, per address, not
 * when disabled, counted anew after a block. And the logins held for an operator's approval ({@link Holds}): they
 * expire after a day, an approval names the address when a name has two, and a name keeps its newest addresses.
 */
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

    private static final Duration QUIET = Duration.ofMinutes(10);
    private static final String OTHER = "198.51.100.9";

    @Test
    void heldLoginsExpireAfterADay() {
        Holds holds = new Holds();
        holds.add("Steve", ADDRESS, T0, QUIET);
        assertEquals(1, holds.list(T0.plusSeconds(60)).size());
        assertEquals(ADDRESS, holds.take("steve", null, T0.plusSeconds(60)).hold().address());
        assertNull(holds.take("steve", null, T0.plusSeconds(61)).hold(), "taken once");
        holds.add("Alex", ADDRESS, T0, QUIET);
        Holds.Pick late = holds.take("Alex", null, T0.plus(Holds.EXPIRY).plusSeconds(1));
        assertNull(late.hold());
        assertTrue(late.choices().isEmpty());
    }

    @Test
    void aSecondAddressNeverTakesTheFirstOnesPlace() {
        Holds holds = new Holds();
        assertTrue(holds.add("Steve", ADDRESS, T0, QUIET), "the first attempt tells the operators");
        assertFalse(holds.add("steve", ADDRESS, T0.plusSeconds(30), QUIET), "a repeat within the quiet time does not");
        assertTrue(holds.add("Steve", OTHER, T0.plusSeconds(60), QUIET), "another address does");
        assertTrue(holds.add("Steve", ADDRESS, T0.plus(QUIET).plusSeconds(31), QUIET), "a repeat after it does");

        Holds.Pick unnamed = holds.take("Steve", null, T0.plus(QUIET).plusSeconds(40));
        assertNull(unnamed.hold(), "two addresses: an approval must name one");
        assertEquals(2, unnamed.choices().size());
        assertEquals(2, holds.list(T0.plus(QUIET).plusSeconds(40)).size(), "nothing taken");

        assertNull(holds.take("Steve", "203.0.113.200", T0.plus(QUIET).plusSeconds(40)).hold());
        assertEquals(OTHER, holds.take("Steve", OTHER, T0.plus(QUIET).plusSeconds(41)).hold().address());
        assertEquals(ADDRESS, holds.take("Steve", null, T0.plus(QUIET).plusSeconds(42)).hold().address(),
                "one left: the name alone is enough");
    }

    @Test
    void aNameKeepsItsNewestAddresses() {
        Holds holds = new Holds();
        for (int i = 0; i < Holds.ADDRESSES_PER_NAME + 3; i++) {
            holds.add("Steve", "192.0.2." + i, T0.plusSeconds(i), QUIET);
        }
        List<Holds.Hold> held = holds.list("Steve", T0.plusSeconds(60));
        assertEquals(Holds.ADDRESSES_PER_NAME, held.size());
        assertEquals("192.0.2.3", held.get(0).address());
    }
}
