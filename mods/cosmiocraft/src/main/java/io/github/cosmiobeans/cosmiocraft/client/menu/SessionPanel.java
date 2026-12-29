package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.List;
import java.util.Optional;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

/**
 * The pause menu's section of the visit: the world's name or the server's as its first line, with the players there
 * and the delay under the game's own bars; what was done in the visit, each number under the item that stands for it
 * and named under the mouse; on a server what it tells of itself, a line each; and as its last line how long the
 * visit has lasted, after a sandglass, and on the right the local time, after a clock's face.
 */
final class SessionPanel implements Instrument {
    /** One of the visit's numbers: the item that stands for it, what it is named, and the number as written. */
    record Deed(ItemStack item, Component name, Component value) {
    }

    private static final int WIDTH = 160;
    private static final int GAP = 2;
    private static final int ITEM = 16;

    private final Optional<MenuLine> where;
    private final List<Deed> deeds;
    private final List<MenuLine> told;
    private final MenuLine lasted;
    private final MenuLine local;

    SessionPanel(Optional<MenuLine> where, List<Deed> deeds, List<MenuLine> told, MenuLine lasted, MenuLine local) {
        this.where = where;
        this.deeds = deeds;
        this.told = told;
        this.lasted = lasted;
        this.local = local;
    }

    @Override
    public int width(Font font) {
        int width = Math.max(WIDTH, lasted.width(font) + MenuLine.FACT_GAP + local.width(font));
        if (where.isPresent()) {
            width = Math.max(width, where.get().width(font));
        }
        for (MenuLine line : told) {
            width = Math.max(width, line.width(font));
        }
        return width;
    }

    @Override
    public int height(Font font) {
        int line = font.lineHeight + 2;
        return (where.isPresent() ? line + GAP : 0) + (deeds.isEmpty() ? 0 : cell(font) + GAP) + told.size() * line + line;
    }

    /** The height of a number's cell: the item, and under it the number. */
    private static int cell(Font font) {
        return ITEM + 1 + font.lineHeight + 1;
    }

    @Override
    public List<Component> draw(GuiGraphics graphics, Font font, int x, int y, int width, int height, int mouseX,
            int mouseY) {
        Optional<Component> name = Optional.empty();
        int line = font.lineHeight + 2;
        int top = y;
        if (where.isPresent()) {
            where.get().draw(graphics, font, x, top);
            name = where.get().nameAt(font, x, top, mouseX, mouseY);
            top += line + GAP;
        }
        if (!deeds.isEmpty()) {
            // The first item stands at the section's left edge and the last number ends at its right one.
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
            top += cell(font) + GAP;
        }
        for (MenuLine tells : told) {
            tells.draw(graphics, font, x, top);
            Optional<Component> under = tells.nameAt(font, x, top, mouseX, mouseY);
            if (under.isPresent()) {
                name = under;
            }
            top += line;
        }
        int last = y + height - line;
        int localX = x + width - local.width(font);
        lasted.draw(graphics, font, x, last);
        local.draw(graphics, font, localX, last);
        Optional<Component> under = lasted.nameAt(font, x, last, mouseX, mouseY)
                .or(() -> local.nameAt(font, localX, last, mouseX, mouseY));
        Optional<Component> above = name;
        return under.or(() -> above).map(List::of).orElse(List.of());
    }
}
