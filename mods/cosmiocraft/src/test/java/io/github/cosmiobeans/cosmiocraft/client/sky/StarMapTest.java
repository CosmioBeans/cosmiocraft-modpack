package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * The pack's star map: the same map in every game, squares that face a viewer in the middle at the distance of the
 * game's own stars, colors that leave the brightness to the light, a Milky Way that is a band, and stars that are
 * mostly faint and gather along it. For a sky seen through air: the stars in groups that each cover the whole sky,
 * and a twinkle that no two groups share.
 */
class StarMapTest {
    private static double latitude(double x, double y, double z) {
        double length = Math.sqrt(x * x + y * y + z * z);
        return Math.toDegrees(Math.asin((x * StarMap.POLE[0] + y * StarMap.POLE[1] + z * StarMap.POLE[2]) / length));
    }

    @Test
    void theMapIsTheSameEveryTime() {
        assertArrayEquals(StarMap.quads(), StarMap.quads());
        assertEquals(StarMap.STARS, StarMap.stars().size());
        assertEquals((StarMap.milkyWay().size() + StarMap.STARS) * 4 * StarMap.CORNER, StarMap.quads().length);
    }

    @Test
    void everySquareFacesTheMiddleAtTheSkysDistance() {
        float[] quads = StarMap.quads();
        int square = 4 * StarMap.CORNER;
        for (int at = 0; at < quads.length; at += square) {
            double[][] corners = new double[4][3];
            for (int corner = 0; corner < 4; corner++) {
                for (int axis = 0; axis < 3; axis++) {
                    corners[corner][axis] = quads[at + corner * StarMap.CORNER + axis];
                }
                double distance = Math.sqrt(corners[corner][0] * corners[corner][0]
                        + corners[corner][1] * corners[corner][1] + corners[corner][2] * corners[corner][2]);
                assertEquals(StarMap.RADIUS, distance, 0.01, "square " + at / square);
            }
            double[] a = {corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]};
            double[] b = {corners[2][0] - corners[0][0], corners[2][1] - corners[0][1], corners[2][2] - corners[0][2]};
            double[] normal = {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
            double toward = normal[0] * corners[0][0] + normal[1] * corners[0][1] + normal[2] * corners[0][2];
            assertTrue(toward < 0, "square " + at / square + " faces away from the middle");
        }
    }

    @Test
    void aColorLeavesTheBrightnessToTheLight() {
        float[] quads = StarMap.quads();
        for (int at = 0; at < quads.length; at += StarMap.CORNER) {
            float strongest = Math.max(quads[at + 3], Math.max(quads[at + 4], quads[at + 5]));
            assertEquals(1.0f, strongest, 0.001f);
            assertTrue(Math.min(quads[at + 3], Math.min(quads[at + 4], quads[at + 5])) >= 0);
            assertTrue(quads[at + 6] > 0 && quads[at + 6] <= 1, "light " + quads[at + 6]);
        }
    }

    @Test
    void theMilkyWayIsABandOfSteppedLight() {
        List<StarMap.Cell> cells = StarMap.milkyWay();
        assertTrue(cells.size() > 4000 && cells.size() < 6 * StarMap.FACE_CELLS * StarMap.FACE_CELLS / 4,
                cells.size() + " cells");
        for (StarMap.Cell cell : cells) {
            float[] c = cell.corners();
            assertTrue(Math.abs(latitude(c[0] + c[6], c[1] + c[7], c[2] + c[8])) < 30, "a cell far from the band");
            float steps = cell.light() * StarMap.CELL_STEPS / 0.9f;
            assertEquals(Math.round(steps), steps, 0.001f);
        }
    }

    @Test
    void starsAreMostlyFaintAndGatherAlongTheBand() {
        List<StarMap.Star> stars = StarMap.stars();
        long faint = stars.stream().filter(star -> star.light() < 0.5f).count();
        long bright = stars.stream().filter(star -> star.light() > 0.9f).count();
        long near = stars.stream().filter(star -> Math.abs(latitude(star.x(), star.y(), star.z())) < 15).count();
        assertTrue(faint > stars.size() * 0.6, faint + " faint stars");
        assertTrue(bright > 20 && bright < stars.size() * 0.05, bright + " bright stars");
        // Spread evenly, a quarter of the stars would be this near the band.
        assertTrue(near > stars.size() * 0.5, near + " stars near the band");
        for (StarMap.Star star : stars) {
            assertTrue(star.size() >= 0.12f && star.size() <= 0.45f, "size " + star.size());
        }
    }

    @Test
    void theGroupsTogetherAreTheStarsAndEachCoversTheSky() {
        int square = 4 * StarMap.CORNER;
        float[][] groups = StarMap.starQuads(12);
        int squares = 0;
        for (float[] group : groups) {
            squares += group.length / square;
            assertTrue(group.length / square > StarMap.STARS / 12 * 0.8, group.length / square + " stars in a group");
            // A group has stars in each of the sky's eight parts.
            boolean[] parts = new boolean[8];
            for (int at = 0; at < group.length; at += square) {
                parts[(group[at] > 0 ? 1 : 0) + (group[at + 1] > 0 ? 2 : 0) + (group[at + 2] > 0 ? 4 : 0)] = true;
            }
            for (boolean part : parts) {
                assertTrue(part, "a group leaves a part of the sky empty");
            }
        }
        assertEquals(StarMap.STARS, squares);
        assertEquals(StarMap.quads().length, StarMap.milkyWayQuads().length + squares * square);
        assertArrayEquals(StarMap.starQuads(12), StarMap.starQuads(12));
    }

    @Test
    void theTwinkleStaysInItsRangeAndDiffersByGroup() {
        double least = 1;
        double most = 0;
        boolean apart = false;
        for (int group = 0; group < 12; group++) {
            for (double seconds = 0; seconds < 60; seconds += 0.05) {
                double light = StarMap.twinkle(group, seconds);
                assertTrue(light >= 1 - StarMap.TWINKLE - 1e-9 && light <= 1 + 1e-9, "light " + light);
                least = Math.min(least, light);
                most = Math.max(most, light);
                apart |= group > 0 && Math.abs(light - StarMap.twinkle(group - 1, seconds)) > 0.25;
            }
        }
        assertTrue(least < 1 - StarMap.TWINKLE * 0.9 && most > 1 - StarMap.TWINKLE * 0.1, least + " to " + most);
        assertTrue(apart, "two groups twinkle in step");
    }
}
