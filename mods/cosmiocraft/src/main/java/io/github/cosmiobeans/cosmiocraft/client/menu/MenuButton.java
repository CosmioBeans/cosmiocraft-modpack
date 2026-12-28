package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.function.Consumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.network.chat.Component;

/**
 * A button of the menus: a label on the band that gets a lighter cell under the mouse or the keyboard's focus
 * ({@link Style#PLAIN}), the green button that goes back to the game ({@link Style#GO}), a line of text that opens a
 * screen and is underlined under the mouse ({@link Style#TEXT}), or a small button beside a line of text over the
 * world, a cell in the band's color ({@link Style#SMALL}). Its size is set by the screen that lays it out.
 */
final class MenuButton extends AbstractButton {
    enum Style {
        PLAIN,
        GO,
        TEXT,
        SMALL
    }

    private final Style style;
    private final Consumer<MenuButton> action;

    MenuButton(Component label, Style style, Consumer<MenuButton> action) {
        super(0, 0, 0, 0, label);
        this.style = style;
        this.action = action;
    }

    @Override
    public void onPress() {
        action.accept(this);
    }

    @Override
    protected void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        Font font = Minecraft.getInstance().font;
        boolean lit = active && isHoveredOrFocused();
        int x = getX();
        int y = getY();
        int right = x + getWidth();
        int bottom = y + getHeight();
        switch (style) {
            case GO -> {
                graphics.fill(x, y, right, bottom - 2, lit ? MenuLook.ACCENT_HOVER : MenuLook.ACCENT);
                graphics.fill(x, bottom - 2, right, bottom, MenuLook.ACCENT_EDGE);
                centered(graphics, font, x, y, getWidth(), getHeight() - 2, MenuLook.INK);
            }
            case PLAIN -> {
                if (lit) {
                    graphics.fill(x, y, right, bottom, MenuLook.CELL_HOVER);
                }
                int color = !active ? MenuLook.TEXT_DIM & 0x80FFFFFF : lit ? MenuLook.TEXT : MenuLook.TEXT_SOFT;
                centered(graphics, font, x, y, getWidth(), getHeight(), color);
            }
            case SMALL -> {
                graphics.fill(x, y, right, bottom, lit ? MenuLook.CELL_HOVER : MenuLook.SIDE);
                centered(graphics, font, x, y, getWidth(), getHeight(), lit ? MenuLook.TEXT : MenuLook.TEXT_SOFT);
            }
            case TEXT -> {
                graphics.drawString(font, getMessage(), x, y, MenuLook.TEXT, true);
                if (lit) {
                    graphics.fill(x, y + font.lineHeight, x + font.width(getMessage()), y + font.lineHeight + 1,
                            MenuLook.TEXT);
                }
            }
        }
    }

    private void centered(GuiGraphics graphics, Font font, int x, int y, int width, int height, int color) {
        int textX = x + (width - font.width(getMessage()) + 1) / 2;
        int textY = y + (height - font.lineHeight) / 2 + 1;
        graphics.drawString(font, getMessage(), textX, textY, color, false);
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
        defaultButtonNarrationText(output);
    }
}
