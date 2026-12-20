package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.Window;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;

/**
 * The menus' own units. The window's height holds 360 of them, each a whole number of the window's pixels, whatever GUI
 * scale the player chose, so the menus keep their proportions on any window. A unit gets smaller when a row of the menu
 * wouldn't fit across the window. A screen lays out its parts in these units, draws them between {@link #begin} and
 * {@link #end}, and gives its parts the mouse's position in these units.
 */
public final class MenuSpace {
    /** Units in the height of the window. */
    public static final int UNITS_HIGH = 360;
    private int pixels = 1;
    private double factor = 1;
    private int width = 1;
    private int height = 1;

    /** Picks the unit for the current window: the largest that keeps {@code minWidth} units across it. */
    public void fit(Minecraft minecraft, int minWidth) {
        Window window = minecraft.getWindow();
        pixels = pixelsPerUnit(window.getWidth(), window.getHeight(), minWidth);
        factor = pixels / window.getGuiScale();
        width = Math.ceilDiv(window.getWidth(), pixels);
        height = Math.ceilDiv(window.getHeight(), pixels);
    }

    /** Window pixels in one unit, for a window {@code windowWidth} by {@code windowHeight} pixels. */
    public static int pixelsPerUnit(int windowWidth, int windowHeight, int minWidth) {
        int pixels = Math.max(1, windowHeight / UNITS_HIGH);
        while (pixels > 1 && windowWidth / pixels < minWidth) {
            pixels--;
        }
        return pixels;
    }

    /** Units across the window. */
    public int width() {
        return width;
    }

    /** Units down the window. */
    public int height() {
        return height;
    }

    /** A position in GUI coordinates, in units. */
    public double toUnits(double gui) {
        return gui / factor;
    }

    /** A mouse position in GUI coordinates, in whole units. */
    public int toUnits(int gui) {
        return (int) Math.floor(gui / factor);
    }

    /** Starts drawing in units. */
    public void begin(GuiGraphics graphics) {
        graphics.pose().pushPose();
        graphics.pose().scale((float) factor, (float) factor, 1);
    }

    /** Ends what {@link #begin} started. */
    public void end(GuiGraphics graphics) {
        graphics.pose().popPose();
    }
}
