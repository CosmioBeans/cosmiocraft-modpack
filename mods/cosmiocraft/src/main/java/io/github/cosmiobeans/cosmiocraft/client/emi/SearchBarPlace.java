package io.github.cosmiobeans.cosmiocraft.client.emi;

/**
 * Where EMI's search bar goes when it would lie over the open menu.
 *
 * <p>EMI (1.1.24) puts its search bar in the middle of the screen's foot, 160 pixels wide, and never looks at what is
 * there. A menu that reaches down to it (a large backpack, or any tall menu in a small window) gets the bar across
 * the player's own slots. Here the bar moves under EMI's panel of items at the side, the place EMI itself uses with
 * {@code center-search-bar: false}: that panel stands beside the menu, so the bar is clear of it, and EMI keeps its
 * items out of the bar's row. A bar that is clear of the menu stays where it is.
 *
 * <p>The class works on plain numbers and needs nothing of the game or of EMI: its tests run without them.
 */
public final class SearchBarPlace {
    /** The width and height of one cell of EMI's panels. */
    static final int CELL = 18;
    /** The narrowest panel the bar moves under, in cells: below this a search can't be read as it is written. */
    static final int FEWEST_CELLS = 3;
    /** From the screen's foot up to the bar's top edge, as EMI sets it. */
    static final int FROM_FOOT = 21;

    /** A place for the bar: its left edge, its top edge and its width. */
    public record Place(int x, int y, int width) {
    }

    private SearchBarPlace() {
    }

    /**
     * The bar's new place, or {@code null} where it stays: it is clear of the menu, or no panel is wide enough to
     * take it.
     *
     * @param barX the bar's left edge, with {@code barY}, {@code barWidth} and {@code barHeight} its place now
     * @param menuX the menu's left edge, with {@code menuY}, {@code menuWidth} and {@code menuHeight} its picture
     * @param screenHeight the screen's height
     * @param panelX the left edge of the first cell of the panel that shows what is searched
     * @param panelCells that panel's width in cells, 0 when it has no room on this screen
     * @param leftPanel whether that panel is the left one: EMI's two buttons stand in the left corner of the foot,
     *     so the bar goes one row above them
     */
    public static Place clearOf(int barX, int barY, int barWidth, int barHeight, int menuX, int menuY, int menuWidth,
            int menuHeight, int screenHeight, int panelX, int panelCells, boolean leftPanel) {
        if (!over(barX, barY, barWidth, barHeight, menuX, menuY, menuWidth, menuHeight)
                || panelCells < FEWEST_CELLS) {
            return null;
        }
        Place place = new Place(panelX, screenHeight - FROM_FOOT - (leftPanel ? FROM_FOOT : 0), panelCells * CELL);
        return over(place.x(), place.y(), place.width(), barHeight, menuX, menuY, menuWidth, menuHeight)
                ? null : place;
    }

    /** Whether the bar, with the pixel of clear space EMI keeps around it, touches the menu's picture. */
    static boolean over(int barX, int barY, int barWidth, int barHeight, int menuX, int menuY, int menuWidth,
            int menuHeight) {
        if (barWidth <= 0 || barHeight <= 0 || menuWidth <= 0 || menuHeight <= 0) {
            return false;
        }
        return barX - 1 < menuX + menuWidth && menuX < barX + barWidth + 1
                && barY - 1 < menuY + menuHeight && menuY < barY + barHeight + 1;
    }
}
