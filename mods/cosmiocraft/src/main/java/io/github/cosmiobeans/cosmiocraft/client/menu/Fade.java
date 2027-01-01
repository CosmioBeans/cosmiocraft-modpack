package io.github.cosmiobeans.cosmiocraft.client.menu;

import net.minecraft.util.Mth;

/**
 * The one change every button, slider and row of the menus makes under the pointer: from its plain look to its lit
 * one and back in {@link #NANOS}. What opens and closes takes the same time.
 */
public final class Fade {
    static final long NANOS = 110_000_000L;
    private float value;
    private long last;

    /** Steps toward lit or plain by the time since the last call; 0 is plain, 1 is lit. Called once a frame. */
    public float step(boolean lit) {
        return step(lit, System.nanoTime());
    }

    float step(boolean lit, long now) {
        // The first look at a part, and one after it was off the screen, shows it as it is.
        float by = last == 0 || now - last > 4 * NANOS ? 1 : (now - last) / (float) NANOS;
        last = now;
        value = Mth.clamp(value + (lit ? by : -by), 0, 1);
        return value;
    }

    /** As {@link #step}, slower toward the end: for what moves. */
    float eased(boolean open) {
        float left = 1 - step(open);
        return 1 - left * left;
    }

    /** A color between two, each with its opacity. */
    public static int mix(int plain, int lit, float value) {
        int mixed = 0;
        for (int shift = 0; shift < 32; shift += 8) {
            int from = plain >>> shift & 0xFF;
            int to = lit >>> shift & 0xFF;
            mixed |= Math.round(from + (to - from) * value) << shift;
        }
        return mixed;
    }
}
