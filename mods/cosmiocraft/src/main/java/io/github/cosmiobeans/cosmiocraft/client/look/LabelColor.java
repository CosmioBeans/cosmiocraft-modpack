package io.github.cosmiobeans.cosmiocraft.client.look;

/**
 * The color of a window's text in the dark look. The game and its mods write on their light windows in dark colors,
 * nearly all of them in one dark gray. On the night sky such a color is lifted: a gray becomes the soft cream of the
 * pack's menus, and a dark color keeps its hue and is made as light as that cream. A color that is light enough
 * already stays as it is.
 */
public final class LabelColor {
    /** The cream of the menus' second text color, a step softer than their titles. */
    static final int CREAM = 0xD9D2C3;
    /** How light a color is, from 0 to 255, below which it is lifted, and the lightness it is lifted to. */
    private static final int DARK = 128;
    private static final int LIFTED = 200;
    private static final int GRAY = 24;

    private LabelColor() {
    }

    /** The color to draw with, for a color {@code 0xAARRGGBB} or {@code 0xRRGGBB}; the alpha is kept. */
    public static int lift(int color) {
        int r = color >> 16 & 0xFF;
        int g = color >> 8 & 0xFF;
        int b = color & 0xFF;
        int light = lightness(r, g, b);
        if (light >= DARK) {
            return color;
        }
        int lifted;
        if (Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b)) <= GRAY) {
            lifted = CREAM;
        } else {
            // Mixed with white until it is as light as the cream: the hue stays, the color stays readable as a color.
            int share = (LIFTED - light) * 256 / (255 - light);
            lifted = (r + (255 - r) * share / 256) << 16 | (g + (255 - g) * share / 256) << 8
                    | b + (255 - b) * share / 256;
        }
        return color & 0xFF000000 | lifted;
    }

    /** How light the eye takes a color to be, 0 to 255: green counts most, blue least. */
    private static int lightness(int r, int g, int b) {
        return (r * 299 + g * 587 + b * 114) / 1000;
    }
}
