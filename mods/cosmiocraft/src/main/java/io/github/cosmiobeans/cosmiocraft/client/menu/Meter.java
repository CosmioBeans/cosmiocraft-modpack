package io.github.cosmiobeans.cosmiocraft.client.menu;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;

/**
 * A meter in a line of the menus, as the game's bars are: a framed bar filled as far as a share says, green while
 * there is room, amber from {@link #TIGHT} and red from {@link #FULL}.
 */
final class Meter implements MenuLine.Part {
    static final int TIGHT = 70;
    static final int FULL = 90;
    private static final int LENGTH = 40;
    private static final int HEIGHT = 5;

    private final int percent;

    /** @param percent how full the meter is; more than 100 is drawn as full */
    Meter(int percent) {
        this.percent = Math.max(0, percent);
    }

    /** The units of a bar {@code length} long that a share fills: none for nothing, all of them from 100 percent. */
    static int filled(int percent, int length) {
        return percent <= 0 ? 0 : Math.max(1, Math.min(length, percent * length / 100));
    }

    static int color(int percent) {
        return percent >= FULL ? MenuLook.RED : percent >= TIGHT ? MenuLook.AMBER : MenuLook.ACCENT;
    }

    @Override
    public int width(Font font) {
        return LENGTH + 2;
    }

    @Override
    public void draw(GuiGraphics graphics, Font font, int x, int top) {
        // The bar stands in the height of the text's capital letters.
        graphics.fill(x, top, x + LENGTH + 2, top + HEIGHT + 2, MenuLook.INK);
        graphics.fill(x + 1, top + 1, x + 1 + LENGTH, top + 1 + HEIGHT, MenuLook.LINE);
        graphics.fill(x + 1, top + 1, x + 1 + filled(percent, LENGTH), top + 1 + HEIGHT, color(percent));
    }
}
