package io.github.cosmiobeans.cosmiocraft.client.menu;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/**
 * A line of words beside the window's edge: the main menu's versions, its song and the game to go back to. It is
 * words in the menus' two tones and nothing else. A picture, a sign or a square in a color has no place in a corner,
 * so this class has none to give; the drawn parts of {@link MenuLine} belong to the pause menu's deck. Facts stand
 * side by side, a wider gap between two of them than between the words of one.
 */
final class MenuWords {
    private final MenuLine line = new MenuLine();

    /** The next words start a fact. */
    MenuWords fact() {
        line.fact();
        return this;
    }

    MenuWords strong(Component words) {
        line.strong(words);
        return this;
    }

    MenuWords soft(Component words) {
        line.soft(words);
        return this;
    }

    int width(Font font) {
        return line.width(font);
    }

    /** Draws the line with its left end at {@code x} and its top at {@code top}. */
    void draw(GuiGraphics graphics, Font font, int x, int top) {
        line.draw(graphics, font, x, top);
    }
}
