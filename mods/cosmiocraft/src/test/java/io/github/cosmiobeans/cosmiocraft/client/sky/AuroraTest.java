package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * The Aether's night light: squares on the sky that face a viewer in the middle; a haze all around that is strongest
 * at the horizon; and an aurora that stays in the north, above the horizon, is the same at the same moment, changes
 * without a jump and never goes out.
 */
class AuroraTest {
    private static final int SQUARE = 4 * Aurora.CORNER;

    private static void facesTheMiddleOnTheSky(float[] quads) {
        for (int at = 0; at < quads.length; at += SQUARE) {
            double[][] corners = new double[4][3];
            for (int corner = 0; corner < 4; corner++) {
                for (int axis = 0; axis < 3; axis++) {
                    corners[corner][axis] = quads[at + corner * Aurora.CORNER + axis];
                }
                double distance = Math.sqrt(corners[corner][0] * corners[corner][0]
                        + corners[corner][1] * corners[corner][1] + corners[corner][2] * corners[corner][2]);
                assertEquals(Aurora.RADIUS, distance, 0.01, "square " + at / SQUARE);
            }
            double[] a = {corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]};
            double[] b = {corners[3][0] - corners[0][0], corners[3][1] - corners[0][1], corners[3][2] - corners[0][2]};
            double[] normal = {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
            double toward = normal[0] * corners[0][0] + normal[1] * corners[0][1] + normal[2] * corners[0][2];
            assertTrue(toward < 0, "square " + at / SQUARE + " faces away from the middle");
        }
    }

    @Test
    void theHazeIsAllAroundAndStrongestAtTheHorizon() {
        float[] haze = Aurora.haze();
        facesTheMiddleOnTheSky(haze);
        float strongest = 0;
        float heightOfStrongest = 0;
        float lowest = Float.MAX_VALUE;
        boolean[] sides = new boolean[4];
        for (int at = 0; at < haze.length; at += Aurora.CORNER) {
            float light = haze[at + 6];
            assertTrue(light >= 0 && light <= 0.3f, "light " + light);
            if (light > strongest) {
                strongest = light;
                heightOfStrongest = haze[at + 1];
            }
            lowest = Math.min(lowest, haze[at + 1]);
            sides[(haze[at] > 0 ? 1 : 0) + (haze[at + 2] > 0 ? 2 : 0)] = true;
            // Violet: more blue than red, more red than green.
            assertTrue(haze[at + 5] > haze[at + 3] && haze[at + 3] > haze[at + 4]);
        }
        assertTrue(Math.abs(heightOfStrongest) < 0.1 * Aurora.RADIUS, "the strongest is at " + heightOfStrongest);
        assertTrue(lowest < 0, "the haze ends above the horizon");
        assertTrue(sides[0] && sides[1] && sides[2] && sides[3]);
    }

    @Test
    void theAuroraIsTheSameAtTheSameMoment() {
        assertArrayEquals(Aurora.curtains(1234.5), Aurora.curtains(1234.5));
        assertEquals(Aurora.length(), Aurora.curtains(0).length);
        assertEquals(0, Aurora.length() % SQUARE);
    }

    @Test
    void theAuroraStandsInTheNorthAboveTheHorizon() {
        for (double seconds : new double[] {0, 17.3, 600, 86_399}) {
            float[] quads = Aurora.curtains(seconds);
            facesTheMiddleOnTheSky(quads);
            for (int at = 0; at < quads.length; at += Aurora.CORNER) {
                // Clear of the horizon, where its ends come down, and never to the south of the viewer.
                assertTrue(quads[at + 1] > 0.07 * Aurora.RADIUS, "height " + quads[at + 1]);
                assertTrue(quads[at + 2] < 0, "south " + quads[at + 2]);
                assertTrue(quads[at + 6] >= 0 && quads[at + 6] <= Aurora.LIGHT, "light " + quads[at + 6]);
            }
        }
    }

    @Test
    void theAuroraChangesWithoutAJumpAndNeverGoesOut() {
        // A square is told by its middle and its strongest light: its corners change their order where a fold of
        // a curtain turns its other side to the viewer.
        float[] before = middles(Aurora.curtains(0));
        for (int step = 1; step <= 3000; step++) {
            // A twentieth of a second is one tick of the game.
            double seconds = step * 0.05;
            float[] now = middles(Aurora.curtains(seconds));
            float strongest = 0;
            for (int at = 0; at < now.length; at += 4) {
                for (int axis = 0; axis < 3; axis++) {
                    assertEquals(before[at + axis], now[at + axis], 0.3f, "a square jumps at " + seconds);
                }
                assertEquals(before[at + 3], now[at + 3], 0.02f, "a light jumps at " + seconds);
                strongest = Math.max(strongest, now[at + 3]);
            }
            assertTrue(strongest > 0.4 * Aurora.FAINT * Aurora.LIGHT, "the aurora is out at " + seconds);
            before = now;
        }
        for (double seconds = 0; seconds < 4000; seconds += 7) {
            double strength = Aurora.strength(seconds);
            assertTrue(strength >= Aurora.FAINT && strength <= 1, "strength " + strength);
        }
    }

    /** For every square the middle of its corners and its strongest light. */
    private static float[] middles(float[] quads) {
        float[] middles = new float[quads.length / SQUARE * 4];
        for (int at = 0; at < quads.length; at += Aurora.CORNER) {
            int square = at / SQUARE * 4;
            for (int axis = 0; axis < 3; axis++) {
                middles[square + axis] += quads[at + axis] / 4;
            }
            middles[square + 3] = Math.max(middles[square + 3], quads[at + 6]);
        }
        return middles;
    }

    @Test
    void theNoiseIsSmoothAndFillsItsRange() {
        double least = 1;
        double most = 0;
        for (double at = -50; at < 50; at += 0.01) {
            double value = Aurora.noise(at);
            assertTrue(value >= 0 && value <= 1);
            assertEquals(value, Aurora.noise(at + 0.01), 0.02);
            least = Math.min(least, value);
            most = Math.max(most, value);
        }
        assertTrue(least < 0.1 && most > 0.9, least + " to " + most);
    }
}
