package io.github.cosmiobeans.cosmiocraft.client.look;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.IntPredicate;

/**
 * The pack's dark look for a window's picture: the night sky of the pack's icon under a rim of its grass.
 *
 * <p>The game and nearly every mod draw their windows in one set of grays: a light panel with a white edge at the top
 * and left and a dark one at the bottom and right, slots a step darker, a black outline. {@link #apply} gives each of
 * those grays its place in the icon's sky, darkest for the outline and lightest for the white edge, so a window keeps
 * its shape. Three things go beyond a plain change of colors:
 * <ul>
 * <li>the white edge along a window's top becomes a row of the icon's grass, and a few pixels of it hang into the
 * panel, as the grass hangs over the block's side;
 * <li>the panel itself gets the sky's texture: two close blues, and in a picture large enough to be a window a
 * sparse field of stars, the same for a picture every time;
 * <li>a drawing in the slots' gray that is no slot (an arrow, a flame's outline) turns light, so it shows on the dark
 * panel as it showed on the light one, and a small shape filled with white (the arrow that fills as a furnace
 * works) takes the cream of the pack's menus.
 * </ul>
 * A pixel with a clear color of its own (an item, a colored bar) is left as it is, one with a faint tint takes part
 * of the look, and a light drawing on nothing (a white arrow that fills, a frame that marks a slot) is not touched.
 *
 * <p>The class works on plain numbers, one {@code 0xAARRGGBB} per pixel, and needs nothing of the game: its tests
 * run without one. The colors are those of {@code tools/draw-brand.py}.
 */
public final class NightLook {
    /** A gray's lightness and its color in the look, darkest first: outline, slot edge, shadow, slot, panel, edge. */
    private static final int[][] RAMP = {
        {0, 0x04070E}, {55, 0x070C1A}, {85, 0x0A1226}, {139, 0x0C1630}, {198, 0x142347}, {225, 0x1D3465},
        {255, 0x2A477F},
    };
    private static final int[] GRASS = {0x1F7A49, 0x2A9A5C, 0x3FCB7E, 0x2A9A5C, 0x3FCB7E, 0x56D690};
    private static final int GRASS_DARK = 0x1F7A49;
    private static final int SKY_LIGHT = 0x182B55;
    private static final int SKY_DARK = 0x101D3C;
    private static final int STAR_DIM = 0x4A69A6;
    private static final int STAR = 0xC9D4F2;
    private static final int STAR_WARM = 0xD9A85A;
    private static final int INK = 0x5873AB;
    private static final int CREAM = 0xE6DFD0;

