package io.github.cosmiobeans.cosmiocraft.client.hud;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.hud.HudPlace.Shift;
import org.junit.jupiter.api.Test;

/** The chat's lower edge above the bars, and the oxygen display's way to a row above the food. */
class HudPlaceTest {
    /** A window of 1280 by 720 at the game's scale 3, the smallest interface the game draws. */
    private static final int WIDTH = 426;
    private static final int HEIGHT = 240;
    /** The game's own lower edge of the chat, and the right edge of a chat of the game's width. */
    private static final int ASKED = HEIGHT - 40;
    private static final int CHAT_RIGHT = 332;
    /** What the game counts with no row, with one row of hearts or food, and with a row more. */
    private static final int NO_ROW = 39;
    private static final int ONE_ROW = 49;
    private static final int TWO_ROWS = 59;

    private static int chatBottom(int chatRight, int leftHeight, int rightHeight) {
        return HudPlace.chatBottom(ASKED, WIDTH, HEIGHT, chatRight, leftHeight, rightHeight);
    }

    @Test
    void theChatStaysWithOneRowOfHeartsOrNone() {
        // Creative mode has no bars; hearts alone end where the game's chat ends.
        assertEquals(ASKED, chatBottom(CHAT_RIGHT, NO_ROW, NO_ROW));
        assertEquals(ASKED, chatBottom(CHAT_RIGHT, ONE_ROW, ONE_ROW));
    }

    @Test
    void theChatEndsAboveTheArmor() {
        // The armor is the row from 49 to 40 above the foot: the chat ends a pixel above it.
        assertEquals(HEIGHT - 50, chatBottom(CHAT_RIGHT, TWO_ROWS, ONE_ROW));
        // A second row of hearts under the armor lifts it once more.
        assertEquals(HEIGHT - 60, chatBottom(CHAT_RIGHT, 69, ONE_ROW));
    }

    @Test
    void theChatMindsOnlyTheBarsItReaches() {
        // A narrow chat that ends left of the hearts stays, whatever the bars.
        assertEquals(ASKED, chatBottom(WIDTH / 2 - 91, 69, 69));
        // One that ends over the hearts and left of the food minds the left rows only: air under water is right.
        assertEquals(ASKED, chatBottom(WIDTH / 2, ONE_ROW, TWO_ROWS));
        assertEquals(HEIGHT - 50, chatBottom(WIDTH / 2 + 11, ONE_ROW, TWO_ROWS));
        // On a wide screen the game's chat ends left of the bars.
        assertEquals(960 - 40, HudPlace.chatBottom(960 - 40, 1920, 960, CHAT_RIGHT, TWO_ROWS, TWO_ROWS));
    }

    @Test
    void anotherModsHigherChatIsKept() {
        assertEquals(HEIGHT - 80, HudPlace.chatBottom(HEIGHT - 80, WIDTH, HEIGHT, CHAT_RIGHT, TWO_ROWS, ONE_ROW));
    }

    @Test
    void theOxygenIsARowAboveTheFood() {
        // Northstar draws at 95 right of the middle and 40 above the foot; the food ends 91 right of the middle
        // and begins 39 above the foot.
        Shift shift = HudPlace.oxygenShift(ONE_ROW);
        int left = WIDTH / 2 + HudPlace.OXYGEN_FROM_MIDDLE + shift.x();
        int top = HEIGHT - HudPlace.OXYGEN_FROM_FOOT + shift.y();
        assertEquals(WIDTH / 2 + 91, left + HudPlace.OXYGEN_WIDTH);
        assertEquals(HEIGHT - 39 - 1, top + HudPlace.OXYGEN_HEIGHT);
        // Under water the air is a row above the food, and the oxygen a row above the air.
        assertEquals(shift.y() - 10, HudPlace.oxygenShift(TWO_ROWS).y());
        assertEquals(shift.x(), HudPlace.oxygenShift(TWO_ROWS).x());
    }

    @Test
    void theOxygenRowLeavesAHeldGunsPictureFree() {
        // TaCZ's picture of the held gun begins 118 pixels left of the screen's right edge.
        int gun = WIDTH - 118;
        assertTrue(WIDTH / 2 + HudPlace.OXYGEN_FROM_MIDDLE + HudPlace.OXYGEN_WIDTH > gun, "where Northstar draws it");
        Shift shift = HudPlace.oxygenShift(ONE_ROW);
        assertTrue(WIDTH / 2 + HudPlace.OXYGEN_FROM_MIDDLE + shift.x() + HudPlace.OXYGEN_WIDTH <= gun, "as a row");
    }

    @Test
    void theChatEndsAboveTheOxygenRow() {
        int rows = ONE_ROW + HudPlace.oxygenRows();
        int top = HEIGHT - HudPlace.OXYGEN_FROM_FOOT + HudPlace.oxygenShift(ONE_ROW).y();
        assertTrue(chatBottom(CHAT_RIGHT, TWO_ROWS, rows) < top);
    }
}
