package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * The cloud deck of Venus: a flat sheet of cells over the viewer that melts into the air at its rim, drifts with the
 * wind and rolls, has a pale patch toward the sun by day, and lightning that the night does not dim.
 */
class VenusAirTest {
    private static final double[] NOON = {0, 1, 0};
    private static final double[] MIDNIGHT = {0, -1, 0};
    /** A moment without lightning. */
    private static final double QUIET = quiet();

    private static double quiet() {
        for (double seconds = 0; seconds < 400; seconds += 0.5) {
            if (VenusAir.flashes(seconds, 0).length == 0) {
                return seconds;
            }
        }
        throw new AssertionError("lightning without end");
    }

    private static float[] deck(double seconds, double[] sun, double light) {
        float[] quads = new float[VenusAir.length()];
        return java.util.Arrays.copyOf(quads, VenusAir.deck(seconds, sun, light, quads));
    }

    private static float[] lightning(double seconds, double rain) {
        float[] quads = new float[VenusAir.lightningLength()];
        return java.util.Arrays.copyOf(quads, VenusAir.lightning(seconds, rain, quads));
    }

    @Test
    void theDeckIsAFlatSheetThatMeltsIntoTheAirAtItsRim() {
        float[] deck = deck(QUIET, MIDNIGHT, 1);
        assertEquals(0, deck.length % (4 * VenusAir.CORNER));
        // The corners of the sheet, beyond where it has melted away, are left out.
        assertTrue(deck.length < VenusAir.length() && deck.length > VenusAir.length() / 2);
        boolean pale = false;
        boolean dark = false;
        for (int at = 0; at < deck.length; at += VenusAir.CORNER) {
            assertEquals(VenusAir.HEIGHT, deck[at + 1], 0.0001);
            double far = Math.hypot(deck[at], deck[at + 2]);
            assertTrue(deck[at + 6] >= 0 && deck[at + 6] <= Math.max(VenusAir.PALE_SHARE, VenusAir.DARK_SHARE) + 0.001,
                    "a cell hides " + deck[at + 6] + " of the air");
            if (far >= VenusAir.FAR) {
                assertEquals(0, deck[at + 6], 0.0001);
            }
            if (deck[at + 6] > 0.2) {
                pale |= deck[at + 5] > 0.8;
                dark |= deck[at + 5] < 0.2;
            }
        }
        assertTrue(pale && dark, "the deck has paler and darker cells");
        // The sheet reaches past where it has melted away, whichever way the wind has moved it.
        assertTrue((VenusAir.CELLS / 2.0 - 1) * VenusAir.CELL >= VenusAir.FAR);
    }

    @Test
    void theDeckDriftsWithTheWindAndRolls() {
        long i = 12;
        long j = -7;
        // A cell of the cloud keeps its shade for a moment and has another some time later.
        assertEquals(VenusAir.shade(i, j, 100), VenusAir.shade(i, j, 100.05), 0.02);
        boolean rolled = false;
        for (int cell = 0; cell < 40; cell++) {
            rolled |= Math.abs(VenusAir.shade(cell, j, 100) - VenusAir.shade(cell, j, 160)) > 0.2;
            double shade = VenusAir.shade(cell, cell * 3, 100);
            assertTrue(shade >= -1 && shade <= 1);
        }
        assertTrue(rolled, "the cloud changes as it drifts");
        // The wind moves the sheet within a cell; past that, the cloud moves on by a whole cell of the sheet.
        for (double seconds = 0; seconds < 30; seconds += 0.37) {
            double[] drift = VenusAir.drift(seconds);
            assertTrue(drift[0] >= 0 && drift[0] < VenusAir.CELL && drift[1] >= 0 && drift[1] < VenusAir.CELL);
        }
        assertTrue(VenusAir.drifted(30)[0] > VenusAir.drifted(0)[0], "the wind blows to the east");
        assertTrue(VenusAir.drifted(30)[1] > VenusAir.drifted(0)[1], "and to the south");
        assertTrue(VenusAir.drift(0.5)[0] > VenusAir.drift(0.25)[0]);
    }

    @Test
    void theSunIsAPalePatchBehindTheDeckByDay() {
        float[] day = deck(QUIET, NOON, 1);
        float[] night = deck(QUIET, MIDNIGHT, 1);
        double overhead = 0;
        double aside = 0;
        for (int at = 0; at < day.length; at += VenusAir.CORNER) {
            double far = Math.hypot(day[at], day[at + 2]);
            double more = day[at + 6] - night[at + 6];
            assertTrue(more >= -0.0001, "the patch only adds to the deck");
            if (far < VenusAir.CELL) {
                overhead = Math.max(overhead, day[at + 6]);
            }
            if (far > 40) {
                aside = Math.max(aside, more);
            }
        }
        assertTrue(overhead > 0.7, "the patch hides most of the air toward the sun: " + overhead);
        assertEquals(0, aside, 0.0001);
    }

    @Test
    void lightningStrikesTwiceAndFadesAndTheNightDoesNotDimIt() {
        assertEquals(0, VenusAir.flash(-0.01), 0);
        assertEquals(1, VenusAir.flash(0.06), 0.0001);
        assertTrue(VenusAir.flash(0.18) < 0.3, "a dip between the strikes");
        assertTrue(VenusAir.flash(0.26) > 0.8, "the second strike");
        assertTrue(VenusAir.flash(0.8) < 0.1);
        assertEquals(0, VenusAir.flash(VenusAir.FLASH), 0);
        int clear = 0;
        int rain = 0;
        double struck = -1;
        for (double seconds = 0; seconds < 2000; seconds += 0.25) {
            double[][] flashes = VenusAir.flashes(seconds, 0);
            clear += flashes.length;
            rain += VenusAir.flashes(seconds, 1).length;
            for (double[] flash : flashes) {
                assertTrue(flash[3] > 0 && flash[3] <= 1);
                assertTrue(Math.hypot(flash[0], flash[1]) <= VenusAir.NEAR, "lightning where the deck shows");
                if (flash[3] > 0.8) {
                    struck = seconds;
                }
            }
        }
        assertTrue(clear > 0, "lightning under a clear deck");
        assertTrue(rain > 2 * clear, "more lightning in rain: " + rain + " against " + clear);
        assertTrue(struck >= 0);
        // The night dims the deck's cells; a flash is its own layer over them, as bright as by day.
        float[] night = deck(struck, MIDNIGHT, 0.125);
        for (int at = 0; at < night.length; at += VenusAir.CORNER) {
            assertTrue(night[at + 3] <= 0.13, "a cell at night");
        }
        float[] lit = lightning(struck, 0);
        assertTrue(lit.length > 0 && lit.length <= VenusAir.lightningLength());
        assertEquals(0, lightning(QUIET, 0).length);
        float most = 0;
        for (int at = 0; at < lit.length; at += VenusAir.CORNER) {
            assertEquals(VenusAir.HEIGHT, lit[at + 1], 0.0001);
            assertTrue(lit[at + 5] > 0.99, "lightning is pale violet");
            most = Math.max(most, lit[at + 6]);
        }
        assertTrue(most > 0.5 && most <= VenusAir.LIGHTNING_SHARE + 0.0001, "a flash hides " + most);
    }
}
