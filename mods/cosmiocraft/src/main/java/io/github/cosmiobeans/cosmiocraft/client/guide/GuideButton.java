package io.github.cosmiobeans.cosmiocraft.client.guide;

import io.github.cosmiobeans.cosmiocraft.client.menu.Fade;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.network.chat.Component;

/** A button under a page of the Guide: green for what the page is for, blue for the rest. */
final class GuideButton extends AbstractButton {
    static final int HIGH = 16;
    private static final int PADDING = 7;
    private final boolean main;
    private final Runnable action;
    private final Fade fade = new Fade();

    GuideButton(Component label, boolean main, Runnable action) {
        super(0, 0, Minecraft.getInstance().font.width(label) + 2 * PADDING, HIGH, label);
        this.main = main;
        this.action = action;
    }

    @Override
    public void onPress() {
        action.run();
    }

    @Override
    protected void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        Font font = Minecraft.getInstance().font;
        float light = fade.step(isHoveredOrFocused());
        int x = getX();
        int y = getY();
        int right = x + getWidth();
        int bottom = y + getHeight();
        graphics.fill(x - 1, y - 1, right + 1, bottom + 1, isFocused() ? GuideLook.TITLE : GuideLook.OUTLINE);
        graphics.fill(x, y, right, bottom - 2, main ? Fade.mix(GuideLook.GREEN, GuideLook.GREEN_OVER, light)
                : Fade.mix(GuideLook.CHOSEN, GuideLook.BUTTON_OVER, light));
        graphics.fill(x, bottom - 2, right, bottom, main ? GuideLook.GREEN_EDGE : GuideLook.BUTTON_EDGE);
        graphics.drawString(font, getMessage(), x + PADDING, y + 3, main ? GuideLook.INK : GuideLook.TITLE, !main);
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
        defaultButtonNarrationText(output);
    }
}
