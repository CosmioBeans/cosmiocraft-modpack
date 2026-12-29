package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.menu.SkyFacts.Lit;
import io.github.cosmiobeans.cosmiocraft.client.menu.SkyFacts.Turn;
import org.junit.jupiter.api.Test;

/** The sky's line of the pause menu: the turn of day and night, the weather's text and the moon's. */
class SkyFactsTest {
    @Test
    void byDayTheNightComes() {
        // Six in the morning: 12542 ticks to the night, which is ten minutes and a part of one more.
        assertEquals(new Turn(true, 11), SkyFacts.turn(0));
        assertEquals(new Turn(true, 1), SkyFacts.turn(SkyFacts.NIGHTFALL - 1));
        assertEquals(new Turn(true, 1), SkyFacts.turn(SkyFacts.NIGHTFALL - 1200));
        assertEquals(new Turn(true, 2), SkyFacts.turn(SkyFacts.NIGHTFALL - 1201));
    }

    @Test
    void byNightTheDayComes() {
        assertEquals(new Turn(false, 10), SkyFacts.turn(SkyFacts.NIGHTFALL));
        assertEquals(new Turn(false, 1), SkyFacts.turn(SkyFacts.DAYBREAK - 1));
    }

    @Test
    void afterASleepersWakingTheNextNightComes() {
        // From the waking to the day's end, and the next day's light after that.
        assertEquals(new Turn(true, 11), SkyFacts.turn(SkyFacts.DAYBREAK));
        // The world's day count does not matter, nor does a time before the first day.
        assertEquals(SkyFacts.turn(6000), SkyFacts.turn(6000 + 7 * SkyFacts.DAY));
        assertEquals(SkyFacts.turn(6000), SkyFacts.turn(6000 - SkyFacts.DAY));
    }

    @Test
    void theWeatherIsWhatTheSkyDoesWhereThePlayerStands() {
        assertEquals("cosmiocraft.pause.weather.clear", SkyFacts.weather(false, false, "rain"));
        assertEquals("cosmiocraft.pause.weather.rain", SkyFacts.weather(true, false, "rain"));
        assertEquals("cosmiocraft.pause.weather.snow", SkyFacts.weather(true, false, "snow"));
        assertEquals("cosmiocraft.pause.weather.thunder", SkyFacts.weather(true, true, "snow"));
        // A desert under a rainy sky gets neither rain nor snow.
        assertEquals("cosmiocraft.pause.weather.overcast", SkyFacts.weather(true, false, ""));
    }

    @Test
    void theMoonsPhasesAreTheGamesEight() {
        assertEquals("cosmiocraft.pause.moon.0", SkyFacts.moon(0));
        assertEquals("cosmiocraft.pause.moon.7", SkyFacts.moon(7));
        assertEquals("cosmiocraft.pause.moon.0", SkyFacts.moon(8));
    }

    @Test
    void aSquareMoonIsLitFromTheLeftWhileItWanesAndFromTheRightWhileItWaxes() {
        assertEquals(new Lit(0, 7), SkyFacts.lit(0, 7));
        assertEquals(new Lit(0, 5), SkyFacts.lit(1, 7));
        assertEquals(new Lit(0, 4), SkyFacts.lit(2, 7));
        assertEquals(new Lit(0, 2), SkyFacts.lit(3, 7));
        assertEquals(new Lit(0, 0), SkyFacts.lit(4, 7));
        assertEquals(new Lit(5, 7), SkyFacts.lit(5, 7));
        assertEquals(new Lit(3, 7), SkyFacts.lit(6, 7));
        assertEquals(new Lit(2, 7), SkyFacts.lit(7, 7));
        // The game counts on past the eighth phase.
        assertEquals(SkyFacts.lit(1, 7), SkyFacts.lit(9, 7));
    }

    @Test
    void theNightIsBetweenNightfallAndDaybreak() {
        assertFalse(SkyFacts.night(0));
        assertFalse(SkyFacts.night(SkyFacts.NIGHTFALL - 1));
        assertTrue(SkyFacts.night(SkyFacts.NIGHTFALL));
        assertTrue(SkyFacts.night(SkyFacts.DAYBREAK - 1));
        assertFalse(SkyFacts.night(SkyFacts.DAYBREAK));
        assertTrue(SkyFacts.night(SkyFacts.DAY + 18000));
    }

    @Test
    void theKindOfWeatherIsTheLastWordOfItsText() {
        assertEquals("thunder", SkyFacts.kind(SkyFacts.weather(true, true, "rain")));
        assertEquals("clear", SkyFacts.kind(SkyFacts.weather(false, false, "")));
        assertEquals("overcast", SkyFacts.kind(SkyFacts.weather(true, false, "")));
    }
}
