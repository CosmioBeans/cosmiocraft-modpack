package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * The End's dust and its far galaxy: lit and dark cells that hide only a part of the sky behind them, the same in
 * every game, and a spiral with a warm, bright middle that stands in one place.
 */
class EndDustTest {
    @Test
    void theDustIsLitAndDarkCellsThatLetTheSkyThrough() {
        float[] dust = EndDust.dust();
        assertEquals(0, dust.length % (4 * EndDust.CORNER));
        int cells = dust.length / (4 * EndDust.CORNER);
        int all = 6 * EndDust.FACE * EndDust.FACE;
        assertTrue(cells > all / 10 && cells < all * 2 / 3, cells + " cells of " + all);
        int lit = 0;
        int dark = 0;
        for (int at = 0; at < dust.length; at += EndDust.CORNER) {
            double far = Math.sqrt(dust[at] * dust[at] + dust[at + 1] * dust[at + 1] + dust[at + 2] * dust[at + 2]);
            assertEquals(EndDust.DUST_RADIUS, far, 0.01);
            boolean isDark = dust[at + 5] < 0.1;
            assertTrue(dust[at + 6] > 0 && dust[at + 6] <= (isDark ? EndDust.DARK : EndDust.LIT) + 0.0001);
            if (isDark) {
                dark++;
            } else {
                lit++;
                assertTrue(dust[at + 5] > 0.5, "the dust is violet, magenta or the green of an eye of ender");
            }
        }
        assertTrue(lit > 0 && dark > 0, lit + " lit corners and " + dark + " dark ones");
        // The sky around the galaxy stays clear of lit dust.
        assertNull(lit(EndDust.GALAXY));
        for (int at = 0; at < dust.length; at += EndDust.CORNER) {
            double toGalaxy = (dust[at] * EndDust.GALAXY[0] + dust[at + 1] * EndDust.GALAXY[1]
                    + dust[at + 2] * EndDust.GALAXY[2]) / EndDust.DUST_RADIUS;
            assertTrue(dust[at + 5] < 0.1 || toGalaxy < Math.cos(Math.toRadians(17)), "lit dust over the galaxy");
        }
        assertArrayEquals(dust, EndDust.dust(), "the same dust in every game");
    }

    private static double[] lit(double[] direction) {
        double[] cell = EndDust.cell(direction, 0.5);
        return cell == null || cell[2] < 0.1 ? null : cell;
    }

    @Test
    void theGalaxyIsASpiralWithAWarmBrightMiddle() {
        double[] middle = EndDust.galaxyCell(0, 0, 0.5, 0);
        assertEquals(EndDust.GALAXY_LIGHT, middle[3], 0.0001);
        assertTrue(middle[0] > middle[2], "the middle is warm");
        assertNull(EndDust.galaxyCell(0.8, 0.8, 0.5, 0), "nothing outside the disc");
        // Around the middle the arms come and go: brighter and fainter cells at one distance.
        double faintest = 1;
        double brightest = 0;
        for (int step = 0; step < 72; step++) {
            double angle = Math.toRadians(step * 5);
            double[] cell = EndDust.galaxyCell(0.5 * Math.cos(angle), 0.5 * Math.sin(angle), 0.5, 0);
            double light = cell == null ? 0 : cell[3];
            faintest = Math.min(faintest, light);
            brightest = Math.max(brightest, light);
            if (cell != null) {
                assertTrue(cell[2] >= cell[0], "the arms are blue");
            }
        }
        assertTrue(brightest > faintest + 0.25, "arms between " + faintest + " and " + brightest);
        double[] knot = EndDust.galaxyCell(0.5, 0, 0.5, 0.95);
        double[] plain = EndDust.galaxyCell(0.5, 0, 0.5, 0);
        assertTrue(knot == null || plain == null || knot[3] == plain[3]);
    }

    @Test
    void theGalaxyStandsInOnePlaceAboveTheHorizon() {
        float[] galaxy = EndDust.galaxy();
        int cells = galaxy.length / (4 * EndDust.CORNER);
        assertTrue(cells > 200 && cells <= EndDust.GALAXY_CELLS * EndDust.GALAXY_CELLS, cells + " cells");
        double widest = 0;
        for (int at = 0; at < galaxy.length; at += EndDust.CORNER) {
            double far = Math.sqrt(galaxy[at] * galaxy[at] + galaxy[at + 1] * galaxy[at + 1]
                    + galaxy[at + 2] * galaxy[at + 2]);
            assertEquals(StarMap.RADIUS - 1, far, 0.01);
            double from = Math.acos(Math.min(1, (galaxy[at] * EndDust.GALAXY[0] + galaxy[at + 1] * EndDust.GALAXY[1]
                    + galaxy[at + 2] * EndDust.GALAXY[2]) / far));
            widest = Math.max(widest, from);
            assertTrue(galaxy[at + 1] > 0, "the galaxy is above the horizon");
            assertTrue(galaxy[at + 6] > 0 && galaxy[at + 6] <= EndDust.GALAXY_LIGHT + 0.0001);
        }
        assertTrue(widest <= EndDust.GALAXY_HALF + 0.01 && widest > EndDust.GALAXY_HALF * 0.6,
                "the galaxy reaches " + Math.toDegrees(widest) + " degrees from its middle");
        assertTrue(EndDust.GALAXY[0] < 0 && EndDust.GALAXY[1] > 0.4, "west of the middle island, well up");
        assertArrayEquals(galaxy, EndDust.galaxy(), "the same galaxy in every game");
    }
}
