package io.github.cosmiobeans.cosmiocraft.client.menu;

/**
 * The room in the row of buttons on a menu's band: beside each label, beside the green button's label, and after the
 * green button. The menus draw at the largest whole number of pixels a unit at which the row fits across the window
 * ({@link MenuSpace}), so in a language with long labels a row that keeps all of its room would make the whole menu
 * small. The room gives way first, down to {@link #LEAST} units beside a label, and only then the size.
 *
 * @param label the room on each side of a plain button's label
 * @param go    the room on each side of the green button's label
 * @param gap   the room between the green button and the next one
 */
record MenuRow(int label, int go, int gap) {
    /** The least room on each side of a plain button's label. */
    static final int LEAST = 5;
    /** Room left free at each end of the row. */
    static final int MARGIN = 8;

    /** The room where each label wants {@code wanted} units on its sides and gets {@code label}. */
    private static MenuRow of(int wanted, int label) {
        return new MenuRow(label, MenuLook.GO_PADDING * label / wanted, MenuLook.GO_GAP * label / wanted);
    }

    /** The width of a row: what never gives way, such as the labels, and the room of its buttons. */
    int width(int words, int plain, boolean green) {
        return words + 2 * label * plain + (green ? 2 * go + gap : 0);
    }

    /** The narrowest window, in units, that holds such a row. */
    static int narrowest(int wanted, int words, int plain, boolean green) {
        return of(wanted, Math.min(LEAST, wanted)).width(words, plain, green) + 2 * MARGIN;
    }

    /**
     * The most room a row can have in a window {@code units} wide.
     *
     * @param wanted the room each plain label has where there is enough of it
     * @param words  the width of what never gives way: the labels, and a picture in the row
     * @param plain  how many plain buttons there are
     * @param green  whether the row starts with the green button
     */
    static MenuRow fitting(int wanted, int words, int plain, boolean green, int units) {
        int label = wanted;
        while (label > LEAST && of(wanted, label).width(words, plain, green) + 2 * MARGIN > units) {
            label--;
        }
        return of(wanted, label);
    }
}
