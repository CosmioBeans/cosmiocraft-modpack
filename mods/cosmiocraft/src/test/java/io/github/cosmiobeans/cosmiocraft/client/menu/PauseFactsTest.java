package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.menu.PauseFacts.Clock;
import io.github.cosmiobeans.cosmiocraft.client.menu.PauseFacts.Columns;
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

    @Test
    void aWayIsWrittenInKilometersByTenthsThatAreNeverRoundedUp() {
        assertEquals(1.0, PauseFacts.kilometers(1000));
        assertEquals(1.9, PauseFacts.kilometers(1999));
        assertEquals(12.3, PauseFacts.kilometers(12_345));
    }

    @Test
    void theDecksSectionsStandOverTheRowOfButtonsAndAreAsWideAsIt() {
        // 640 wide, a 16 to 9 window, over a row of 552: three sections of 172 with two gutters of 17 are 550 wide.
        Columns three = PauseFacts.columns(640, 3, 160, 552);
        assertEquals(new Columns((640 - 550) / 2, 172, 3), three);
        assertEquals(three.left() + 172 + 17, three.x(1));
        // The line between two sections is in the middle of their gutter.
        assertEquals(three.x(1) - 9, three.line(1));
        // Over a short row, as a server's is, the sections are as wide as the widest of them needs.
        assertEquals(new Columns((640 - 3 * 160 - 2 * 17) / 2, 160, 3), PauseFacts.columns(640, 3, 160, 415));
        // Two sections share the row's width, and one has it alone.
        assertEquals(267, PauseFacts.columns(640, 2, 160, 552).column());
        assertEquals(new Columns((640 - 552) / 2, 552, 1), PauseFacts.columns(640, 1, 160, 552));
    }

    @Test
    void inANarrowWindowTheSectionsAreAsWideAsItHolds() {
        // 512 wide: the window's sides keep 10 each, so three sections have 458 with their gutters.
        assertEquals(152, PauseFacts.most(512, 3));
        assertEquals(new Columns(11, 152, 3), PauseFacts.columns(512, 3, 176, 415));
        assertEquals(160, PauseFacts.columns(540, 3, 160, 415).column());
        // Under 120 a section is too narrow, and the deck holds one less.
        assertTrue(PauseFacts.most(400, 3) < PauseFacts.LEAST_COLUMN);
        assertTrue(PauseFacts.most(400, 2) >= PauseFacts.LEAST_COLUMN);
    }

    @Test
    void aDelayToAServerHasTheBarsOfTheGamesListOfPlayers() {
        assertEquals("icon/ping_5", PauseFacts.pingBars(1));
        assertEquals("icon/ping_5", PauseFacts.pingBars(149));
        assertEquals("icon/ping_4", PauseFacts.pingBars(150));
        assertEquals("icon/ping_3", PauseFacts.pingBars(300));
        assertEquals("icon/ping_2", PauseFacts.pingBars(600));
        assertEquals("icon/ping_1", PauseFacts.pingBars(1000));
        assertEquals("icon/ping_unknown", PauseFacts.pingBars(-1));
    }
}
