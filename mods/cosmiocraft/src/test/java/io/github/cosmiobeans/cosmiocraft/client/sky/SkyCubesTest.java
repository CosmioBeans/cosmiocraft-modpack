package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * The cubes that stand for the suns, planets and moons of a sky: three faces show, each a square of the cube's size
 * with the whole picture, the sun lights the faces it reaches, a sun shines by itself, inside three larger and fainter
 * cubes of light where that is asked for, and a quarter turn shows the same cube.
 */
class SkyCubesTest {
    private static final float HALF = 6;
    private static final float[] SQUARE = {
            -HALF, HALF, -100, 0.25f, 0.75f, HALF, HALF, -100, 0.5f, 0.75f,
            HALF, -HALF, -100, 0.5f, 0.5f, -HALF, -HALF, -100, 0.25f, 0.5f};
    private static final double[] SUN_BEHIND_THE_VIEWER = {0, 0, 1};
    private static final double[] SUN_BEHIND_THE_BODY = {0, 0, -1};
    private static final int FACE = 4 * SkyCubes.FACE_CORNER;

    private static double[] corner(float[] faces, int face, int corner) {
        int at = face * FACE + corner * SkyCubes.FACE_CORNER;
        return new double[] {faces[at], faces[at + 1], faces[at + 2]};
    }

    private static double[] middle(float[] faces, int face) {
        double[] middle = new double[3];
        for (int corner = 0; corner < 4; corner++) {
            for (int axis = 0; axis < 3; axis++) {
                middle[axis] += corner(faces, face, corner)[axis] / 4;
            }
        }
        return middle;
    }

