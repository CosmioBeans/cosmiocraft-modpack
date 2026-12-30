package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.List;
import java.util.Optional;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

/**
 * The pause menu's section of the visit, in three rows like the place beside it and no more. The first names the
 * world or the server with the players there, and ends with the server's load as a bare meter, which the mouse
 * names. In the middle is what was done in the visit, each number under the item that stands for it and named under
 * the mouse. The last has the local time, and at its end the one thing the server tells last ({@link PauseFacts}):
 * its pack where it is not this game's, or what it has planned next.
 */
final class SessionPanel implements Instrument {
    /** One of the visit's numbers: the item that stands for it, what it is named, and the number as written. */
    record Deed(ItemStack item, Component name, Component value) {
    }

    private static final int WIDTH = 160;
    private static final int GAP = 2;
    private static final int ITEM = 16;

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
        return Math.max(WIDTH, Math.max(both(font, where, load), both(font, local, told)));
    }

    /** The width of a row with a line at each end. */
    private static int both(Font font, MenuLine left, MenuLine right) {
        return left.width(font) + (left.isEmpty() || right.isEmpty() ? 0 : MenuLine.FACT_GAP) + right.width(font);
    }

    @Override
    public int height(Font font) {
        int line = font.lineHeight + 2;
        return line + GAP + (deeds.isEmpty() ? 0 : cell(font) + GAP) + line;
    }

    /** The height of a number's cell: the item, and under it the number. */
    private static int cell(Font font) {
        return ITEM + 1 + font.lineHeight + 1;
    }

    @Override
    public List<Component> draw(GuiGraphics graphics, Font font, int x, int y, int width, int height, int mouseX,
            int mouseY) {
        int line = font.lineHeight + 2;
        int last = y + height - line;
        // Both rows are drawn, whichever of them the mouse is over.
        Optional<Component> first = row(graphics, font, where, load, x, y, width, mouseX, mouseY);
        Optional<Component> second = row(graphics, font, local, told, x, last, width, mouseX, mouseY);
        Optional<Component> name = first.or(() -> second);
        if (!deeds.isEmpty()) {
            // The numbers stand in the middle of the room between the two rows, in cells as wide as each other.
            int top = y + line + (last - y - line - cell(font) + 1) / 2;
            int wide = width / deeds.size();
            for (int index = 0; index < deeds.size(); index++) {
                Deed deed = deeds.get(index);
                int cellX = x + index * wide;
                graphics.renderItem(deed.item(), cellX + (wide - ITEM) / 2, top);
                graphics.drawString(font, deed.value(), cellX + (wide - font.width(deed.value()) + 1) / 2, top + ITEM + 1,
                        MenuLook.TEXT, true);
                if (mouseX >= cellX && mouseX < cellX + wide && mouseY >= top && mouseY < top + cell(font)) {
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
