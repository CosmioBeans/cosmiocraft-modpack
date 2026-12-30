package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/**
 * A line of the pause menu's deck, built from parts side by side in place of one sentence: words in two tones, a
 * value strong and what names it soft, and a part that is drawn, the server's meter. A line holds facts, a wider gap
 * between two of them than between a fact's parts; no comma joins them. A fact may have a name, which a menu shows
 * for the fact under the mouse. A state has no square in a color and no sign before it: its word tells it, and words
 * that warn are amber. A line beside the window's edge is {@link MenuWords}, which has words only.
 *
 * <p>A line is as high as a line of text with the menus' space under it. A part is placed by the top of the line's
 * text.
 */
final class MenuLine {
    /** Between two facts, and between the parts of one; the second is the width of a space in the game's font. */
    static final int FACT_GAP = 10;
    static final int PART_GAP = 4;

    /** Something a line draws: {@code top} is the top of the line's text. */
    interface Part {
        int width(Font font);

        void draw(GuiGraphics graphics, Font font, int x, int top);
    }

    private record Placed(Part part, int gapBefore, int fact) {
    }

    private final List<Placed> parts = new ArrayList<>();
    private final List<Component> names = new ArrayList<>();
    private boolean nextIsFact = true;

    /** The next part starts a fact. */
    MenuLine fact() {
        return fact(null);
    }

    /** The next part starts a fact with that name. */
    MenuLine fact(Component name) {
        names.add(name);
        nextIsFact = true;
        return this;
    }

    MenuLine strong(Component words) {
        return words(words, MenuLook.TEXT);
    }

    MenuLine soft(Component words) {
        return words(words, MenuLook.TEXT_SOFT);
    }

    /** Words that warn, in the menus' amber. */
    MenuLine warning(Component words) {
        return words(words, MenuLook.AMBER);
    }

    private MenuLine words(Component words, int color) {
        return part(new Part() {
            @Override
            public int width(Font font) {
                return font.width(words);
            }

            @Override
            public void draw(GuiGraphics graphics, Font font, int x, int top) {
                graphics.drawString(font, words, x, top, color, true);
            }
        });
    }

    MenuLine part(Part part) {
        if (names.isEmpty()) {
            names.add(null);
        }
        parts.add(new Placed(part, parts.isEmpty() ? 0 : nextIsFact ? FACT_GAP : PART_GAP, names.size() - 1));
        nextIsFact = false;
        return this;
    }

    boolean isEmpty() {
        return parts.isEmpty();
    }

    int width(Font font) {
        int width = 0;
        for (Placed placed : parts) {
            width += placed.gapBefore() + placed.part().width(font);
        }
        return width;
    }

    int height(Font font) {
        return font.lineHeight + 2;
    }

    /** How far under a line's own top its words begin. */
    private static final int WORDS_IN = 1;

    /** The top of the line's text in a line whose own top is {@code top}. */
    static int wordsTop(int top) {
        return top + WORDS_IN;
    }

    /**
     * The height of a line's capital letters and digits in a font whose lines are {@code lineHeight} high: the words
     * without the room over them and without what hangs under them.
     */
    static int capitals(int lineHeight) {
        return lineHeight - 2;
    }

    static int capitals(Font font) {
        return capitals(font.lineHeight);
    }

    /**
     * The top of a line whose capitals begin at {@code edge}: the first row of a section of the pause menu's deck,
     * which touches the section's top as the music player's cover does.
     */
    static int topFrom(int edge) {
        return edge - WORDS_IN;
    }

    /**
     * The top of a line whose words stand on {@code edge}: the last row of a section of the deck, on the section's
     * bottom as the music player's buttons are. A letter's tail hangs under the edge.
     */
    static int topOnto(int lineHeight, int edge) {
        return edge - capitals(lineHeight) - WORDS_IN;
    }

    /** Draws the line with its left end at {@code x} and its top at {@code top}. */
    void draw(GuiGraphics graphics, Font font, int x, int top) {
        int text = wordsTop(top);
        for (Placed placed : parts) {
            x += placed.gapBefore();
            placed.part().draw(graphics, font, x, text);
            x += placed.part().width(font);
        }
    }

    /** The name of the fact under the mouse in a line drawn at {@code x}, {@code top}; empty over none with a name. */
    Optional<Component> nameAt(Font font, int x, int top, int mouseX, int mouseY) {
        if (mouseY < top || mouseY >= top + height(font)) {
            return Optional.empty();
        }
        for (Placed placed : parts) {
            // A fact reaches from the middle of the gap before it to the middle of the gap after it.
            int from = x + placed.gapBefore() / 2;
            x += placed.gapBefore() + placed.part().width(font);
            if (mouseX >= from && mouseX < x + PART_GAP / 2 && names.get(placed.fact()) != null) {
                return Optional.of(names.get(placed.fact()));
            }
        }
        return Optional.empty();
    }
}
