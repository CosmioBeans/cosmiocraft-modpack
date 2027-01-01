package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.systems.RenderSystem;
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

    /**
     * Where the piece of a bar is that travels along it while the game can't tell how far it got: a quarter of the
     * bar wide, it comes in at the left, leaves at the right and starts over, one unit every ten milliseconds.
     *
     * @param millis the time, in milliseconds
     * @param width  the bar's width inside its edge, in units
     * @return where the piece starts and where it ends, both from 0 to {@code width}
     */
    public static int[] travelling(long millis, int width) {
        int piece = Math.max(1, width / 4);
        int start = (int) (millis / 10 % (width + piece)) - piece;
        return new int[] {Math.max(0, start), Math.min(width, start + piece)};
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

    /**
     * Cuts what is drawn from here to {@link #uncut} to that part of the window, in units. The game's own way to cut
     * counts in its GUI's units and would miss the edge by a part of one. Cuts don't nest.
     */
    public void cut(GuiGraphics graphics, int left, int top, int right, int bottom) {
        graphics.flush();
        int windowHeight = Minecraft.getInstance().getWindow().getHeight();
        RenderSystem.enableScissor(left * pixels, windowHeight - bottom * pixels, Math.max(0, right - left) * pixels,
                Math.max(0, bottom - top) * pixels);
    }

    /** Ends what {@link #cut} started. */
    public void uncut(GuiGraphics graphics) {
        graphics.flush();
        RenderSystem.disableScissor();
    }

    /** Ends what {@link #begin} started. */
    public void end(GuiGraphics graphics) {
        graphics.pose().popPose();
    }
}