    private static double distance(double[] a, double[] b) {
        return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2));
    }

    private static List<double[]> sorted(float[] faces) {
        List<double[]> middles = new ArrayList<>();
        for (int face = 0; face < faces.length / FACE; face++) {
            middles.add(middle(faces, face));
        }
        middles.sort(Comparator.<double[]>comparingDouble(m -> Math.round(m[0] * 100))
                .thenComparingDouble(m -> Math.round(m[1] * 100)));
        return middles;
    }

    @Test
    void halfTheWidthOfASquare() {
        assertEquals(HALF, SkyCubes.half(SQUARE), 0.0001f);
    }

    @Test
    void threeFacesShowEachASquareWithTheWholePicture() {
        float[] faces = SkyCubes.faces(SQUARE, SUN_BEHIND_THE_VIEWER, Math.toRadians(35), true);
        assertEquals(3 * FACE, faces.length);
        double edge = 2 * HALF * SkyCubes.EDGE;
        for (int face = 0; face < 3; face++) {
            for (int corner = 0; corner < 4; corner++) {
                assertEquals(edge, distance(corner(faces, face, corner), corner(faces, face, (corner + 1) % 4)), 0.001);
                int at = face * FACE + corner * SkyCubes.FACE_CORNER;
                assertTrue(faces[at + 3] == 0.25f || faces[at + 3] == 0.5f);
                assertTrue(faces[at + 4] == 0.5f || faces[at + 4] == 0.75f);
                assertEquals(1.0f, faces[at + 6]);
            }
            assertEquals(Math.sqrt(2) * edge, distance(corner(faces, face, 0), corner(faces, face, 2)), 0.001);
            // A face that shows is nearer than the cube's middle.
            assertTrue(distance(middle(faces, face), new double[3]) < 100);
        }
    }

    @Test
    void theSunLightsTheFacesItReaches() {
        float[] lit = SkyCubes.faces(SQUARE, SUN_BEHIND_THE_VIEWER, Math.toRadians(35), true);
        float[] dark = SkyCubes.faces(SQUARE, SUN_BEHIND_THE_BODY, Math.toRadians(35), false);
        float brightest = 0;
        float dimmest = 1;
        for (int face = 0; face < 3; face++) {
            brightest = Math.max(brightest, lit[face * FACE + 5]);
            dimmest = Math.min(dimmest, lit[face * FACE + 5]);
            assertTrue(dark[face * FACE + 5] <= SkyCubes.SHADE, "a face in the dark at " + dark[face * FACE + 5]);
            assertTrue(dark[face * FACE + 5] > 0.2f);
        }
        assertTrue(brightest > 0.9f, "the brightest face at " + brightest);
        assertTrue(dimmest < brightest - 0.1f, "the faces differ: " + dimmest + " and " + brightest);
    }

    @Test
    void aSunShinesByItselfInsideItsLight() {
        float[] faces = SkyCubes.faces(SQUARE, null, Math.toRadians(35), true);
        int cubes = 1 + SkyCubes.GLOW.length;
        assertEquals(cubes * 3 * FACE, faces.length);
        double edge = 2 * HALF * SkyCubes.EDGE;
        for (int cube = 0; cube < cubes; cube++) {
            boolean light = cube < SkyCubes.GLOW.length;
            for (int face = cube * 3; face < cube * 3 + 3; face++) {
                double larger = light ? SkyCubes.GLOW[cube][0] : 1;
                assertEquals(edge * larger, distance(corner(faces, face, 0), corner(faces, face, 1)), 0.001);
                for (int corner = 0; corner < 4; corner++) {
                    int at = face * FACE + corner * SkyCubes.FACE_CORNER;
                    if (light) {
                        // One color for the whole of the light: the middle of the sun's picture.
                        assertEquals(0.375f, faces[at + 3], 0.0001f);
                        assertEquals(0.625f, faces[at + 4], 0.0001f);
                        assertEquals((float) SkyCubes.GLOW[cube][1], faces[at + 6]);
                    } else {
                        assertTrue(faces[at + 5] >= 0.8f);
                        assertEquals(1.0f, faces[at + 6]);
                    }
                }
            }
        }
        // Without its light, a sun is the one cube.
        assertEquals(3 * FACE, SkyCubes.faces(SQUARE, null, Math.toRadians(35), false).length);
        // Fainter the farther out, and the largest first, so that the sun is drawn over its light.
        assertTrue(SkyCubes.GLOW[0][0] > SkyCubes.GLOW[1][0] && SkyCubes.GLOW[0][1] < SkyCubes.GLOW[1][1]);
        assertTrue(SkyCubes.GLOW[1][0] > SkyCubes.GLOW[2][0] && SkyCubes.GLOW[1][1] < SkyCubes.GLOW[2][1]);
    }

    @Test
    void aSunCanBeLargerOrSmallerAroundItsMiddle() {
        float[] large = SkyCubes.sized(SQUARE, 2.6);
        assertEquals(2.6f * HALF, SkyCubes.half(large), 0.001f);
        float[] small = SkyCubes.sized(SQUARE, 0.66);
        assertEquals(0.66f * HALF, SkyCubes.half(small), 0.001f);
        for (int corner = 0; corner < 4; corner++) {
            int at = corner * SkyCubes.SQUARE_CORNER;
            // The same place in the sky, and the same picture.
            assertEquals(SQUARE[at] * 2.6f, large[at], 0.001f);
            assertEquals(SQUARE[at + 1] * 2.6f, large[at + 1], 0.001f);
            assertEquals(-100, large[at + 2], 0.001f);
            assertEquals(SQUARE[at + 3], large[at + 3]);
            assertEquals(SQUARE[at + 4], large[at + 4]);
        }
    }

    @Test
    void theCoronaIsACrownOfCubesThatTurnAndBreathe() {
        double[][] now = SkyCubes.corona(10);
        double[][] later = SkyCubes.corona(11);
        float[] faces = SkyCubes.faces(SQUARE, null, Math.toRadians(35), now);
        // A cube shows its top and two sides, or one side where the other is seen from its edge.
        int shown = faces.length / FACE;
        assertEquals(0, faces.length % FACE);
        assertTrue(shown >= (1 + now.length) * 2 && shown <= (1 + now.length) * 3, shown + " faces");
        double edge = 2 * HALF * SkyCubes.EDGE;
        boolean turned = false;
        // The faces come cube by cube, the largest cube first: their sizes never grow, and each is a cube's.
        double last = Double.MAX_VALUE;
        for (int face = 0; face < shown - 3; face++) {
            double size = distance(corner(faces, face, 0), corner(faces, face, 1));
            assertTrue(size <= last + 0.001, "a larger cube after a smaller one");
            last = size;
            boolean known = false;
            for (double[] cube : now) {
                known |= Math.abs(size - edge * cube[0]) < 0.001 && faces[face * FACE + 6] == (float) cube[1];
            }
            assertTrue(known, "a face of no cube of the corona");
        }
        for (int cube = 0; cube < now.length; cube++) {
            assertTrue(now[cube][1] > 0 && now[cube][1] < 0.5, "the corona is fainter than the sun: " + now[cube][1]);
            assertEquals(now[cube][0], later[cube][0], 0);
            turned |= now[cube][2] != later[cube][2];
            if (cube > 0) {
                assertTrue(now[cube - 1][0] > now[cube][0], "the largest cube is drawn first");
            }
        }
        assertTrue(turned, "the crown turns");
        assertTrue(now[0][0] > SkyCubes.GLOW[0][0], "the corona reaches farther than a sun's light elsewhere");
        // The sun itself is the last cube, as large as without its corona.
        assertEquals(edge, distance(corner(faces, shown - 1, 0), corner(faces, shown - 1, 1)), 0.001);
        assertEquals(1.0f, faces[(shown - 1) * FACE + 6]);
    }

    @Test
    void aQuarterTurnShowsTheSameCube() {
        List<double[]> before = sorted(SkyCubes.faces(SQUARE, SUN_BEHIND_THE_VIEWER, Math.toRadians(20), false));
        List<double[]> after = sorted(SkyCubes.faces(SQUARE, SUN_BEHIND_THE_VIEWER, Math.toRadians(110), false));
        assertEquals(before.size(), after.size());
        for (int face = 0; face < before.size(); face++) {
            assertTrue(distance(before.get(face), after.get(face)) < 0.001);
        }
    }
}
