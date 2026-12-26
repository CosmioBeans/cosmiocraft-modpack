package io.github.cosmiobeans.cosmiocraft.client.emi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.emi.SearchBarPlace.Place;
import org.junit.jupiter.api.Test;

/** The place of EMI's search bar: it stays where it is clear of the menu, and moves under a panel where it is not. */
class SearchBarPlaceTest {
    /** A laptop's screen of 1366 by 768 at the game's scale 3. */
    private static final int WIDTH = 455;
    private static final int HEIGHT = 256;
    /** EMI's bar in the middle of the foot. */
    private static final int BAR_X = (WIDTH - 160) / 2;
    private static final int BAR_Y = HEIGHT - 21;

    /** The bar's place with a menu of the game's width and the given height in the middle of that screen. */
    private static Place withMenu(int menuHeight, int panelX, int panelCells, boolean leftPanel) {
        return SearchBarPlace.clearOf(BAR_X, BAR_Y, 160, 18, (WIDTH - 176) / 2, (HEIGHT - menuHeight) / 2, 176,
                menuHeight, HEIGHT, panelX, panelCells, leftPanel);
    }

    @Test
    void aBarClearOfTheMenuStays() {
        // The player's own inventory, 166 high: its foot is 23 pixels above the bar.
        assertNull(withMenu(166, 327, 7, false));
        // A menu 212 high ends where the bar's pixel of clear space begins.
        assertNull(withMenu(212, 327, 7, false));
    }

    @Test
    void aBarOverTheMenuMovesUnderThePanelOfItems() {
        // A backpack that fills the screen's height.
        assertEquals(new Place(327, HEIGHT - 21, 7 * 18), withMenu(250, 327, 7, false));
        // A chest of six rows, 222 high, reaches into the bar's row.
        assertEquals(new Place(327, HEIGHT - 21, 7 * 18), withMenu(222, 327, 7, false));
    }

    @Test
    void underTheLeftPanelTheBarStandsAboveEmisButtons() {
        assertEquals(new Place(2, HEIGHT - 42, 7 * 18), withMenu(250, 2, 7, true));
    }

    @Test
    void withoutAPanelWideEnoughTheBarStays() {
        assertNull(withMenu(250, 0, 0, false));
        assertNull(withMenu(250, 400, 2, false));
        assertEquals(new Place(400, HEIGHT - 21, 3 * 18), withMenu(250, 400, 3, false));
    }

    @Test
    void aPlaceThatIsOverTheMenuTooIsNotTaken() {
        // A panel that starts inside the menu's width: the bar would only lie over another part of it.
        assertNull(withMenu(250, 300, 7, false));
    }

    @Test
    void theBarTouchesAMenuOnlyWhereTheirPicturesMeet() {
        assertTrue(SearchBarPlace.over(100, 235, 160, 18, 139, 3, 176, 250));
        assertFalse(SearchBarPlace.over(100, 235, 160, 18, 139, 3, 176, 231));
        assertTrue(SearchBarPlace.over(100, 235, 160, 18, 139, 3, 176, 232));
        // Beside the menu, not under it.
        assertFalse(SearchBarPlace.over(320, 235, 126, 18, 139, 3, 176, 250));
        // A screen without a menu's picture has nothing to lie over.
        assertFalse(SearchBarPlace.over(100, 235, 160, 18, 0, 0, 0, 0));
    }
}
