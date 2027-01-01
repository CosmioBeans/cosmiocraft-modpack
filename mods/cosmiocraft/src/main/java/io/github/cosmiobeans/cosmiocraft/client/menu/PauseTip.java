package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.LoadingTips;
import java.util.List;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;

/**
 * The tip at the top of the pause menu: one of the tips the loading screens show ({@link LoadingTips}), in the middle
 * under the pack's name. Another one takes its place every {@link #SHOWN_NANOS}, never the one before; each fades in
 * and out. A menu keeps its tip through a change of the window's size.
 */
final class PauseTip {
    static final long SHOWN_NANOS = 14_000_000_000L;
    static final long FADE_NANOS = 400_000_000L;
    private static final int MAX_WIDTH = 340;
    private static final int MIN_WIDTH = 120;
    static final int SIDE = 24;
    /** Text fainter than this is left out: the game's font takes a color with next to no opacity for a solid one. */
    private static final int FAINTEST = 8;

    private Component tip;
    private long since;

    PauseTip() {
        next();
    }

    private void next() {
        Component text = LoadingTips.pick();
        tip = text == null ? null : Component.translatable("cosmiocraft.tip.label")
                .withStyle(style -> style.withColor(MenuLook.TEXT & 0xFFFFFF)).append(" ").append(text);
        since = System.nanoTime();
    }

    /** How solid a tip is drawn {@code age} into its time, from 0 to 255. */
    static int opacity(long age) {
        long edge = Math.min(age, SHOWN_NANOS - age);
        return (int) Math.max(0, Math.min(255, 255 * edge / FADE_NANOS));
    }

    /** Draws the tip in the middle of a window of that width, {@code side} units or more from each of its sides. */
    void draw(GuiGraphics graphics, Font font, int width, int top, int side) {
        if (System.nanoTime() - since >= SHOWN_NANOS) {
            next();
        }
        int opacity = opacity(System.nanoTime() - since);
        if (tip == null || opacity < FAINTEST || width < MIN_WIDTH + 2 * side) {
            return;
        }
        int color = opacity << 24 | MenuLook.TEXT_SOFT & 0xFFFFFF;
        List<FormattedCharSequence> lines = font.split(tip, Math.min(MAX_WIDTH, width - 2 * side));
        for (int row = 0; row < lines.size(); row++) {
            FormattedCharSequence line = lines.get(row);
            graphics.drawString(font, line, (width - font.width(line)) / 2, top + row * (font.lineHeight + 2), color, true);
        }
    }
}
