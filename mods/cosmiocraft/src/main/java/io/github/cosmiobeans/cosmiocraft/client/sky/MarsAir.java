package io.github.cosmiobeans.cosmiocraft.client.sky;

/**
 * The air of Mars as its sky shows it: thin, and full of fine dust. By day the dust makes the sky butterscotch, paler
 * toward the horizon. Around a low sun it passes blue light on, so the sunset glows blue where the Overworld's glows
 * red. At night it dims the stars. This works out the sky's corners, the glow's squares and the glow's strength.
 *
 * <p>No Minecraft types here, so the plain unit tests cover it.
 */
public final class MarsAir {
    /** The floats of a corner of the glow: where it is, then its color with its light, as in {@link StarMap}. */
    public static final int CORNER = StarMap.CORNER;
    /** The floats of a corner of the sky: where it is, then the share of the sky's color it has, against the fog's. */
    public static final int SKY_CORNER = 4;
    /** Behind the stars and everything else in the sky. */
    static final double RADIUS = StarMap.RADIUS - 2;
    /** Through the dust at midnight: the share of their light in space that the stars keep, and the Milky Way's. */
    static final float STARS = 0.7F;
    static final float MILKY_WAY = 0.3F;
    /** How still the stars are, from 0 on the Overworld's ground to 1 in space: the air is thin. */
    static final float STILL = 0.5F;
    /** The sun's width from Mars against its width from Earth. */
    static final double SUN_WIDTH = 0.66;
    /** What the sky's color is multiplied by: Northstar's dusty rose becomes butterscotch. */
    private static final double[] TINT = {0.98, 0.94, 0.62};
    /** The heights of the sky's rings in degrees: close together at the horizon, where the color changes fastest. */
    private static final double[] HEIGHTS = {0, 2, 5, 9, 14, 21, 30, 42, 56, 72, 90};
    private static final int SIDES = 32;
    /** The glow's rings: degrees from the sun, and the light there. */
    private static final double[][] GLOW = {{0, 1.00}, {5, 0.86}, {11, 0.62}, {19, 0.38}, {30, 0.18}, {44, 0.06},
            {60, 0.00}};
    private static final double[] PALE = {0.80, 0.90, 1.00};
    private static final double[] BLUE = {0.36, 0.56, 0.96};
    /** Degrees from the sun at which the glow has lost its pale middle. */
    private static final double PALE_TO = 19;
    /** The glow's light at its strongest. */
    static final float GLOW_LIGHT = 0.85F;
    /**
     * The sun's heights, as the cosine of the time of day, between which the glow comes and goes: none above
     * {@code HIGH}, all of it from {@code LOW} down to {@code UNDER} below the horizon, none below {@code GONE}.
     */
    private static final double HIGH = 0.5;
    private static final double LOW = 0.08;
    private static final double UNDER = -0.06;
    private static final double GONE = -0.3;

    private MarsAir() {
    }

    /** The sky's color on Mars from the one Northstar gives its biomes. */
    public static double[] tint(double red, double green, double blue) {
        return new double[] {red * TINT[0], green * TINT[1], blue * TINT[2]};
    }

    /**
     * The share of the sky's color at a height, against the fog's at the horizon, as the shader packs mix the two on
     * a planet with air.
     *
     * @param up the sine of the height above the horizon
     */
    public static double rise(double up) {
        return Math.sqrt(Math.max(0, Math.min(1, up)));
    }

    /** The sky from the horizon to its top as squares, each corner with {@link #SKY_CORNER} floats. */
    public static float[] sky() {
        float[] quads = new float[(HEIGHTS.length - 1) * SIDES * 4 * SKY_CORNER];
        int at = 0;
        for (int ring = 0; ring + 1 < HEIGHTS.length; ring++) {
            for (int side = 0; side < SIDES; side++) {
                at = skyCorner(quads, at, side, HEIGHTS[ring]);
                at = skyCorner(quads, at, side + 1, HEIGHTS[ring]);
                at = skyCorner(quads, at, side + 1, HEIGHTS[ring + 1]);
                at = skyCorner(quads, at, side, HEIGHTS[ring + 1]);
            }
        }
        return quads;
    }

    private static int skyCorner(float[] quads, int at, int side, double degrees) {
        double height = Math.toRadians(degrees);
        double around = 2 * Math.PI * side / SIDES;
        quads[at] = (float) (RADIUS * Math.cos(height) * Math.cos(around));
        quads[at + 1] = (float) (RADIUS * Math.sin(height));
        quads[at + 2] = (float) (RADIUS * Math.cos(height) * Math.sin(around));
        quads[at + 3] = (float) rise(Math.sin(height));
        return at + SKY_CORNER;
    }

    /**
     * The glow around the sun as squares, each corner with {@link #CORNER} floats. The sun stands straight up here:
     * the squares are drawn in the sky as it has turned with the time of day, where up is the sun's place.
     */
    public static float[] glow() {
        float[] quads = new float[(GLOW.length - 1) * SIDES * 4 * CORNER];
        int at = 0;
        for (int ring = 0; ring + 1 < GLOW.length; ring++) {
            for (int side = 0; side < SIDES; side++) {
                at = glowCorner(quads, at, side, GLOW[ring]);
                at = glowCorner(quads, at, side + 1, GLOW[ring]);
                at = glowCorner(quads, at, side + 1, GLOW[ring + 1]);
                at = glowCorner(quads, at, side, GLOW[ring + 1]);
            }
        }
        return quads;
    }

    private static int glowCorner(float[] quads, int at, int side, double[] ring) {
        double from = Math.toRadians(ring[0]);
        double around = 2 * Math.PI * side / SIDES;
        double blue = Math.min(1, ring[0] / PALE_TO);
        quads[at] = (float) (RADIUS * Math.sin(from) * Math.cos(around));
        quads[at + 1] = (float) (RADIUS * Math.cos(from));
        quads[at + 2] = (float) (RADIUS * Math.sin(from) * Math.sin(around));
        for (int part = 0; part < 3; part++) {
            quads[at + 3 + part] = (float) (PALE[part] + (BLUE[part] - PALE[part]) * blue);
        }
        quads[at + 6] = (float) ring[1];
        return at + CORNER;
    }

    /**
     * The glow's light for a height of the sun, from 0 to {@link #GLOW_LIGHT}.
     *
     * @param sun the cosine of the time of day: 1 at noon, 0 with the sun at the horizon, -1 at midnight
     */
    public static float glow(double sun) {
        double low = 1 - smooth((sun - LOW) / (HIGH - LOW));
        double up = smooth((sun - GONE) / (UNDER - GONE));
        return (float) (GLOW_LIGHT * low * up);
    }

    private static double smooth(double value) {
        double held = Math.max(0, Math.min(1, value));
        return held * held * (3 - 2 * held);
    }
}
