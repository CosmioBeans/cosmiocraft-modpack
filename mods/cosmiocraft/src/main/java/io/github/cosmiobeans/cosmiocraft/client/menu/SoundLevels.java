package io.github.cosmiobeans.cosmiocraft.client.menu;

import net.minecraft.client.gui.GuiGraphics;

/**
 * The music player's row of bars, as a player of music has it: while a song plays each bar rises and falls by
 * itself, and while none does they all lie flat. The bars do not follow the sound; they show that it plays.
 */
final class SoundLevels {
    private static final int BAR = 2;
    private static final int STEP = BAR + 1;
    private static final int CAP = MenuLook.ACCENT_HOVER;

    private SoundLevels() {
    }

    /** Draws as many bars as {@code width} holds, standing on {@code bottom} and at most {@code height} high. */
    static void draw(GuiGraphics graphics, int x, int bottom, int width, int height, boolean playing, long millis) {
        for (int bar = 0; bar * STEP + BAR <= width; bar++) {
            int left = x + bar * STEP;
            if (!playing) {
                graphics.fill(left, bottom - 1, left + BAR, bottom, MenuLook.TEXT_DIM);
                continue;
            }
            int high = level(bar, millis, height);
            graphics.fill(left, bottom - high, left + BAR, bottom, MenuLook.ACCENT);
            graphics.fill(left, bottom - high, left + BAR, bottom - high + 1, CAP);
        }
    }

    /** How high a bar stands at a moment, from 1 to {@code height}: two slow waves, each bar at its own pace. */
    static int level(int bar, long millis, int height) {
        double quick = Math.sin(millis * (0.0040 + 0.0011 * (bar * 7 % 5)) + bar * 1.7);
        double slow = Math.sin(millis * 0.0019 + bar * 0.6);
        double share = (quick * 0.6 + slow * 0.4 + 1) / 2;
        return 1 + (int) Math.round(Math.max(0, Math.min(1, share)) * (height - 1));
    }
}
