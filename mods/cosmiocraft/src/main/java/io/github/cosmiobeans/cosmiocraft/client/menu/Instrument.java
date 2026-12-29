package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.List;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/**
 * A section of the pause menu's deck ({@link PauseFacts}). It names the size it needs, and is drawn in a place that
 * may be wider, narrower and higher, since the deck's sections are as wide and as high as each other.
 */
interface Instrument {
    int width(Font font);

    int height(Font font);

    /**
     * Draws the section at {@code x}, {@code y} in that size. Returns what the part under the mouse, at
     * {@code mouseX}, {@code mouseY}, is named, a line each; nothing where no part with a name is under it.
     */
    List<Component> draw(GuiGraphics graphics, Font font, int x, int y, int width, int height, int mouseX, int mouseY);
}