    /** The panel's gray, and how far a pixel may be from it. */
    private static final int PANEL = 198;
    private static final int PANEL_RANGE = 5;
    /** The grays of a slot's inside. */
    private static final int SLOT_LOW = 120;
    private static final int SLOT_HIGH = 160;
    /** A shape of the slots' gray with a square of this size in it is a slot or a field, not a drawing. */
    private static final int FIELD = 12;
    /** The side of a slot's inside, and how light a sign drawn in one is: so much of the ink over the slot. */
    private static final int SLOT_SIDE = 16;
    private static final int HINT = 150;
    /** A shape of white is filled, not an edge, with a square of this size in it; an edge is one or two pixels. */
    private static final int FILL = 3;
    /** A filled white shape larger than this in both directions is a light area of a window, not a drawing. */
    private static final int FILL_LIMIT = 32;
    /** A run of white at the top of a window is its edge from this length on; a button's is shorter. */
    private static final int RIM = 24;
    /** Stars are drawn in a picture at least this wide and high: smaller ones are tiles, and a star would repeat. */
    private static final int STARS_FROM = 96;
    /** The difference between a pixel's largest and smallest part up to which it is a gray, and from which a color. */
    private static final int GRAY = 14;
    /**
     * How strong a color may be, as a percentage of its strongest part, to count as a tinted gray that takes the look
     * in full, and from where on it is a color that stays. A cream page is a tinted gray; wood and brass are colors.
     */
    private static final int TINT = 17;
    private static final int COLOR = 24;
    /** The same for a blue-gray that fills {@link #AREA} pixels of a picture: the panels of mods such as Create. */
    private static final int COOL_TINT = 36;
    private static final int COOL_COLOR = 50;
    private static final int AREA = 300;
    /** The same for any color of a picture that is taken whole, and how much lighter such a color comes out. */
    /**
     * The colors of the game's own rows, lists and buttons: the tan of an enchanting table's rows, of a
     * stonecutter's and a loom's buttons and of an anvil's name field, with their edges, their dark and their
     * highlighted forms. Mods draw their rows with the same colors. They become fields of the sky in any picture,
     * as every tint does in a picture taken whole.
     */
    private static final Set<Integer> BUTTONS = Set.of(0xA09172, 0xE0CA9F, 0x544C3B, 0x51493A, 0x332E24, 0x6B614C,
            0x4E4737, 0x6D634D, 0xB688AE, 0xFAB9EF, 0x654C61);
    private static final int WHOLE_TINT = 40;
    private static final int WHOLE_COLOR = 55;
    private static final int RAISE = 70;
    /**
     * The same as {@link #RAMP} for the shades of a color that a mod draws a window in, in place of the game's
     * grays, by a shade's strongest part: the line around a slot, the inside of a slot or a field, the panel, the
     * ground of a button under the mouse, and the light edge. Such a window is darker than the game's, so its steps
     * are lower.
     */
    private static final int[][] OWN_RAMP = {
        {0, 0x04070E}, {86, 0x070C1A}, {105, 0x0C1630}, {188, 0x142347}, {204, 0x1D3465}, {230, 0x2A477F},
        {255, 0x2A477F},
    };
    /** How far, in degrees around the circle of colors, a color may be from a picture's own to be a shade of it. */
    private static final int OWN_HUE = 8;
    /** A shade is light enough to be the panel of its window from here on. */
    private static final int OWN_PANEL = 170;
    /** A picture with fewer pixels drawn than this is too small to be judged a window by its grays. */
    private static final int SMALLEST = 64;
    /** A gray darker than this is the line of a dark sign, in a picture no larger than {@link #SIGN_SIZE}. */
    private static final int SIGN = 110;
    private static final int SIGN_SIZE = 24;
    /**
     * A bar's grays and their colors, darkest first: the outline, the frame's dark line, the lines between its
     * slots, and its light line. A lighter gray is the frame's shine in one corner and takes the light line's
     * color, so the frame is the same from end to end.
     */
    private static final int[][] BAR = {
        {0, 0x04070E}, {93, 0x142347}, {126, 0x1D3465}, {147, 0x2A477F}, {255, 0x2A477F},
    };
    /** The same for a marker drawn over a bar, the frame around the slot in use: the stars' light. */
    private static final int[][] MARKER = {
        {0, 0x04070E}, {98, 0x5873AB}, {165, 0x8EA3CF}, {217, 0xC9D4F2}, {255, 0xC9D4F2},
    };
    /** A marker's grays are light from here on, and a bar's see-through inside is darker than {@link #SHADE}. */
    private static final int MARKER_LIGHT = 150;
    private static final int SHADE = 64;

    private NightLook() {
    }

    /** Changes the pixels of a picture, row by row from the top, {@code 0xAARRGGBB} each, to the look. */
    public static void apply(int[] pixels, int width, int height) {
        apply(pixels, width, height, false);
    }

