package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;
import org.junit.jupiter.api.Test;

/** The drawn parts of the menus: a picture's grid, the picture of the sky, the player's bars, a meter. */
class MenuPartsTest {
    @Test
    void aPictureIsAGridOfLettersThatAllHaveAColor() {
        PixelPicture picture = new PixelPicture(Map.of('a', 0xFFFFFFFF), ".a.", "aaa");
        assertEquals(3, picture.width());
        assertEquals(2, picture.height());
        assertThrows(IllegalArgumentException.class, () -> new PixelPicture(Map.of('a', 0xFFFFFFFF), ".a.", "aa"));
        assertThrows(IllegalArgumentException.class, () -> new PixelPicture(Map.of('a', 0xFFFFFFFF), ".b."));
        assertThrows(IllegalArgumentException.class, () -> new PixelPicture(Map.of()));
    }

    @Test
    void theSunAndTheMoonAreSquaresOfOneSize() {
        assertEquals(SkyPictures.SIDE, SkyPictures.SUN.width());
        assertEquals(SkyPictures.SIDE, SkyPictures.SUN.height());
        assertEquals(SkyPictures.SIDE, SkyPictures.BODY + 2 * SkyPictures.BODY_IN);
        assertEquals(MenuPictures.STOP.height(), MenuPictures.SKIP.height());
        assertEquals(MenuPictures.STOP.height(), MenuPictures.PLAY.height());
    }

    @Test
    void theMoonsLightIsTheNightsEvents() {
        assertEquals(SkyPictures.MOONLIGHT, SkyPictures.moonlight("super_moon"));
        assertEquals(SkyPictures.moonlight("blood_moon"), SkyPictures.moonlight("super_blood_moon"));
        assertEquals(SkyPictures.moonlight("blue_moon"), SkyPictures.moonlight("super_blue_moon"));
        assertEquals(SkyPictures.moonlight("harvest_moon"), SkyPictures.moonlight("super_harvest_moon"));
    }

    @Test
    void theLightOfTheSkyTurnsAtDuskAndAtDawn() {
        assertEquals(SkyScene.Light.DAY, SkyScene.light(6000));
        assertEquals(SkyScene.Light.DUSK, SkyScene.light(12500));
        assertEquals(SkyScene.Light.NIGHT, SkyScene.light(18000));
        assertEquals(SkyScene.Light.DAWN, SkyScene.light(23500));
        assertEquals(SkyScene.Light.DAWN, SkyScene.light(0));
        assertEquals(SkyScene.Light.DAY, SkyScene.light(SkyFacts.DAY * 4 + 6000));
        assertEquals(SkyScene.Light.NIGHT, SkyScene.light(-6000));
    }

    @Test
    void theSunAndTheMoonGoFromOneSideOfTheLandToTheOther() {
        assertEquals(0.0, SkyScene.course(SkyScene.SUNRISE, SkyScene.SUNRISE, SkyScene.SUNSET));
        assertEquals(1.0, SkyScene.course(SkyScene.SUNSET, SkyScene.SUNRISE, SkyScene.SUNSET));
        // Noon is the middle of the sun's way, and midnight the middle of the moon's.
        assertEquals(0.5, SkyScene.course(6000, SkyScene.SUNRISE, SkyScene.SUNSET));
        assertEquals(0.5, SkyScene.course(18000, SkyScene.MOONRISE, SkyScene.MOONSET));
        assertTrue(SkyScene.course(18000, SkyScene.SUNRISE, SkyScene.SUNSET) < 0);
        assertTrue(SkyScene.course(6000, SkyScene.MOONRISE, SkyScene.MOONSET) < 0);
        assertEquals(0, SkyScene.lift(0, 20));
        assertEquals(20, SkyScene.lift(0.5, 20));
        assertEquals(0, SkyScene.lift(1, 20));
    }

    @Test
    void aBarOfThePlayerStaysBetweenOneUnitAndItsHeight() {
        for (int bar = 0; bar < 40; bar++) {
            for (long millis = 0; millis < 20_000; millis += 137) {
                int level = SoundLevels.level(bar, millis, 10);
                assertTrue(level >= 1 && level <= 10, bar + " at " + millis + ": " + level);
            }
        }
    }

    @Test
    void aTracksDiscIsFoundByItsTitle() {
        assertEquals("rendezvous_with_rama", MusicPanel.disc("Rendezvous with Rama"));
        assertEquals("in_time", MusicPanel.disc("In Time"));
        assertEquals("oumuamua", MusicPanel.disc("'Oumuamua"));
    }

    @Test
    void aMeterFillsWithItsShareAndTurnsAmberThenRed() {
        assertEquals(0, Meter.filled(0, 40));
        assertEquals(1, Meter.filled(1, 40));
        assertEquals(20, Meter.filled(50, 40));
        assertEquals(40, Meter.filled(100, 40));
        assertEquals(40, Meter.filled(180, 40));
        assertEquals(MenuLook.ACCENT, Meter.color(Meter.TIGHT - 1));
        assertEquals(MenuLook.AMBER, Meter.color(Meter.TIGHT));
        assertEquals(MenuLook.RED, Meter.color(Meter.FULL));
    }
    @Test
    void theVisitsCellsFillTheStripFromFrameToFrame() {
        // Four cells in a strip 158 wide inside its frame: three lines between them, and no room left over.
        int[] wide = new int[4];
        for (int index = 0; index < 4; index++) {
            wide[index] = SessionPanel.cellStart(158, 4, index + 1) - 1 - SessionPanel.cellStart(158, 4, index);
        }
        assertEquals(0, SessionPanel.cellStart(158, 4, 0));
        assertEquals(158, SessionPanel.cellStart(158, 4, 4) - 1, "the last cell ends at the frame");
        for (int width : wide) {
            assertTrue(Math.abs(width - wide[1]) <= 1, "cells are as wide as each other, to a unit");
        }
        assertEquals(158 - 3, wide[0] + wide[1] + wide[2] + wide[3]);
    }

    @Test
    void aSectionsFirstRowTouchesItsTopAndItsLastRowStandsOnItsBottom() {
        // The game's font: a line 9 high with capitals 7 high. A section from 100 to 156, as high as the deck's.
        assertEquals(7, MenuLine.capitals(9));
        assertEquals(100, MenuLine.wordsTop(MenuLine.topFrom(100)), "the first row's capitals begin at the top");
        assertEquals(156, MenuLine.wordsTop(MenuLine.topOnto(9, 156)) + MenuLine.capitals(9),
                "the last row's words stand on the bottom");
        // What is left between the rows holds the picture with the same room over it and under it.
        assertEquals(56, 2 * MenuLine.capitals(9) + 2 * SkyPanel.SPACE + SkyScene.HEIGHT);
    }
}
