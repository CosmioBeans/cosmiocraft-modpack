package io.github.cosmiobeans.cosmiocraft.client.hud;

/**
 * Where two parts of the HUD stand, so that neither lies over another part.
 *
 * <p>The game puts the chat's lowest line 40 pixels above the screen's foot, which is the row of the armor: on any
 * screen where the chat is wide enough to reach the bars, a line of chat covers the armor (and, with a second row of
 * hearts, more). Here the chat ends above the highest row the bars have.
 *
 * <p>Northstar (0.6) shows the oxygen left in a space suit to the right of the hotbar, 95 pixels from the middle.
 * TaCZ shows a held gun in the lower right corner, and on a screen under about 520 pixels wide (1920 by 1080 at the
 * game's scale 4, any laptop at scale 3) the two are in one place. Here the oxygen is a row of its own above the
 * food, as the air is under water.
 *
 * <p>The class works on plain numbers and needs nothing of the game: its tests run without it.
 */
public final class HudPlace {
    /** From the screen's foot up to the chat's lower edge, as the game sets it. */
    static final int CHAT_FROM_FOOT = 40;
    /** From the screen's middle to the left edge of the hearts and to the right edge of the food. */
    static final int BARS_HALF_WIDTH = 91;
    /** From the screen's middle to the left edge of the food. */
    static final int FOOD_FROM_MIDDLE = 10;
    /** One row of the bars with the gap above it. */
    static final int ROW = 10;
    /** Northstar's oxygen display: from the screen's middle to its left edge, and from the foot up to its top. */
    static final int OXYGEN_FROM_MIDDLE = 95;
    static final int OXYGEN_FROM_FOOT = 40;
    /** Its size: the suit's picture of 16 pixels and the time beside it. */
    static final int OXYGEN_WIDTH = 46;
    static final int OXYGEN_HEIGHT = 16;

    /** A shift in pixels, to the right and down. */
    public record Shift(int x, int y) {
    }

    private HudPlace() {
    }

    /**
     * The chat's lower edge, from the screen's top: the asked one, or higher where the bars reach it.
     *
     * @param asked the lower edge the game or another mod asks for
     * @param screenWidth the screen's width, with {@code screenHeight} its height
     * @param chatRight the chat's right edge, with its background
     * @param leftHeight how far the rows of hearts and armor reach up from the foot, as the game counts it: 39 with
     *     none drawn, and 10 more for each row
     * @param rightHeight the same for the rows of food, a mount's hearts and air
     */
    public static int chatBottom(int asked, int screenWidth, int screenHeight, int chatRight, int leftHeight,
            int rightHeight) {
        int middle = screenWidth / 2;
        int rows = CHAT_FROM_FOOT - 1;
        if (chatRight > middle - BARS_HALF_WIDTH) {
            rows = Math.max(rows, leftHeight);
        }
        if (chatRight > middle + FOOD_FROM_MIDDLE) {
            rows = Math.max(rows, rightHeight);
        }
        // The game counts one row ahead: the highest row drawn begins ROW pixels below that count.
        return Math.min(asked, screenHeight - rows + ROW - 1);
    }

    /**
     * The way from where Northstar draws its oxygen display to a row above the food, its right edge on the food's.
     *
     * @param rightHeight how far the rows of food, a mount's hearts and air reach up from the foot
     */
    public static Shift oxygenShift(int rightHeight) {
        int left = BARS_HALF_WIDTH - OXYGEN_WIDTH;
        // The display's foot stands where a row's foot would: one pixel above the row below.
        int top = rightHeight - ROW + 1 + OXYGEN_HEIGHT;
        return new Shift(left - OXYGEN_FROM_MIDDLE, OXYGEN_FROM_FOOT - top);
    }

    /** What the oxygen row adds to the right rows' height, so that the chat and the held item's name stay above it. */
    public static int oxygenRows() {
        return OXYGEN_HEIGHT + 1;
    }
}