    /**
     * Repaints a picture, as {@link #apply(int[], int, int)} does. With {@code whole}, its colors take the look as
     * well, each a step lighter than it is: in such a picture a colored part is a row or a button to press, like
     * the three rows of the enchanting table, and it comes out as a lighter field of the sky that stands out from
     * the panel as the colored one did. Only a strong color stays.
     */
    public static void apply(int[] pixels, int width, int height, boolean whole) {
        if (width <= 0 || height <= 0 || pixels.length < width * height || isLightDrawing(pixels, width, height)) {
            return;
        }
        if (isDarkDrawing(pixels, width, height)) {
            // A dark sign made for a light button: it turns light, as dark as it was.
            for (int i = 0; i < width * height; i++) {
                int pixel = pixels[i];
                if (alpha(pixel) != 0 && isGray(pixel) && lightness(pixel) < SIGN) {
                    pixels[i] = withAlpha(mix(CREAM, INK, lightness(pixel) * 256 / SIGN), pixel);
                }
            }
            return;
        }
        int[] source = Arrays.copyOf(pixels, width * height);
        Set<Integer> cool = coolPanels(source);
        boolean[] rim = topRim(source, width, height);
        boolean[] hints = new boolean[width * height];
        boolean[] drawing = shapes(source, width, height, false, hints);
        boolean[] filled = shapes(source, width, height, true, null);
        boolean stars = width >= STARS_FROM && height >= STARS_FROM;
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int i = y * width + x;
                int pixel = source[i];
                if (alpha(pixel) == 0) {
                    continue;
                }
                int color;
                if (rim[i]) {
                    color = GRASS[noise(x, y, 1) * GRASS.length >>> 16];
                } else if (!isGray(pixel)) {
                    boolean panel = cool.contains(pixel & 0xFFFFFF);
                    if ((whole || BUTTONS.contains(pixel & 0xFFFFFF)) && !panel) {
                        int light = Math.min(255, strongest(pixel) + RAISE);
                        color = mix(pixel, ramp(RAMP, light), share(pixel, WHOLE_TINT, WHOLE_COLOR));
                    } else if (panel) {
                        // A blue-gray is as light as its blue, or a panel of it would come out darker than its slots.
                        color = mix(pixel, ramp(RAMP, blue(pixel)), share(pixel, COOL_TINT, COOL_COLOR));
                    } else {
                        color = mix(pixel, ramp(RAMP, lightness(pixel)), share(pixel, TINT, COLOR));
                    }
                } else if (hints[i]) {
                    color = mix(ramp(RAMP, (SLOT_LOW + SLOT_HIGH) / 2), INK, HINT);
                } else if (drawing[i]) {
                    color = INK;
                } else if (filled[i]) {
                    color = CREAM;
                } else if (isPanel(pixel)) {
                    color = panel(x, y, stars, y > 0 && rim[i - width]);
                } else {
                    color = ramp(RAMP, lightness(pixel));
                }
                pixels[i] = withAlpha(color, pixel);
            }
        }
    }

    /**
     * Sets colors of a picture to others, for a mod that draws its windows in grays of its own
     * ({@link LookSettings#OWN_COLORS}). Every other color stays, and so does how clear a pixel is.
     *
     * @param pairs each color and, after it, the one it becomes
     */
    public static void recolor(int[] pixels, int[] pairs) {
        for (int i = 0; i < pixels.length; i++) {
            int pixel = pixels[i];
            if (alpha(pixel) == 0) {
                continue;
            }
            for (int at = 0; at + 1 < pairs.length; at += 2) {
                if ((pixel & 0xFFFFFF) == pairs[at]) {
                    pixels[i] = withAlpha(pairs[at + 1], pixel);
                    break;
                }
            }
        }
    }

    /**
     * Repaints a window that a mod draws in a color of its own in place of the game's grays, such as a workbench in
     * tan, and the parts drawn over it. The picture's own color is the one, no gray, that fills the most of it, and
     * its shades are the colors close to it around the circle of colors: the tans and browns of a tan window, not
     * the red of a tool's handle. Each shade takes its place in the sky by its strongest part ({@link #OWN_RAMP}),
     * so a light panel and its darker fields keep their order, and a button comes out the same in every picture.
     *
     * <p>In a picture large enough to be a window, the light shade that fills the most of it is the panel and gets
     * the sky's texture, the lighter edge along its top under the window's frame becomes the grass, and everything
     * else is repainted as {@link #apply(int[], int, int)} does. In a smaller picture, a button or a slot,
     * everything else stays: a gray there is a drawing on the button.
     */
    public static void own(int[] pixels, int width, int height) {
        if (width <= 0 || height <= 0 || pixels.length < width * height) {
            return;
        }
        int[] source = Arrays.copyOf(pixels, width * height);
        Map<Integer, Integer> counts = new HashMap<>();
        for (int pixel : source) {
            if (alpha(pixel) > 200 && !isGray(pixel)) {
                counts.merge(pixel & 0xFFFFFF, 1, Integer::sum);
            }
        }
        boolean window = width >= STARS_FROM && height >= STARS_FROM;
        if (window) {
            apply(pixels, width, height, false);
        }
        int own = widest(counts, color -> true);
        if (own < 0) {
            return;
        }
        float hue = hue(own);
        int panel = window ? widest(counts, color -> isShade(color, hue) && strongest(color) >= OWN_PANEL) : -1;
        boolean[] rim = panel < 0 ? new boolean[width * height] : ownRim(source, width, height, hue, panel);
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int i = y * width + x;
                int pixel = source[i];
                if (alpha(pixel) == 0 || !isShade(pixel, hue)) {
                    continue;
                }
                int color;
                if (rim[i]) {
                    color = GRASS[noise(x, y, 1) * GRASS.length >>> 16];
                } else if ((pixel & 0xFFFFFF) == panel) {
                    color = panel(x, y, true, y > 0 && rim[i - width]);
                } else {
                    color = ramp(OWN_RAMP, strongest(pixel));
                }
                pixels[i] = withAlpha(color, pixel);
            }
        }
    }

    /**
     * The light edge along the top of a window in a color of its own: runs of shades lighter than the panel,
     * {@link #RIM} pixels or longer, in the row right under the window's frame, which is drawn in other colors, and
     * in the row under that.
     */
    private static boolean[] ownRim(int[] source, int width, int height, float hue, int panel) {
        boolean[] rim = new boolean[width * height];
        for (int row = 0; row < 2; row++) {
            boolean[] found = new boolean[width * height];
            for (int y = 1; y < height; y++) {
                int start = -1;
                for (int x = 0; x <= width; x++) {
                    int i = y * width + x;
                    boolean fits = x < width && !rim[i] && isShade(source[i], hue) && alpha(source[i]) > 200
                            && strongest(source[i]) > strongest(panel);
                    if (fits) {
                        int above = source[i - width];
                        fits = row == 0 ? alpha(above) > 200 && !isShade(above, hue) : rim[i - width];
                    }
                    if (fits && start < 0) {
                        start = x;
                    } else if (!fits && start >= 0) {
                        if (x - start >= RIM) {
                            Arrays.fill(found, y * width + start, y * width + x, true);
                        }
                        start = -1;
                    }
                }
            }
            for (int i = 0; i < found.length; i++) {
                rim[i] |= found[i];
            }
        }
        return rim;
    }

    /** The color that the most pixels have among those that fit, the lower number of two as wide; -1 for none. */
    private static int widest(Map<Integer, Integer> counts, IntPredicate fits) {
        int widest = -1;
        int most = 0;
        for (Map.Entry<Integer, Integer> entry : counts.entrySet()) {
            int color = entry.getKey();
            int count = entry.getValue();
            if (fits.test(color) && (count > most || count == most && color < widest)) {
                widest = color;
                most = count;
            }
        }
        return widest;
    }

    /** Whether a color is no gray and close to a place on the circle of colors. */
    private static boolean isShade(int pixel, float hue) {
        if (isGray(pixel)) {
            return false;
        }
        float apart = Math.abs(hue(pixel) - hue);
        return Math.min(apart, 360 - apart) <= OWN_HUE;
    }

    /** A color's place on the circle of colors in degrees, from red at 0 over green at 120 to blue at 240. */
    private static float hue(int pixel) {
        int r = red(pixel);
        int g = green(pixel);
        int b = blue(pixel);
        int spread = spread(pixel);
        if (spread == 0) {
            return 0;
        }
        int most = strongest(pixel);
        float sixth = most == r ? (float) (g - b) / spread : most == g ? 2 + (float) (b - r) / spread
                : 4 + (float) (r - g) / spread;
        return (sixth * 60 + 360) % 360;
    }

    /**
     * Repaints a bar the game draws over the world: the row of nine slots at the foot of the screen, the slot of
     * the other hand beside it, and the frame around the slot in use. Its frame is a band of grays that differ a
     * little from pixel to pixel, and {@link #apply(int[], int, int, boolean)} would read some of them as a drawing
     * and the rest as a slot's edge, which leaves the frame in pieces. Here every gray takes one of the sky's blues
     * by its lightness alone, so the frame is the same from the first slot to the last, and the dark, see-through
     * inside takes the sky's darkest. A marker, the frame around the slot in use, takes the stars' light.
     */
    public static void bar(int[] pixels, int width, int height) {
        if (width <= 0 || height <= 0 || pixels.length < width * height) {
            return;
        }
        int[][] colors = isMarker(pixels, width, height) ? MARKER : BAR;
        for (int i = 0; i < width * height; i++) {
            int pixel = pixels[i];
            if (alpha(pixel) == 0) {
                continue;
            }
            int color;
            if (alpha(pixel) <= 200 && strongest(pixel) < SHADE) {
                // The game's own inside is a dark olive. It is too dark to show on gray, and shows beside blue.
                color = ramp(RAMP, strongest(pixel));
            } else {
                color = mix(pixel, ramp(colors, lightness(pixel)), share(pixel, TINT, COLOR));
            }
            pixels[i] = withAlpha(color, pixel);
        }
    }

    /**
     * Whether a bar's picture is a marker: a quarter or more of it is clear, and half or more of what is drawn in
     * it, the outline aside, is light.
     */
    private static boolean isMarker(int[] pixels, int width, int height) {
        int clear = 0;
        int drawn = 0;
        int light = 0;
        for (int i = 0; i < width * height; i++) {
            int pixel = pixels[i];
            if (alpha(pixel) < 40) {
                clear++;
            } else if (alpha(pixel) > 200 && strongest(pixel) > 24) {
                drawn++;
                if (lightness(pixel) >= MARKER_LIGHT) {
                    light++;
                }
            }
        }
        return clear * 4 >= width * height && drawn > 0 && light * 2 >= drawn;
    }

    /** One pixel of the panel: the sky's two blues, a star now and then, and grass that hangs from the rim. */
    private static int panel(int x, int y, boolean stars, boolean underRim) {
        if (underRim && noise(x, y, 2) < 0.3 * 65536) {
            return GRASS_DARK;
        }
        int n = noise(x, y, 0);
        if (stars && n < 0.0016 * 65536) {
            return noise(x, y, 3) < 0.25 * 65536 ? STAR_WARM : STAR;
        }
        if (stars && n < 0.007 * 65536) {
            return STAR_DIM;
        }
        if (n < 0.13 * 65536) {
            return SKY_LIGHT;
        }
        return n < 0.22 * 65536 ? SKY_DARK : ramp(RAMP, PANEL);
    }

    /**
     * Whether the picture holds a window of the game's kind: {@link #AREA} pixels of the panels' gray, or a quarter
     * of it in the panels' and the slots' grays. A mod's sheet of signs, and a picture in colors of its own, do not.
     */
    public static boolean isWindow(int[] pixels, int width, int height) {
        int opaque = 0;
        int panel = 0;
        int slot = 0;
        for (int i = 0; i < Math.min(pixels.length, width * height); i++) {
            int pixel = pixels[i];
            if (alpha(pixel) <= 200) {
                continue;
            }
            opaque++;
            if (isPanel(pixel) && isGray(pixel)) {
                panel++;
            } else if (isSlotGray(pixel)) {
                slot++;
            }
        }
        return panel >= AREA || opaque >= SMALLEST && (panel + slot) * 4 >= opaque;
    }

    /**
     * Whether the picture is a dark sign on nothing: no larger than a button, a fifth or more of it clear, and four
     * fifths or more of the rest a dark gray. Such a picture is the sign on a light button.
     */
    private static boolean isDarkDrawing(int[] pixels, int width, int height) {
        if (width > SIGN_SIZE || height > SIGN_SIZE) {
            return false;
        }
        int clear = 0;
        int dark = 0;
        for (int i = 0; i < width * height; i++) {
            int pixel = pixels[i];
            if (alpha(pixel) < 40) {
                clear++;
            } else if (isGray(pixel) && lightness(pixel) < SIGN) {
                dark++;
            }
        }
        int drawn = width * height - clear;
        return clear * 5 >= width * height && drawn > 0 && dark * 5 >= drawn * 4;
    }

    /**
     * Whether the picture is a light drawing on nothing: a quarter or more of it is clear, and half or more of its
     * grays are near white. Such a picture is drawn over a window to mark or fill something, and stays as it is.
     */
    private static boolean isLightDrawing(int[] pixels, int width, int height) {
        int clear = 0;
        int grays = 0;
        int light = 0;
        for (int i = 0; i < width * height; i++) {
            int pixel = pixels[i];
            if (alpha(pixel) < 40) {
                clear++;
            } else if (isGray(pixel)) {
                grays++;
                if (lightness(pixel) >= 230) {
                    light++;
                }
            }
        }
        return clear * 4 >= width * height && grays > 0 && light * 2 >= grays;
    }

    /**
     * The white edge along a window's top: runs of white, {@link #RIM} pixels or longer, in the one or two rows
     * right under the outline, where the outline has nothing above it.
     */
    private static boolean[] topRim(int[] source, int width, int height) {
        boolean[] rim = new boolean[width * height];
        for (int y = 0; y < height; y++) {
            int x = 0;
            while (x < width) {
                if (!isRimPixel(source, width, height, x, y)) {
                    x++;
                    continue;
                }
                int start = x;
                while (x < width && isRimPixel(source, width, height, x, y)) {
                    x++;
                }
                if (x - start >= RIM) {
                    Arrays.fill(rim, y * width + start, y * width + x, true);
                }
            }
        }
        return rim;
    }

    private static boolean isRimPixel(int[] source, int width, int height, int x, int y) {
        return isWhite(source, width, height, x, y) && (isEdge(source, width, height, x, y - 1)
                || isWhite(source, width, height, x, y - 1) && isEdge(source, width, height, x, y - 2));
    }

    private static boolean isWhite(int[] source, int width, int height, int x, int y) {
        int pixel = at(source, width, height, x, y);
        return alpha(pixel) > 200 && Math.min(red(pixel), Math.min(green(pixel), blue(pixel))) >= 245;
    }

    /** The window's outline with nothing above it, or nothing at all. */
    private static boolean isEdge(int[] source, int width, int height, int x, int y) {
        int pixel = at(source, width, height, x, y);
        if (alpha(pixel) < 40) {
            return true;
        }
        boolean outline = Math.max(red(pixel), Math.max(green(pixel), blue(pixel))) <= 24;
        return outline && alpha(at(source, width, height, x, y - 1)) < 40;
    }

    /**
     * The pixels of the drawings in a picture, of one of two kinds.
     *
     * <p>In the slots' gray ({@code white} false): a shape of that gray that neither holds a square of
     * {@link #FIELD} pixels nor fills nine tenths of the box around it. A slot, a list's ground and a bar's track are
     * such squares or boxes, and stay dark. So does a slot with a sign drawn in it, such as a brewing stand's slot
     * for blaze powder: the gray is cut up by the sign, but its box is a slot's inside, {@link #SLOT_SIDE} pixels
     * each way or a pixel or two more where a pipe leaves it, under and beside a slot's dark edges, or the picture is
     * nothing but a slot's inside (a loom's signs for banner, dye and pattern). The sign's darker grays are marked in
     * {@code hints}, to be drawn light on the dark slot.
     *
     * <p>In white ({@code white} true): a shape of white that holds a square of {@link #FILL} pixels, so it is no
     * edge, and is no larger than {@link #FILL_LIMIT} in one direction, so it is no light area of a window.
     */
    private static boolean[] shapes(int[] source, int width, int height, boolean white, boolean[] hints) {
        // The side of the largest square of the shapes' color that ends at each pixel.
        int[] square = new int[width * height];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int i = y * width + x;
                if (white ? isWhite(source, width, height, x, y) : isSlotGray(source[i])) {
                    square[i] = x > 0 && y > 0
                            ? 1 + Math.min(square[i - 1], Math.min(square[i - width], square[i - width - 1])) : 1;
                }
            }
        }
        boolean[] drawing = new boolean[width * height];
        List<int[]> slots = new ArrayList<>();
        boolean[] seen = new boolean[width * height];
        int[] shape = new int[width * height];
        for (int first = 0; first < square.length; first++) {
            if (square[first] == 0 || seen[first]) {
                continue;
            }
            int count = 0;
            int done = 0;
            shape[count++] = first;
            seen[first] = true;
            int largest = 0;
            int left = width;
            int right = 0;
            int top = height;
            int bottom = 0;
            while (done < count) {
                int i = shape[done++];
                int x = i % width;
                int y = i / width;
                largest = Math.max(largest, square[i]);
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
                if (x > 0 && square[i - 1] != 0 && !seen[i - 1]) {
                    seen[i - 1] = true;
                    shape[count++] = i - 1;
                }
                if (x < width - 1 && square[i + 1] != 0 && !seen[i + 1]) {
                    seen[i + 1] = true;
                    shape[count++] = i + 1;
                }
                if (y > 0 && square[i - width] != 0 && !seen[i - width]) {
                    seen[i - width] = true;
                    shape[count++] = i - width;
                }
                if (y < height - 1 && square[i + width] != 0 && !seen[i + width]) {
                    seen[i + width] = true;
                    shape[count++] = i + width;
                }
            }
            int boxWidth = right - left + 1;
            int boxHeight = bottom - top + 1;
            boolean is = white ? largest >= FILL && Math.min(boxWidth, boxHeight) <= FILL_LIMIT
                    : largest < FIELD && count * 10 < boxWidth * boxHeight * 9;
            if (is && !white && boxWidth >= SLOT_SIDE && boxWidth <= SLOT_SIDE + 2 && boxHeight >= SLOT_SIDE
                    && boxHeight <= SLOT_SIDE + 2 && count * 2 >= SLOT_SIDE * SLOT_SIDE
                    && (isFramed(source, width, height, left, top) || width == SLOT_SIDE && height == SLOT_SIDE)) {
                slots.add(new int[] {left, top});
                is = false;
            }
            if (is) {
                for (int k = 0; k < count; k++) {
                    drawing[shape[k]] = true;
                }
            }
        }
        // Inside a slot with a sign in it nothing is a drawing of its own, and the sign's grays are the hint.
        for (int[] slot : slots) {
            for (int y = slot[1]; y < slot[1] + SLOT_SIDE; y++) {
                for (int x = slot[0]; x < slot[0] + SLOT_SIDE; x++) {
                    int i = y * width + x;
                    int pixel = source[i];
                    drawing[i] = false;
                    hints[i] = alpha(pixel) > 200 && isGray(pixel) && lightness(pixel) < SLOT_LOW;
                }
            }
        }
        return drawing;
    }

    /** Whether a slot's dark edges lie above and to the left of the square that starts at a place. */
    private static boolean isFramed(int[] source, int width, int height, int left, int top) {
        if (left == 0 || top == 0 || left + SLOT_SIDE > width || top + SLOT_SIDE > height) {
            return false;
        }
        int above = 0;
        int beside = 0;
        for (int k = 0; k < SLOT_SIDE; k++) {
            above += isDarkEdge(source[(top - 1) * width + left + k]) ? 1 : 0;
            beside += isDarkEdge(source[(top + k) * width + left - 1]) ? 1 : 0;
        }
        return above >= SLOT_SIDE - 4 && beside >= SLOT_SIDE - 4;
    }

    private static boolean isDarkEdge(int pixel) {
        return alpha(pixel) > 200 && isGray(pixel) && lightness(pixel) < 80;
    }

    private static boolean isSlotGray(int pixel) {
        int light = lightness(pixel);
        return alpha(pixel) > 200 && isGray(pixel) && light >= SLOT_LOW && light <= SLOT_HIGH;
    }

    private static boolean isPanel(int pixel) {
        return alpha(pixel) > 200 && Math.abs(lightness(pixel) - PANEL) <= PANEL_RANGE;
    }

    private static boolean isGray(int pixel) {
        return spread(pixel) <= GRAY;
    }

    /** How much of the look a pixel takes, 0 to 256: all of it for a gray, none for a clear color. */
    private static int share(int pixel, int tint, int color) {
        int strength = spread(pixel) * 100 / Math.max(strongest(pixel), 1);
        return strength <= tint ? 256 : strength >= color ? 0 : (color - strength) * 256 / (color - tint);
    }

    private static int strongest(int pixel) {
        return Math.max(red(pixel), Math.max(green(pixel), blue(pixel)));
    }

    /** The blue-grays of a picture that fill {@link #AREA} pixels or more of it. */
    private static Set<Integer> coolPanels(int[] source) {
        Map<Integer, Integer> counts = new HashMap<>();
        for (int pixel : source) {
            if (alpha(pixel) > 200 && !isGray(pixel) && blue(pixel) >= green(pixel) && green(pixel) + 8 >= red(pixel)) {
                counts.merge(pixel & 0xFFFFFF, 1, Integer::sum);
            }
        }
        Set<Integer> panels = new HashSet<>();
        counts.forEach((color, count) -> {
            if (count >= AREA) {
                panels.add(color);
            }
        });
        return panels;
    }

    private static int spread(int pixel) {
        int r = red(pixel);
        int g = green(pixel);
        int b = blue(pixel);
        return Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b));
    }

    private static int lightness(int pixel) {
        return (red(pixel) + green(pixel) + blue(pixel)) / 3;
    }

    private static int ramp(int[][] ramp, int lightness) {
        for (int i = 1; i < ramp.length; i++) {
            if (lightness <= ramp[i][0]) {
                int span = ramp[i][0] - ramp[i - 1][0];
                return mix(ramp[i - 1][1], ramp[i][1], (lightness - ramp[i - 1][0]) * 256 / span);
            }
        }
        return ramp[ramp.length - 1][1];
    }

    /** A color between two, {@code share} of 256 parts of the second. */
    private static int mix(int from, int to, int share) {
        int r = red(from) + (red(to) - red(from)) * share / 256;
        int g = green(from) + (green(to) - green(from)) * share / 256;
        int b = blue(from) + (blue(to) - blue(from)) * share / 256;
        return r << 16 | g << 8 | b;
    }

    /** A number from 0 to 65535 that is the same for a place every time, and looks random from place to place. */
    static int noise(int x, int y, int salt) {
        int n = x * 374761393 + y * 668265263 + salt * 0x7FFFFFFF;
        n = (n ^ n >>> 13) * 1274126177;
        return (n ^ n >>> 16) & 0xFFFF;
    }

    private static int at(int[] source, int width, int height, int x, int y) {
        return x >= 0 && y >= 0 && x < width && y < height ? source[y * width + x] : 0;
    }

    private static int withAlpha(int color, int pixel) {
        return pixel & 0xFF000000 | color & 0xFFFFFF;
    }

    private static int alpha(int pixel) {
        return pixel >>> 24;
    }

    private static int red(int pixel) {
        return pixel >> 16 & 0xFF;
    }

    private static int green(int pixel) {
        return pixel >> 8 & 0xFF;
    }

    private static int blue(int pixel) {
        return pixel & 0xFF;
    }
}
