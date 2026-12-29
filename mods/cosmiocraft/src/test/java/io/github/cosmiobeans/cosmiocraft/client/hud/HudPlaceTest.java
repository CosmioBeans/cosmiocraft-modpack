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

    /** The parts at the window's edge, on the smallest interface, with the margin the pack sets. */
    private static final int MARGIN = 6;

    @Test
    void aPartAtAnEdgeIsMovedInsideTheMargin() {
        // Jade's tooltip, 115 wide and 28 high, in the middle of the top edge: only its top moves.
        assertEquals(155, HudPlace.inside(155, 115, WIDTH, MARGIN));
        assertEquals(MARGIN, HudPlace.inside(0, 28, HEIGHT, MARGIN));
        // Set against the right or the bottom edge by a player, it ends the margin before that edge.
        assertEquals(WIDTH - MARGIN - 115, HudPlace.inside(WIDTH - 115, 115, WIDTH, MARGIN));
        assertEquals(HEIGHT - MARGIN - 28, HudPlace.inside(HEIGHT - 28, 28, HEIGHT, MARGIN));
    }

    @Test
    void aPartWithAFrameAroundItKeepsTheMarginWithTheFrame() {
        // Jade draws a frame 1 pixel outside the place it names: the place stands 1 pixel further in.
        assertEquals(MARGIN + 1, HudPlace.inside(1, 26, 1, HEIGHT, MARGIN));
        assertEquals(HEIGHT - MARGIN - 1 - 26, HudPlace.inside(HEIGHT - 27, 26, 1, HEIGHT, MARGIN));
        assertEquals(40, HudPlace.inside(40, 26, 1, HEIGHT, MARGIN));
        assertEquals(MARGIN, HudPlace.inside(0, 28, 0, HEIGHT, MARGIN));
    }

    @Test
    void aPartInsideTheMarginOrTooLongForItStays() {
        assertEquals(40, HudPlace.inside(40, 28, HEIGHT, MARGIN));
        assertEquals(0, HudPlace.inside(0, WIDTH - 4, WIDTH, MARGIN));
        assertEquals(3, HudPlace.inside(3, 28, HEIGHT, 0));
    }

    @Test
    void theEffectsAndTheNotesKeepTheMarginFromTheTopRightCorner() {
        // The game draws its effects 1 pixel from both edges and a note against them.
        assertEquals(new Shift(-5, 5), HudPlace.effectsShift(MARGIN));
        assertEquals(new Shift(0, 0), HudPlace.effectsShift(1));
        assertEquals(new Shift(0, 0), HudPlace.effectsShift(0));
        assertEquals(new Shift(-6, 6), HudPlace.noteShift(MARGIN));
        assertEquals(new Shift(0, 0), HudPlace.noteShift(0));
    }

    @Test
    void anInsetOfItsOwnHoldsWhereItIsMoreThanTheMargin() {
        // FTB Quests sets its pinned quests 2 pixels in; a player may set more.
        assertEquals(MARGIN, HudPlace.inset(2, MARGIN));
        assertEquals(20, HudPlace.inset(20, MARGIN));
        assertEquals(2, HudPlace.inset(2, 0));
    }

    @Test
    void theMarginIsTheMinimapsRoomAtEverySizeOfTheInterface() {
        // 1280 by 720: Xaero's minimap was measured 10, 5 and 3 of the interface's pixels in at sizes 1, 2 and 3.
        assertEquals(10, HudPlace.margin(10, 1280, 720, 1));
        assertEquals(5, HudPlace.margin(10, 1280, 720, 2));
        assertEquals(3, HudPlace.margin(10, 1280, 720, 3));
        assertEquals(3, HudPlace.margin(10, 1920, 1080, 4));
        assertEquals(2, HudPlace.margin(10, 2560, 1440, 6));
    }

    @Test
    void aLargeWindowGetsMoreAsTheMinimapDoes() {
        assertEquals(10, HudPlace.margin(10, 2560, 1499, 1));
        assertEquals(15, HudPlace.margin(10, 2560, 1500, 1));
        assertEquals(20, HudPlace.margin(10, 3840, 2160, 1));
        assertEquals(4, HudPlace.margin(10, 3840, 2160, 5));
        // The short side counts, also where that is the width.
        assertEquals(10, HudPlace.margin(10, 1080, 1920, 1));
    }

    @Test
    void aMarginThatIsAskedForIsNeverNothing() {
        assertEquals(0, HudPlace.margin(0, 1280, 720, 3));
        assertEquals(1, HudPlace.margin(1, 1280, 720, 3));
        assertEquals(16, HudPlace.margin(48, 1280, 720, 3));
    }
}
