package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

/**
 * The title panorama's six faces are one view from one spot. The game draws them as a cube around the camera, so
 * where two faces meet, the rows on both sides of the edge have to be as alike as two neighbouring rows inside a
 * face. Faces taken as six ordinary screenshots (a view widened by flying, a shader pack's vignette, light that
 * was still changing) show their borders in every menu; scripts/make-panorama.py makes them and measures the same.
 */
class PanoramaTest {
    private static final int FACES = 6;
    private static final int LEFT = 0;
    private static final int RIGHT = 1;
    private static final int TOP = 2;
    private static final int BOTTOM = 3;
    /**
     * The cube's twelve edges as the game's CubeMap lays the faces out: a face and its border, the face it meets
     * there and that face's border, and 1 where the second border runs the other way. Faces 0 to 3 look ahead,
     * right, back and left, face 4 up and face 5 down.
     */
    private static final int[][] EDGES = {
        {0, RIGHT, 1, LEFT, 0}, {1, RIGHT, 2, LEFT, 0}, {2, RIGHT, 3, LEFT, 0}, {3, RIGHT, 0, LEFT, 0},
        {4, BOTTOM, 0, TOP, 0}, {4, RIGHT, 1, TOP, 1}, {4, TOP, 2, TOP, 1}, {4, LEFT, 3, TOP, 0},
        {5, TOP, 0, BOTTOM, 0}, {5, RIGHT, 1, BOTTOM, 0}, {5, BOTTOM, 2, BOTTOM, 1}, {5, LEFT, 3, BOTTOM, 1},
    };
    /**
     * How much more two rows across an edge may differ than two rows inside a face, and the least that counts (gray
     * levels of 255). Faces from one view measure 1 to 2.6; the faces before 0.2.17 measured 3 to 24.
     */
    private static final double MOST = 3.0;
    private static final double LEAST = 0.75;

    private static BufferedImage face(int n) throws IOException {
        String path = "/assets/minecraft/textures/gui/title/background/panorama_" + n + ".png";
        try (InputStream in = PanoramaTest.class.getResourceAsStream(path)) {
            assertNotNull(in, path);
            return ImageIO.read(in);
        }
    }

    /** A border of a face, or the row or column depth pixels inside it: red, green and blue of each pixel in turn. */
    private static int[] border(BufferedImage face, int side, int depth) {
        int size = face.getWidth();
        int[] out = new int[size * 3];
        for (int i = 0; i < size; i++) {
            int rgb = switch (side) {
                case LEFT -> face.getRGB(depth, i);
                case RIGHT -> face.getRGB(size - 1 - depth, i);
                case TOP -> face.getRGB(i, depth);
                default -> face.getRGB(i, size - 1 - depth);
            };
            out[i * 3] = rgb >> 16 & 0xff;
            out[i * 3 + 1] = rgb >> 8 & 0xff;
            out[i * 3 + 2] = rgb & 0xff;
        }
        return out;
    }

    private static int[] reversed(int[] border) {
        int[] out = new int[border.length];
        int size = border.length / 3;
        for (int i = 0; i < size; i++) {
            System.arraycopy(border, i * 3, out, (size - 1 - i) * 3, 3);
        }
        return out;
    }

    private static double difference(int[] one, int[] other) {
        long sum = 0;
        for (int i = 0; i < one.length; i++) {
            sum += Math.abs(one[i] - other[i]);
        }
        return (double) sum / one.length;
    }

    @Test
    void theSixFacesAreSquaresOfOneSize() throws IOException {
        int size = face(0).getWidth();
        assertTrue(size >= 512, "a face of " + size + " pixels is coarse on a large window");
        for (int n = 0; n < FACES; n++) {
            BufferedImage face = face(n);
            assertEquals(size, face.getWidth(), "face " + n);
            assertEquals(size, face.getHeight(), "face " + n);
        }
    }

    @Test
    void theFacesMeetAlongAllTwelveEdges() throws IOException {
        BufferedImage[] faces = new BufferedImage[FACES];
        for (int n = 0; n < FACES; n++) {
            faces[n] = face(n);
        }
        for (int[] edge : EDGES) {
            BufferedImage a = faces[edge[0]];
            BufferedImage b = faces[edge[2]];
            int[] one = border(a, edge[1], 0);
            int[] other = border(b, edge[3], 0);
            double across = difference(one, edge[4] == 1 ? reversed(other) : other);
            double inside = (difference(one, border(a, edge[1], 1)) + difference(other, border(b, edge[3], 1))) / 2;
            double times = across / Math.max(inside, LEAST);
            assertTrue(times <= MOST, "faces " + edge[0] + " and " + edge[2] + " do not meet: the rows across their edge differ "
                + String.format("%.1f", times) + " times as much as rows inside them (scripts/make-panorama.py --check)");
        }
    }
}
