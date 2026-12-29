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
 * <p>A mod puts its part of the HUD against the window's edge or a few pixels from it, each by a rule of its own:
 * Jade's tooltip and the game's notes touch the edge, the effects stand 1 pixel from it, FTB Quests' pinned quests 2.
 * Here every such part keeps one margin, the setting {@code hud.edgeMargin}. It is counted in the screen's pixels and
 * not in the interface's, as Xaero's minimap counts its own: the minimap stands 10 of them from the window's edges at
 * every size of the interface, and the other parts stand in one line with it.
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
    /** What the game leaves between its effects and the window's top and right edges. */
    static final int EFFECTS_FROM_EDGE = 1;
    /** Xaero's minimap picks its own scale by the window's short side: 2 under 1500 pixels, a 500th of it above. */
    static final int MINIMAP_SCALE = 2;
    static final int MINIMAP_GROWS_FROM = 1500;
    static final int MINIMAP_SIDE_PER_SCALE = 500;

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

    /**
     * The margin in the interface's pixels, which is what the parts are placed by, for one of {@code pixels} on the
     * screen. A window of 1500 pixels or more on its short side gets more: Xaero's minimap draws at twice its numbers
     * under that and at a five-hundredth of that side from there, and its room to the edge grows with it. A margin
     * that is asked for is never rounded away to nothing.
     *
     * @param width the window in the screen's pixels, with {@code height}
     * @param interfaceScale how many of the screen's pixels one of the interface's is wide
     */
    public static int margin(int pixels, int width, int height, double interfaceScale) {
        if (pixels <= 0 || interfaceScale <= 0) {
            return 0;
        }
        int shortSide = Math.min(width, height);
        int minimapScale = shortSide < MINIMAP_GROWS_FROM ? MINIMAP_SCALE : shortSide / MINIMAP_SIDE_PER_SCALE;
        return Math.max(1, (int) Math.round(pixels * minimapScale / (double) MINIMAP_SCALE / interfaceScale));
    }

    /**
     * Where a part starts so that it keeps the margin to both ends of the screen: where it asks to, or as near to that
     * as the margin lets it. A part too long for both margins stays where it asks to be.
     *
     * @param start where the part asks to start, with {@code size} its length, both along one side of the screen
     * @param screen the screen's length along that side
     */
    public static int inside(int start, int size, int screen, int margin) {
        int last = screen - margin - size;
        return last < margin ? start : Math.max(margin, Math.min(start, last));
    }

    /**
     * Where a part starts that draws a frame outside the place it names, {@code frame} pixels wide at both ends, so
     * that the frame keeps the margin: {@link #inside(int, int, int, int)} for the part with its frame.
     */
    public static int inside(int start, int size, int frame, int screen, int margin) {
        return inside(start - frame, size + 2 * frame, screen, margin) + frame;
    }

    /** The way of the game's effects from the top right corner to the margin from both of its edges. */
    public static Shift effectsShift(int margin) {
        int more = Math.max(0, margin - EFFECTS_FROM_EDGE);
        return new Shift(-more, more);
    }

    /** The way of a note that slides in at the top right corner, which the game draws against both edges. */
    public static Shift noteShift(int margin) {
        return new Shift(-Math.max(0, margin), Math.max(0, margin));
    }

    /** What a part that is set a number of pixels in from an edge is set in by: its own number, or the margin. */
    public static int inset(int own, int margin) {
        return Math.max(own, margin);
    }
}
