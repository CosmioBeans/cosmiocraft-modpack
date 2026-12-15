package io.github.cosmiobeans.cosmiocraft.client;

/**
 * The size of an announcement's title on the screen. The game draws a title at 4 times its text size and a subtitle at
 * twice, whatever the window's width, so "Server stop in 10 seconds" ran past both edges of a small window.
 */
public final class TitleSize {
    /** Free space kept at each side, in the interface's own pixels. */
    static final int MARGIN = 8;

    private TitleSize() {
    }

    /**
     * The scale that fits a text in the window: the game's own where the text has room, a smaller one where it
     * doesn't, and never below the size of ordinary text.
     */
    public static float fit(float scale, int textWidth, int screenWidth) {
        int room = screenWidth - 2 * MARGIN;
        if (textWidth <= 0 || textWidth * scale <= room) {
            return scale;
        }
        return Math.max(Math.min(1.0F, scale), (float) room / textWidth);
    }
}
