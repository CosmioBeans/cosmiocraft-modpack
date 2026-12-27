package io.github.cosmiobeans.cosmiocraft.client.sky;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class MarsAirTest {
    @Test
    void theSkyGoesFromTheFogsColorAtTheHorizonToItsOwnAtTheTop() {
        float[] sky = MarsAir.sky();
        float lowest = 1;
        float highest = 0;
        for (int at = 0; at < sky.length; at += MarsAir.SKY_CORNER) {
            double far = Math.sqrt(sky[at] * sky[at] + sky[at + 1] * sky[at + 1] + sky[at + 2] * sky[at + 2]);
            assertEquals(MarsAir.RADIUS, far, 0.01);
            assertTrue(sky[at + 1] >= 0, "a corner below the horizon");
            assertEquals(MarsAir.rise(sky[at + 1] / MarsAir.RADIUS), sky[at + 3], 0.001);
            if (sky[at + 1] < 0.001) {
                assertEquals(0, sky[at + 3], 0.001);
            }
            lowest = Math.min(lowest, sky[at + 1]);
            highest = Math.max(highest, sky[at + 1]);
        }
        assertEquals(0, lowest, 0.001);
        assertEquals(MarsAir.RADIUS, highest, 0.01);
        assertEquals(1, MarsAir.rise(1), 0);
        assertTrue(MarsAir.rise(0.5) > 0.5, "the sky's color takes over fast above the horizon");
    }

    @Test
    void theGlowIsAroundTheSunAndFadesOutToItsRim() {
        float[] glow = MarsAir.glow();
        float strongest = 0;
        for (int at = 0; at < glow.length; at += MarsAir.CORNER) {
            double far = Math.sqrt(glow[at] * glow[at] + glow[at + 1] * glow[at + 1] + glow[at + 2] * glow[at + 2]);
            assertEquals(MarsAir.RADIUS, far, 0.01);
            double fromSun = Math.toDegrees(Math.acos(glow[at + 1] / far));
            assertTrue(fromSun <= 60.01, "a corner " + fromSun + " degrees from the sun");
            assertTrue(glow[at + 5] > glow[at + 3], "the glow is blue");
            if (fromSun > 59.9) {
                assertEquals(0, glow[at + 6], 0.001);
            }
            if (fromSun < 0.1) {
                assertEquals(1, glow[at + 6], 0.001);
            }
            strongest = Math.max(strongest, glow[at + 6]);
        }
        assertEquals(1, strongest, 0.001);
    }

    @Test
    void theGlowComesWithALowSunAndGoesWithoutAJump() {
        assertEquals(0, MarsAir.glow(1), 0);
        assertEquals(0, MarsAir.glow(0.5), 0);
        assertEquals(0, MarsAir.glow(-0.3), 0);
        assertEquals(0, MarsAir.glow(-1), 0);
        assertEquals(MarsAir.GLOW_LIGHT, MarsAir.glow(0), 0.001);
        float before = MarsAir.glow(1);
        for (double sun = 1; sun >= -1; sun -= 0.002) {
            float light = MarsAir.glow(sun);
            assertTrue(light >= 0 && light <= MarsAir.GLOW_LIGHT);
            assertTrue(Math.abs(light - before) < 0.02, "a jump at " + sun);
            before = light;
        }
    }

    @Test
    void theSkyIsButterscotchAndTheStarsAreDimmerThanInSpace() {
        // Northstar's color for the sky of Mars.
        double[] sky = MarsAir.tint(0xDA / 255.0, 0xAE / 255.0, 0x9C / 255.0);
        assertTrue(sky[0] > sky[1] && sky[1] > sky[2] + 0.2, "more yellow than rose");
        assertTrue(MarsAir.STARS < 1 && MarsAir.MILKY_WAY < MarsAir.STARS);
        assertTrue(MarsAir.STILL > 0 && MarsAir.STILL < 1);
    }
}
