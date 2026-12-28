package io.github.cosmiobeans.cosmiocraft.client.look;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import org.junit.jupiter.api.Test;

/**
 * The repainting of a window's picture: its grays become the night sky, its top edge grass, its colors stay, and
 * what is drawn over a window stays readable on it.
 */
class NightLookTest {
    private static final int PANEL = 0xFFC6C6C6;
    private static final int SLOT = 0xFF8B8B8B;
    private static final int WHITE = 0xFFFFFFFF;
    private static final int BLACK = 0xFF000000;
    private static final int SIZE = 100;

    /** A window as the game draws them: a black line around it, a white edge at its top, the panel's gray inside. */
    private static int[] window() {
        int[] pixels = new int[SIZE * SIZE];
        for (int y = 0; y < SIZE; y++) {
            for (int x = 0; x < SIZE; x++) {
                boolean line = x == 0 || y == 0 || x == SIZE - 1 || y == SIZE - 1;
                pixels[y * SIZE + x] = line ? BLACK : y == 1 ? WHITE : PANEL;
            }
        }
        return pixels;
    }

    private static int light(int pixel) {
        return ((pixel >> 16 & 0xFF) + (pixel >> 8 & 0xFF) + (pixel & 0xFF)) / 3;
    }

    /**
     * A bar as the game draws its hotbar: a black line around it, a frame of grays that differ a little from pixel
     * to pixel (a light line, a dark line beside it, and the lines between the slots), and inside the frame the
     * dark, see-through olive of each slot. Some of the frame's grays are the grays of a window's slots.
     */
    private static int[] bar(int width, int height) {
        int[] pixels = new int[width * height];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                boolean line = x == 0 || y == 0 || x == width - 1 || y == height - 1;
                boolean frame = x <= 2 || y <= 2 || x >= width - 3 || y >= height - 3 || x % 20 <= 2;
                int gray = (y == 1 || x == 1 ? 0x93 : y == 2 || x % 20 == 1 ? 0x5D : 0x7E)
                        + NightLook.noise(x, y, 9) % 9 - 4;
                pixels[y * width + x] = line ? BLACK : frame ? 0xFF000000 | gray * 0x010101 : 0xBA272505;
            }
        }
        return pixels;
    }

    @Test
    void aBarsFrameIsTheSameFromEndToEnd() {
        int width = 182;
        int height = 22;
        int[] pixels = bar(width, height);
        NightLook.bar(pixels, width, height);
        // The frame's light line along the top: one blue from the first slot to the last.
        int first = pixels[width + 5];
        for (int x = 2; x < width - 2; x++) {
            int pixel = pixels[width + x];
            assertEquals(0xFF, pixel >>> 24, "opaque at " + x);
            assertTrue((pixel & 0xFF) > (pixel >> 16 & 0xFF), "blue at " + x);
            assertTrue(Math.abs(light(pixel) - light(first)) <= 6, "even at " + x);
        }
        // The lines between the slots: the same at every slot.
        for (int slot = 1; slot < 9; slot++) {
            assertTrue(Math.abs(light(pixels[10 * width + slot * 20 + 1]) - light(pixels[10 * width + 21])) <= 8,
                    "line of slot " + slot);
        }
        // No piece of the frame is read as a drawing and painted in its ink: nothing is lighter than the light line.
        for (int i = 0; i < width * height; i++) {
            assertTrue(light(pixels[i]) <= light(0x2A477F) + 1, "at " + i % width + "," + i / width);
        }
        // A slot's inside stays see-through and gives up its olive for the sky's darkest.
        int inside = pixels[10 * width + 10];
        assertEquals(0xBA, inside >>> 24);
        assertTrue((inside & 0xFF) >= (inside >> 16 & 0xFF) && light(inside) < 24, Integer.toHexString(inside));
        assertEquals(0xFF04070E, pixels[0]);
    }

    @Test
    void theFrameAroundTheSlotInUseTakesTheStarsLight() {
        // The game's frame: 24 by 23, a light ring of faintly green grays around nothing.
        int width = 24;
        int height = 23;
        int[] pixels = new int[width * height];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int ring = Math.min(Math.min(x, y), Math.min(width - 1 - x, height - 1 - y));
                pixels[y * width + x] = ring == 0 ? BLACK : ring == 1 ? 0xFFD5E8D0 : ring == 2 ? 0xFFA1B29D
                        : ring == 3 ? 0xFF5F6D5C : 0;
            }
        }
        NightLook.bar(pixels, width, height);
        assertEquals(0xFFC9D4F2, pixels[width + 5]);
        int middle = pixels[2 * width + 5];
        int inner = pixels[3 * width + 5];
        assertTrue(light(middle) < light(pixels[width + 5]) && light(inner) < light(middle));
        assertTrue((inner & 0xFF) > (inner >> 16 & 0xFF), "blue " + Integer.toHexString(inner));
        assertEquals(0, pixels[10 * width + 10]);
    }

    @Test
    void aPanelBecomesTheNightSky() {
        int[] pixels = window();
        NightLook.apply(pixels, SIZE, SIZE);
        int stars = 0;
        for (int y = 3; y < SIZE - 1; y++) {
            for (int x = 1; x < SIZE - 1; x++) {
                int pixel = pixels[y * SIZE + x];
                assertEquals(0xFF, pixel >>> 24, "opaque at " + x + "," + y);
                if (light(pixel) > 80) {
                    stars++;
                } else {
                    assertTrue((pixel & 0xFF) > (pixel >> 16 & 0xFF), "blue at " + x + "," + y);
                }
            }
        }
        assertTrue(stars > 0 && stars < 200, stars + " stars");
    }

    @Test
    void theTopEdgeBecomesGrass() {
        int[] pixels = window();
        NightLook.apply(pixels, SIZE, SIZE);
        for (int x = 1; x < SIZE - 1; x++) {
            int pixel = pixels[SIZE + x];
            assertTrue((pixel >> 8 & 0xFF) > (pixel >> 16 & 0xFF) && (pixel >> 8 & 0xFF) > (pixel & 0xFF), "at " + x);
        }
    }

    @Test
    void theSamePictureComesOutTheSameEveryTime() {
        int[] first = window();
        int[] second = window();
        NightLook.apply(first, SIZE, SIZE);
        NightLook.apply(second, SIZE, SIZE);
        assertArrayEquals(first, second);
    }

    @Test
    void colorsAndClearPixelsStay() {
        int[] pixels = window();
        pixels[50 * SIZE + 50] = 0xFFD02020;
        pixels[50 * SIZE + 51] = 0x00FFFFFF;
        pixels[50 * SIZE + 52] = 0x80C6C6C6;
        NightLook.apply(pixels, SIZE, SIZE);
        assertEquals(0xFFD02020, pixels[50 * SIZE + 50]);
        assertEquals(0x00FFFFFF, pixels[50 * SIZE + 51]);
        assertEquals(0x80, pixels[50 * SIZE + 52] >>> 24);
    }

    @Test
    void aSlotStaysDarkAndAnArrowTurnsLight() {
        int[] pixels = window();
        for (int y = 20; y < 38; y++) {
            for (int x = 20; x < 38; x++) pixels[y * SIZE + x] = SLOT;
        }
        for (int x = 50; x < 70; x++) pixels[30 * SIZE + x] = SLOT;
        for (int step = 1; step <= 3; step++) {
            pixels[(30 - step) * SIZE + 69 - step] = SLOT;
            pixels[(30 + step) * SIZE + 69 - step] = SLOT;
        }
        NightLook.apply(pixels, SIZE, SIZE);
        int slot = light(pixels[28 * SIZE + 28]);
        int arrow = light(pixels[30 * SIZE + 60]);
        assertTrue(slot < 40, "the slot is " + slot);
        assertTrue(arrow > slot + 60, "the arrow is " + arrow);
    }

    @Test
    void aSlotWithASignInItStaysDarkAndTheSignTurnsLight() {
        int[] pixels = window();
        for (int k = 19; k < 37; k++) {
            pixels[19 * SIZE + k] = 0xFF373737;
            pixels[k * SIZE + 19] = 0xFF373737;
            pixels[36 * SIZE + k] = WHITE;
            pixels[k * SIZE + 36] = WHITE;
        }
        for (int y = 20; y < 36; y++) {
            for (int x = 20; x < 36; x++) pixels[y * SIZE + x] = SLOT;
        }
        // A pipe leaves the slot through its right edge, as at a brewing stand.
        pixels[30 * SIZE + 36] = SLOT;
        // The sign: a ring of a darker gray, with slot gray closed in at its middle.
        for (int y = 23; y < 33; y++) {
            for (int x = 23; x < 33; x++) {
                boolean middle = x >= 26 && x < 30 && y >= 26 && y < 30;
                if (!middle) pixels[y * SIZE + x] = 0xFF686868;
            }
        }
        NightLook.apply(pixels, SIZE, SIZE);
        int slot = light(pixels[21 * SIZE + 21]);
        int middle = light(pixels[27 * SIZE + 27]);
        int sign = light(pixels[24 * SIZE + 24]);
        assertTrue(slot < 40, "the slot is " + slot);
        assertEquals(slot, middle, "the gray closed in by the sign is the slot's");
        assertTrue(sign > slot + 30 && sign < 130, "the sign is " + sign);
    }

    @Test
    void aPictureThatIsASlotsInsideWithASignStaysDark() {
        int[] pixels = new int[16 * 16];
        Arrays.fill(pixels, SLOT);
        for (int k = 4; k < 12; k++) {
            pixels[4 * 16 + k] = 0xFF373737;
            pixels[11 * 16 + k] = 0xFF373737;
            pixels[k * 16 + 4] = 0xFF373737;
            pixels[k * 16 + 11] = 0xFF373737;
        }
        NightLook.apply(pixels, 16, 16);
        int slot = light(pixels[0]);
        int sign = light(pixels[4 * 16 + 6]);
        assertTrue(slot < 40, "the slot is " + slot);
        assertEquals(slot, light(pixels[7 * 16 + 7]), "the gray closed in by the sign is the slot's");
        assertTrue(sign > slot + 30, "the sign is " + sign);
    }

    @Test
    void aWhiteDrawingOnNothingStays() {
        int[] pixels = new int[16 * 16];
        for (int x = 2; x < 14; x++) pixels[8 * 16 + x] = WHITE;
        int[] before = Arrays.copyOf(pixels, pixels.length);
        NightLook.apply(pixels, 16, 16);
        assertArrayEquals(before, pixels);
    }

    @Test
    void aDarkSignTurnsLight() {
        int[] pixels = new int[16 * 16];
        for (int x = 2; x < 14; x++) pixels[8 * 16 + x] = 0xFF404040;
        NightLook.apply(pixels, 16, 16);
        assertTrue(light(pixels[8 * 16 + 6]) > 120, "the line is " + light(pixels[8 * 16 + 6]));
        assertEquals(0, pixels[0]);
    }

    @Test
    void aBlueGrayPanelOfAModGoesDarkAndWoodStays() {
        int[] pixels = new int[SIZE * SIZE];
        Arrays.fill(pixels, 0xFF828FBC);
        for (int x = 0; x < SIZE; x++) pixels[x] = 0xFFB59370;
        NightLook.apply(pixels, SIZE, SIZE);
        assertTrue(light(pixels[50 * SIZE + 50]) < 60, "the panel is " + light(pixels[50 * SIZE + 50]));
        assertEquals(0xFFB59370, pixels[10]);
    }

    @Test
    void theGamesRowsAndButtonsBecomeFieldsOfTheSky() {
        int[] pixels = window();
        for (int x = 10; x < 60; x++) {
            pixels[20 * SIZE + x] = 0xFFA09172;
            pixels[40 * SIZE + x] = 0xFF51493A;
            pixels[50 * SIZE + x] = 0xFFB688AE;
            pixels[60 * SIZE + x] = 0xFFD02020;
        }
        NightLook.apply(pixels, SIZE, SIZE);
        int row = pixels[20 * SIZE + 30];
        int offRow = pixels[40 * SIZE + 30];
        int overRow = pixels[50 * SIZE + 30];
        assertTrue((row & 0xFF) > (row >> 16 & 0xFF) + 40, "the row is " + Integer.toHexString(row));
        assertTrue(light(row) > light(offRow) + 25, light(row) + " against " + light(offRow));
        assertTrue(light(row) > light(0xFF142347), "lighter than the panel: " + light(row));
        assertTrue(light(overRow) > light(row), "the row under the mouse is the lightest: " + light(overRow));
        assertEquals(0xFFD02020, pixels[60 * SIZE + 30]);
    }

    @Test
    void aPictureTakenWholeTurnsItsOtherTintsToo() {
        int[] pixels = window();
        for (int x = 10; x < 60; x++) {
            pixels[20 * SIZE + x] = 0xFF6F9A7A;
            pixels[60 * SIZE + x] = 0xFFD02020;
        }
        int[] plain = Arrays.copyOf(pixels, pixels.length);
        NightLook.apply(plain, SIZE, SIZE);
        assertEquals(0xFF6F9A7A, plain[20 * SIZE + 30]);
        NightLook.apply(pixels, SIZE, SIZE, true);
        int row = pixels[20 * SIZE + 30];
        assertTrue((row & 0xFF) > (row >> 16 & 0xFF) + 40, "the row is " + Integer.toHexString(row));
        assertEquals(0xFFD02020, pixels[60 * SIZE + 30]);
    }

    /**
     * A window as a mod draws one in tan: a slate frame around it, a light edge of two rows at its top, the panel
     * in tan, a darker field with a darker line around it, and a tool with a red handle.
     */
    private static int[] tanWindow() {
        int[] pixels = new int[SIZE * SIZE];
        for (int y = 0; y < SIZE; y++) {
            for (int x = 0; x < SIZE; x++) {
                boolean frame = x < 2 || y < 2 || x >= SIZE - 2 || y >= SIZE - 2;
                boolean field = x >= 20 && x < 80 && y >= 30 && y < 70;
                boolean line = field && (x == 20 || y == 30);
                pixels[y * SIZE + x] = frame ? 0xFF404253 : y == 2 ? 0xFFCCAA7C : y == 3 ? 0xFFD3BB9A
                        : line ? 0xFF564223 : field ? 0xFF695433 : 0xFFBC9862;
            }
        }
        for (int y = 80; y < 90; y++) {
            pixels[y * SIZE + 10] = 0xFF5F2721;
        }
        return pixels;
    }

    private static boolean isGrass(int pixel) {
        return (pixel >> 8 & 0xFF) > (pixel >> 16 & 0xFF) + 40 && (pixel >> 8 & 0xFF) > (pixel & 0xFF) + 20;
    }

    @Test
    void aWindowInAColorOfItsOwnBecomesTheNightSky() {
        int[] pixels = tanWindow();
        int[] plain = Arrays.copyOf(pixels, pixels.length);
        NightLook.apply(plain, SIZE, SIZE);
        assertEquals(0xFFBC9862, plain[50 * SIZE + 10], "as any window, its tan stays");
        NightLook.own(pixels, SIZE, SIZE);
        int stars = 0;
        for (int y = 4; y < SIZE - 2; y++) {
            for (int x = 2; x < SIZE - 2; x++) {
                int pixel = pixels[y * SIZE + x];
                boolean inField = x >= 20 && x < 80 && y >= 30 && y < 70;
                if (x == 10 && y >= 80 && y < 90) {
                    assertEquals(0xFF5F2721, pixel, "the red handle stays");
                } else if (!inField && light(pixel) > 100) {
                    stars++;
                } else if (!inField) {
                    assertTrue((pixel & 0xFF) > (pixel >> 16 & 0xFF) + 30, "the panel at " + x + "," + y + " is "
                            + Integer.toHexString(pixel));
                }
            }
        }
        assertTrue(stars > 0, "no stars in the panel");
        int field = pixels[50 * SIZE + 50];
        int line = pixels[50 * SIZE + 20];
        assertEquals(0xFF0C1630, field, "a field is as dark as a slot");
        assertTrue(light(line) < light(field), "the line around it is darker");
        for (int x = 2; x < SIZE - 2; x++) {
            assertTrue(isGrass(pixels[2 * SIZE + x]), "the top edge at " + x + " is "
                    + Integer.toHexString(pixels[2 * SIZE + x]));
            assertTrue(isGrass(pixels[3 * SIZE + x]), "its second row at " + x);
        }
        assertEquals(plain[0], pixels[0], "the frame is repainted as any window's");
        int[] again = tanWindow();
        NightLook.own(again, SIZE, SIZE);
        assertArrayEquals(pixels, again);
    }

    /**
     * A window as Applied Energistics 2 draws them: blue-grays that are lighter than the game's grays, with a dark
     * blue line around it. As it is, the look finds no panel in it. With its colors set to the game's it is one of
     * the game's own windows, and takes the look as they do.
     */
    @Test
    void aWindowInAModsOwnGraysBecomesOneOfTheGames() {
        int[] pixels = new int[SIZE * SIZE];
        int[] games = window();
        for (int y = 0; y < SIZE; y++) {
            for (int x = 0; x < SIZE; x++) {
                boolean line = x == 0 || y == 0 || x == SIZE - 1 || y == SIZE - 1;
                boolean slot = x >= 20 && x < 80 && y >= 30 && y < 70;
                pixels[y * SIZE + x] = line ? 0xFF413F54 : y == 1 ? 0xFFF2F2F2 : slot ? 0xFFADB0C4 : 0xFFCBCCD4;
                if (slot) {
                    games[y * SIZE + x] = SLOT;
                }
            }
        }
        pixels[50 * SIZE + 50] = 0xFFD02020;
        games[50 * SIZE + 50] = 0xFFD02020;
        pixels[60 * SIZE + 60] = 0x00ADB0C4;
        games[60 * SIZE + 60] = 0x00ADB0C4;
        int[] plain = Arrays.copyOf(pixels, pixels.length);
        NightLook.apply(plain, SIZE, SIZE);
        assertFalse(isGrass(plain[SIZE + 50]), "as it is, its top edge is no grass");
        NightLook.recolor(pixels, LookSettings.ownColors("ae2", "textures/guis/terminal.png").pairs());
        assertArrayEquals(games, pixels);
        NightLook.apply(pixels, SIZE, SIZE);
        assertTrue(isGrass(pixels[SIZE + 50]), "its top edge is " + Integer.toHexString(pixels[SIZE + 50]));
        assertEquals(0xFFD02020, pixels[50 * SIZE + 50], "a color stays");
    }

    /** A button of such a mod gets the look's blues, and a white sign on its sheet of signs stays white. */
    @Test
    void aPartInAModsOwnGraysGetsTheLooksColors() {
        int[] button = {0xFF413F54, 0xFFADB0C4, 0xFF9A9FB4, 0xFF696D88};
        NightLook.recolor(button, LookSettings.ownColors("ae2", "textures/gui/sprites/button.png").pairs());
        assertArrayEquals(new int[] {0xFF04070E, 0xFF2A477F, 0xFF1D3465, 0xFF0C1630}, button);
        int[] signs = {0xFFF2F2F2, 0x80ADB0C4, 0xFFFFBEAA};
        NightLook.recolor(signs, LookSettings.ownColors("ae2", "textures/guis/states.png").pairs());
        assertArrayEquals(new int[] {0xFFF2F2F2, 0x800C1630, 0xFFFFBEAA}, signs);
    }

    /** An advancement's plaque gets the sky for its cream, and its copper rim and a clear pixel stay. */
    @Test
    void anAdvancementsPlaqueGetsTheSkyAndKeepsItsRim() {
        int[] plaque = {0xFFD8C28A, 0xFFB59865, 0xFF2A1D0D, 0xFFB16F50, 0x00D8C28A};
        NightLook.recolor(plaque, LookSettings.ownColors("advancementplaques", "textures/gui/plaques.png").pairs());
        assertArrayEquals(new int[] {0xFF182B55, 0xFF101D3C, 0xFF0A1226, 0xFFB16F50, 0x00D8C28A}, plaque);
    }

    /**
     * A quest's shape is white with soft edges. Its white becomes the blue named for it, and each pixel stays as
     * clear as it was, so the edge stays soft.
     */
    @Test
    void aQuestsWhiteShapeBecomesBlueAndKeepsItsSoftEdge() {
        int[] shape = {0xFFFFFFFF, 0x80FFFFFF, 0x00FFFFFF};
        NightLook.recolor(shape, LookSettings.ownColors("ftbquests", "textures/shapes/circle/shape.png").pairs());
        assertEquals(0xFF4673FF, shape[0]);
        assertEquals(0x804673FF, shape[1]);
        assertEquals(0, shape[2] >>> 24);
        int[] sheen = {0x79FFFFFF};
        NightLook.recolor(sheen, LookSettings.ownColors("ftbquests", "textures/shapes/gear/background.png").pairs());
        assertEquals(0x792A477F, sheen[0]);
    }

    /**
     * A toolbox as Create draws it: a panel in two dark browns and a title bar in gold with a lighter edge at its
     * top. As a window in a color of its own, the gold stays, and a title in the look's light color can't be read on
     * it. Named as shades of the brown, the bar and its edge become the sky's blues, lighter than the panel.
     */
    @Test
    void aSecondColorNamedAsAShadeTakesTheLookWithTheWindow() {
        int[] pixels = new int[SIZE * SIZE];
        for (int y = 0; y < SIZE; y++) {
            for (int x = 0; x < SIZE; x++) {
                pixels[y * SIZE + x] = y == 0 ? 0xFFFFEB8C : y < 14 ? 0xFFE4B763
                        : (x + y) % 2 == 0 ? 0xFF3A2411 : 0xFF492F17;
            }
        }
        int[] plain = Arrays.copyOf(pixels, pixels.length);
        NightLook.own(plain, SIZE, SIZE);
        assertEquals(0xFFE4B763, plain[5 * SIZE + 50], "as it is, the gold stays");
        NightLook.recolor(pixels, LookSettings.ownColors("create", "textures/gui/toolbox.png").pairs());
        NightLook.own(pixels, SIZE, SIZE);
        int light = 0;
        for (int y = 0; y < SIZE; y++) {
            for (int x = 0; x < SIZE; x++) {
                int pixel = pixels[y * SIZE + x];
                if (light(pixel) > 100) {
                    light++;
                } else {
                    assertTrue((pixel & 0xFF) > (pixel >> 16 & 0xFF), "at " + x + "," + y + " it is "
                            + Integer.toHexString(pixel));
                }
            }
        }
        assertTrue(light < SIZE * SIZE / 50, light + " light pixels are more than a sky's stars");
        assertTrue(light(pixels[50 * SIZE + 50]) < light(pixels[5 * SIZE + 50]), "the panel is darker than the bar");
    }

    @Test
    void aButtonInAWindowsOwnColorKeepsItsDrawing() {
        int side = 18;
        int[] button = new int[side * side];
        int[] under = new int[side * side];
        for (int y = 0; y < side; y++) {
            for (int x = 0; x < side; x++) {
                boolean drawing = x >= 5 && x < 13 && y >= 5 && y < 13;
                boolean edge = y == side - 1;
                button[y * side + x] = drawing ? 0xFF8A8A8A : edge ? 0xFF564223 : 0xFFBC9862;
                under[y * side + x] = drawing ? 0xFFA6A6A6 : edge ? 0xFF755E3A : 0xFFCCAA7C;
            }
        }
        NightLook.own(button, side, side);
        NightLook.own(under, side, side);
        assertEquals(0xFF8A8A8A, button[9 * side + 9], "the gray drawing stays");
        assertEquals(0xFFA6A6A6, under[9 * side + 9]);
        assertEquals(0xFF142347, button[2 * side + 2], "the button's ground is the panel's blue");
        assertTrue(light(under[2 * side + 2]) > light(button[2 * side + 2]), "lighter under the mouse");
        assertTrue(light(button[(side - 1) * side + 2]) < light(button[2 * side + 2]), "its edge is darker");
    }

    @Test
    void aWindowIsKnownByItsGrays() {
        assertTrue(NightLook.isWindow(window(), SIZE, SIZE));
        int[] colors = new int[SIZE * SIZE];
        Arrays.fill(colors, 0xFF3A6EA5);
        assertFalse(NightLook.isWindow(colors, SIZE, SIZE));
        int[] button = new int[20 * 18];
        Arrays.fill(button, PANEL);
        assertTrue(NightLook.isWindow(button, 20, 18));
        assertFalse(NightLook.isWindow(new int[16 * 16], 16, 16));
    }

    @Test
    void aPictureTooShortForItsSizeIsLeftAlone() {
        int[] pixels = {PANEL, PANEL};
        NightLook.apply(pixels, 4, 4);
        assertArrayEquals(new int[] {PANEL, PANEL}, pixels);
    }
}
