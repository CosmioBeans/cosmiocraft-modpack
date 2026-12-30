package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** The room beside the labels of a menu's row, which gives way before the menu gets smaller. */
class MenuRowTest {
    private static final int WANTED = 8;
    private static final int PLAIN = 6;
    /** The labels of the pause menu in a world of one's own, in the game's letters. */
    private static final int ENGLISH = 414;
    private static final int SPANISH = 500;
    private static final int GERMAN = 534;

    private static int pixels(int windowWidth, int windowHeight, int words) {
        return MenuSpace.pixelsPerUnit(windowWidth, windowHeight, MenuRow.narrowest(WANTED, words, PLAIN, true));
    }

    @Test
    void aRowThatFitsKeepsAllOfItsRoom() {
        assertEquals(new MenuRow(WANTED, MenuLook.GO_PADDING, MenuLook.GO_GAP),
                MenuRow.fitting(WANTED, ENGLISH, PLAIN, true, 640));
    }

    /** A window of 16 by 9 is 640 units wide, whatever its size. */
    @Test
    void longLabelsKeepTheMenusSize() {
        for (int words : new int[] {ENGLISH, SPANISH, GERMAN}) {
            assertEquals(2, pixels(1280, 720, words), "1280 by 720, " + words);
            assertEquals(3, pixels(1920, 1080, words), "1920 by 1080, " + words);
            assertEquals(4, pixels(2560, 1440, words), "2560 by 1440, " + words);
            MenuRow room = MenuRow.fitting(WANTED, words, PLAIN, true, 640);
            assertTrue(room.width(words, PLAIN, true) + 2 * MenuRow.MARGIN <= 640, "the row fits, " + words);
            assertTrue(room.label() >= MenuRow.LEAST, "a label keeps some room, " + words);
        }
    }

    @Test
    void aRowWithNoRoomLeftMakesTheMenuSmaller() {
        assertEquals(1, pixels(1280, 720, 620));
        assertEquals(MenuRow.LEAST, MenuRow.fitting(WANTED, 620, PLAIN, true, 640).label(), "never less than the least");
    }
}
