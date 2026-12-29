package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.Map;
import net.minecraft.client.gui.GuiGraphics;

/**
 * The sun and the moon of the pause menu's picture of the sky ({@link SkyScene}), each 9 by 9 units and square, as the
 * pack's skies have them: the moon in its phase and in the light of the night's event.
 */
final class SkyPictures {
    /** A picture's side. */
    static final int SIDE = 9;
    /** The sun's and the moon's square inside a picture: its side, and how far in from the picture's corner. */
    static final int BODY = 7;
    static final int BODY_IN = 1;

    static final int MOONLIGHT = 0xFFEEF2FF;
    static final int WARM = 0xFFFFC15E;
    private static final int MOON_DARK = 0xFF182B55;
    private static final int MOON_EDGE = 0xFF0D1730;
    /** The light of the moon in a night of Enhanced Celestials: a blood moon, a harvest moon, a blue moon. */
    private static final int BLOOD = 0xFFE2574C;
    private static final int HARVEST = 0xFFFFB347;
    private static final int BLUE = 0xFF7FB2FF;

    private static final String[] SUN_ROWS = {
        ".........",
        ".ooooooo.",
        ".oOOOOOo.",
        ".oOOOOOo.",
        ".oOOOOOo.",
        ".oOOOOOo.",
        ".oOOOOOo.",
        ".ooooooo.",
        "........."};

    static final PixelPicture SUN = new PixelPicture(Map.of('o', WARM, 'O', 0xFFFFE7A3), SUN_ROWS);
    /** The sun behind rain, snow or a storm's clouds, and the moon's light there. */
    static final PixelPicture VEILED_SUN = new PixelPicture(Map.of('o', 0xFFB9B29C, 'O', 0xFFD3CDB8), SUN_ROWS);
    static final int VEILED_MOONLIGHT = 0xFFA4AECB;

    private SkyPictures() {
    }

    /** The color of the moon's light in a night with that name of an event, and of any other night. */
    static int moonlight(String event) {
        return event.contains("blood") ? BLOOD : event.contains("harvest") ? HARVEST : event.contains("blue") ? BLUE
                : MOONLIGHT;
    }

    /**
     * Draws the moon in a phase of the game's count, a square whose lit columns {@link SkyFacts#lit} names, with the
     * picture's top left corner at {@code x}, {@code y}.
     */
    static void moon(GuiGraphics graphics, int x, int y, int phase, int light) {
        int left = x + BODY_IN;
        int top = y + BODY_IN;
        graphics.fill(left, top, left + BODY, top + BODY, MOON_EDGE);
        graphics.fill(left + 1, top + 1, left + BODY - 1, top + BODY - 1, MOON_DARK);
        SkyFacts.Lit lit = SkyFacts.lit(phase, BODY);
        if (lit.from() < lit.to()) {
            graphics.fill(left + lit.from(), top, left + lit.to(), top + BODY, light);
        }
    }
}
