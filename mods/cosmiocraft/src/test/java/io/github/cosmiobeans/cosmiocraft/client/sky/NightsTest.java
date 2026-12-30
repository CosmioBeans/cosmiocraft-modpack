package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** The nights with an aurora or a meteor shower, and the squares of the shower. */
class NightsTest {
    private static final int SQUARE = 4 * StarMap.CORNER;

    @Test
    void aNightIsOneNumberFromDuskToDawn() {
        for (long day : new long[] {0, 1, 57}) {
            long night = Nights.of(day * 24000 + 13000);
            assertEquals(night, Nights.of(day * 24000 + 18000), "midnight");
            assertEquals(night, Nights.of(day * 24000 + 23900), "before dawn");
            assertEquals(night + 1, Nights.of(day * 24000 + 24000 + 13000), "the next night");
        }
    }

    @Test
    void oneNightOfEveryEightHasAShower() {
        for (long eight = -3; eight < 200; eight++) {
            int showers = 0;
            for (int night = 0; night < Nights.SHOWER_EVERY; night++) {
                showers += Nights.shower(eight * Nights.SHOWER_EVERY + night) ? 1 : 0;
            }
            assertEquals(1, showers, "the eight nights from " + eight * Nights.SHOWER_EVERY);
        }
    }

    @Test
    void mostNightsHaveAnAuroraAndNoneIsTooFaintToSee() {
        int with = 0;
        for (long night = 0; night < 3000; night++) {
            float light = Nights.aurora(night);
            assertTrue(light == 0 || light >= 0.6F && light <= 1, "night " + night + ": " + light);
            with += light > 0 ? 1 : 0;
        }
        assertEquals(2000, with, 120, "two of three nights");
    }

    @Test
    void theShowersSquaresLieOnTheSkyAndFaceTheViewer() {
        float[] quads = new float[Meteors.length()];
        int lit = 0;
        int moments = 0;
        for (double seconds = 0; seconds < 600; seconds += 0.05) {
            Meteors.quads(seconds, quads);
            moments++;
            boolean any = false;
            for (int at = 0; at < quads.length; at += SQUARE) {
                double[][] corner = new double[4][3];
                for (int n = 0; n < 4; n++) {
                    double distance = 0;
                    for (int axis = 0; axis < 3; axis++) {
                        corner[n][axis] = quads[at + n * StarMap.CORNER + axis];
                        distance += corner[n][axis] * corner[n][axis];
                    }
                    assertEquals(Meteors.RADIUS, Math.sqrt(distance), 0.01);
                    float light = quads[at + n * StarMap.CORNER + 6];
                    assertTrue(light >= 0 && light <= 1, "light " + light);
                    any |= light > 0.1F;
                }
                assertTrue(toward(corner) < 0, "a square faces away at " + seconds);
            }
            lit += any ? 1 : 0;
        }
        double share = lit / (double) moments;
        assertTrue(share > 0.35 && share < 0.9, "a meteor is in the sky " + Math.round(100 * share) + " % of the time");
    }

    private static double toward(double[][] corner) {
        double[] a = new double[3];
        double[] b = new double[3];
        for (int axis = 0; axis < 3; axis++) {
            a[axis] = corner[1][axis] - corner[0][axis];
            b[axis] = corner[3][axis] - corner[0][axis];
        }
        return (a[1] * b[2] - a[2] * b[1]) * corner[0][0] + (a[2] * b[0] - a[0] * b[2]) * corner[0][1]
                + (a[0] * b[1] - a[1] * b[0]) * corner[0][2];
    }

    @Test
    void theShowerIsTheSameAtTheSameMoment() {
        float[] one = new float[Meteors.length()];
        float[] other = new float[Meteors.length()];
        Meteors.quads(4321.05, one);
        Meteors.quads(17, other);
        Meteors.quads(4321.05, other);
        org.junit.jupiter.api.Assertions.assertArrayEquals(one, other);
    }
}
