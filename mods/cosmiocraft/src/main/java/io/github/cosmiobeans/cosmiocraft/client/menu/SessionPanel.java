package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.List;
import java.util.Optional;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

/**
 * The pause menu's section of the visit, built like the place at the deck's other end: a row of words, a framed
 * strip as tall as the sky's picture and as wide as the section, and a row of words. The first row names the world
 * or the server with the players there, and ends with the server's load as a bare meter, which the mouse names. The
 * strip holds what was done in the visit, in cells as wide as each other with a line between them: each number
 * under the item that stands for it, named under the mouse. The last row has the local time, and at its end the one
 * thing the server tells last ({@link PauseFacts}): its pack where it is not this game's, or what it has planned
 * next. Nothing in the section stands loose: every part begins or ends at the section's edges, the first row's
 * capitals at its top and the last row's words on its bottom, with the strip in the middle of the room between.
 */
final class SessionPanel implements Instrument {
    /** One of the visit's numbers: the item that stands for it, what it is named, and the number as written. */
    record Deed(ItemStack item, Component name, Component value) {
    }

    private static final int WIDTH = 160;
    private static final int SPACE = SkyPanel.SPACE;
    private static final int ITEM = 16;
    /** The least room a number keeps to each side of its cell. */
    private static final int BESIDE = 3;

    private final MenuLine where;
    private final MenuLine load;
    private final List<Deed> deeds;
    private final MenuLine local;
    private final MenuLine told;

    /** A line the section has nothing for is empty. */
    SessionPanel(MenuLine where, MenuLine load, List<Deed> deeds, MenuLine local, MenuLine told) {
        this.where = where;
        this.load = load;
        this.deeds = deeds;
        this.local = local;
        this.told = told;
    }

    @Override
    public int width(Font font) {
        return Math.max(Math.max(WIDTH, strip(font)), Math.max(both(font, where, load), both(font, local, told)));
    }

    /** The width the strip needs for its widest number: the frame, the cells and the lines between them. */
    private int strip(Font font) {
        int widest = deeds.stream().mapToInt(deed -> font.width(deed.value())).max().orElse(0);
        return deeds.isEmpty() ? 0 : 2 + deeds.size() * (Math.max(ITEM, widest) + 2 * BESIDE) + deeds.size() - 1;
    }

    /**
     * Where a cell begins in a strip that is {@code inner} wide inside its frame and has {@code count} cells: cell
     * {@code index} runs from this to one before the next cell's, where the line between the two stands. The last
     * cell ends at the frame.
     */
    static int cellStart(int inner, int count, int index) {
        return index * (inner + 1) / count;
    }

    /** The width of a row with a line at each end. */
    private static int both(Font font, MenuLine left, MenuLine right) {
        return left.width(font) + (left.isEmpty() || right.isEmpty() ? 0 : MenuLine.FACT_GAP) + right.width(font);
    }

    @Override
    public int height(Font font) {
        int words = MenuLine.capitals(font);
        return words + SPACE + (deeds.isEmpty() ? 0 : high(font) + SPACE) + words;
    }

    /** The strip's height: the sky's picture's, which the item and the number under it fit into. */
    private static int high(Font font) {
        return Math.max(SkyScene.HEIGHT, 2 + content(font) + 2);
    }

    /** The height of what a cell holds: the item, and under it the number's digits. */
    private static int content(Font font) {
        return ITEM + 1 + font.lineHeight - 1;
    }

    @Override
    public List<Component> draw(GuiGraphics graphics, Font font, int x, int y, int width, int height, int mouseX,
            int mouseY) {
        int words = MenuLine.capitals(font);
        int last = MenuLine.topOnto(font.lineHeight, y + height);
        // Both rows are drawn, whichever of them the mouse is over.
        Optional<Component> first = row(graphics, font, where, load, x, MenuLine.topFrom(y), width, mouseX, mouseY);
        Optional<Component> second = row(graphics, font, local, told, x, last, width, mouseX, mouseY);
        Optional<Component> name = first.or(() -> second);
        if (!deeds.isEmpty()) {
            // The strip fills the room between the two rows, as the sky's picture does in its section.
            int top = y + words + SPACE;
            int bottom = y + height - words - SPACE;
            graphics.fill(x, top, x + width, bottom, MenuLook.LINE);
            graphics.fill(x + 1, top + 1, x + width - 1, bottom - 1, MenuLook.FIELD);
            int inner = width - 2;
            int itemTop = top + 1 + (bottom - top - 2 - content(font)) / 2;
            for (int index = 0; index < deeds.size(); index++) {
                Deed deed = deeds.get(index);
                int from = x + 1 + cellStart(inner, deeds.size(), index);
                int to = x + 1 + cellStart(inner, deeds.size(), index + 1) - 1;
                if (index < deeds.size() - 1) {
                    graphics.fill(to, top + 1, to + 1, bottom - 1, MenuLook.LINE);
                }
                graphics.renderItem(deed.item(), from + (to - from - ITEM) / 2, itemTop);
                graphics.drawString(font, deed.value(), from + (to - from - font.width(deed.value()) + 1) / 2,
                        itemTop + ITEM + 1, MenuLook.TEXT, true);
                if (mouseX >= from && mouseX < to && mouseY >= top && mouseY < bottom) {
                    name = Optional.of(deed.name());
                }
            }
        }
        return name.map(List::of).orElse(List.of());
    }

    /**
     * A row: one line from the section's left edge, and one that ends at its right edge where the row has room for
     * both. Returns the name of the fact under the mouse.
     */
    private static Optional<Component> row(GuiGraphics graphics, Font font, MenuLine left, MenuLine right, int x, int top,
            int width, int mouseX, int mouseY) {
        left.draw(graphics, font, x, top);
        Optional<Component> name = left.nameAt(font, x, top, mouseX, mouseY);
        if (right.isEmpty() || both(font, left, right) > width) {
            return name;
        }
        int rightX = x + width - right.width(font);
        right.draw(graphics, font, rightX, top);
        return name.or(() -> right.nameAt(font, rightX, top, mouseX, mouseY));
    }
}
