package io.github.cosmiobeans.cosmiocraft.client.sky;

/**
 * The night light of the Aether's sky, as squares to draw over a dark sky so that their light adds to it: a violet
 * haze, strongest at the horizon, and an aurora across the north.
 *
 * <p>The aurora is three curtains that hang in the air to the north of the viewer, one behind the other: the farthest
 * is pale gold and low in the sky, the two nearer ones are mint, and the nearest reaches up to the top of the sky. A
 * curtain is a row of upright columns of one color each, all as wide as each other for the viewer, so it is made of
 * rays. Every column has a light and a height of its own that rise and fall slowly, the row sways, and the whole
 * aurora grows and fades over about a minute, never to nothing. All of it is worked out from the time alone, so the
 * same moment gives the same sky.
 *
 * <p>The numbers are in the game's directions (east is +x, up is +y, south is +z), with the viewer in the middle. No
 * Minecraft types here, so the plain unit tests cover it.
 */
public final class Aurora {
    /** Numbers for each corner, as in {@link StarMap}: the place, the color and the light. */
    public static final int CORNER = StarMap.CORNER;
    /** How far from the viewer the squares are: just in front of the stars. */
    public static final float RADIUS = StarMap.RADIUS - 1;
    /** The columns of one curtain. */
    public static final int COLUMNS = 96;
    /** The most light a column has. */
    public static final float LIGHT = 0.8F;
    /** The least and the most of the aurora's light as it grows and fades. */
    public static final double FAINT = 0.45;

    private static final double[] MINT = {0.45, 1.00, 0.78};
    private static final double[] GOLD = {1.00, 0.84, 0.46};
    private static final double[] VIOLET = {0.55, 0.34, 1.00};
    /** Below a curtain's edge its light ends over this height, so the edge is not a hard line. */
    private static final double HEM = 2.5;
    private static final Curtain[] CURTAINS = {
            new Curtain(GOLD, 0.80, 175, 62, 36, 60, 12, 0.31),
            new Curtain(MINT, 1.00, 96, 70, 40, 78, 8, 1.87),
            new Curtain(MINT, 0.85, 38, 76, 46, 92, 4, 4.13)};
    /** The haze: the height above the horizon in degrees and the light there. */
    private static final double[][] HAZE = {{-24, 0.00}, {-8, 0.12}, {2, 0.18}, {14, 0.13}, {32, 0.08}, {58, 0.05},
            {90, 0.04}};
    private static final int HAZE_SIDES = 24;

    private Aurora() {
    }

    /**
     * One curtain.
     *
     * @param light  its share of the aurora's light
     * @param north  how far to the north it hangs
     * @param spread how far it goes to the east and to the west of north for the viewer, in degrees
     * @param bottom the height of its lower edge
     * @param height its tallest column
     * @param sway   how far it moves to the north and back
     * @param seed   what sets it apart from the others
     */
    private record Curtain(double[] color, double light, double north, double spread, double bottom, double height,
            double sway, double seed) {
    }

    /** The squares of the haze: four corners each, {@link #CORNER} numbers for each corner. */
    public static float[] haze() {
        float[] quads = new float[(HAZE.length - 1) * HAZE_SIDES * 4 * CORNER];
        int at = 0;
        for (int ring = 0; ring + 1 < HAZE.length; ring++) {
            for (int side = 0; side < HAZE_SIDES; side++) {
                double[][] corners = {onSky(side, HAZE[ring][0]), onSky(side + 1, HAZE[ring][0]),
                        onSky(side + 1, HAZE[ring + 1][0]), onSky(side, HAZE[ring + 1][0])};
                double[] lights = {HAZE[ring][1], HAZE[ring][1], HAZE[ring + 1][1], HAZE[ring + 1][1]};
                at = put(quads, at, corners, VIOLET, lights);
            }
        }
        return quads;
    }

    private static double[] onSky(int side, double degrees) {
        double around = 2 * Math.PI * side / HAZE_SIDES;
        double up = Math.toRadians(degrees);
        return new double[] {RADIUS * Math.cos(up) * Math.sin(around), RADIUS * Math.sin(up),
                RADIUS * Math.cos(up) * Math.cos(around)};
    }

    /** How many numbers {@link #curtains} writes. */
    public static int length() {
        return CURTAINS.length * COLUMNS * 2 * 4 * CORNER;
    }

    /** The aurora's squares at a time in seconds, as new numbers. */
    public static float[] curtains(double seconds) {
        float[] quads = new float[length()];
        curtains(seconds, quads);
        return quads;
    }

    /**
     * Writes the aurora's squares at a time in seconds: for every column its hem and, above that, the column itself,
     * which fades out toward its top.
     */
    public static void curtains(double seconds, float[] quads) {
        double strength = strength(seconds);
        int at = 0;
        for (Curtain curtain : CURTAINS) {
            for (int column = 0; column < COLUMNS; column++) {
                // From -1 in the west to 1 in the east.
                double left = 2.0 * column / COLUMNS - 1;
                double right = 2.0 * (column + 1) / COLUMNS - 1;
                double middle = (left + right) / 2;
                // A curtain ends softly at both of its sides.
                double end = smooth(Math.min(1, (1 - Math.abs(middle)) / 0.3));
                // Wide patches of light that wander, and in them the rays: columns that differ from their neighbors.
                double slow = noise(column * 0.09 + seconds * 0.045 + curtain.seed * 7);
                double quick = noise(column * 0.71 - seconds * 0.22 + curtain.seed * 13);
                double light = LIGHT * curtain.light * strength * end * (0.25 + 0.75 * slow)
                        * (0.35 + 0.65 * quick * quick);
                double top = curtain.bottom + curtain.height * (0.8 + 0.2 * quick)
                        * (0.45 + 0.55 * noise(column * 0.07 + seconds * 0.03 + curtain.seed * 5));
                double[] a = onCurtain(curtain, left, seconds);
                double[] b = onCurtain(curtain, right, seconds);
                at = put(quads, at, new double[][] {raised(a, curtain.bottom - HEM), raised(b, curtain.bottom - HEM),
                        raised(b, curtain.bottom), raised(a, curtain.bottom)}, curtain.color,
                        new double[] {0, 0, light, light});
                at = put(quads, at, new double[][] {raised(a, curtain.bottom), raised(b, curtain.bottom),
                        raised(b, top), raised(a, top)}, curtain.color, new double[] {light, light, 0, 0});
            }
        }
    }

    /** The share of its light that the whole aurora has at a time, from {@link #FAINT} to one. */
    public static double strength(double seconds) {
        return FAINT + (1 - FAINT) * noise(seconds * 0.02 + 3.7);
    }

    /**
     * A place on the ground below a curtain: east and south of the viewer. The curtain runs from west to east, and
     * its columns are told by the direction the viewer sees them in.
     */
    private static double[] onCurtain(Curtain curtain, double across, double seconds) {
        double sway = Math.sin(2 * Math.PI * (0.8 * across + 0.013 * seconds + curtain.seed))
                + 0.5 * Math.sin(2 * Math.PI * (1.9 * across - 0.021 * seconds + 2 * curtain.seed));
        double north = curtain.north + curtain.sway * sway;
        return new double[] {north * Math.tan(Math.toRadians(curtain.spread * across)), -north};
    }

    /** That place at a height, as the viewer sees it on the sky. */
    private static double[] raised(double[] ground, double height) {
        double length = Math.sqrt(ground[0] * ground[0] + height * height + ground[1] * ground[1]);
        return new double[] {RADIUS * ground[0] / length, RADIUS * height / length, RADIUS * ground[1] / length};
    }

    /** A number from 0 to 1 that changes smoothly with its place and is the same for the same place. */
    static double noise(double at) {
        long whole = (long) Math.floor(at);
        double part = smooth(at - whole);
        return dealt(whole) * (1 - part) + dealt(whole + 1) * part;
    }

    /** A number from 0 to 1 dealt to a whole one: always the same, and with no order from one to the next. */
    static double dealt(long n) {
        long mixed = n * 0x9E3779B97F4A7C15L;
        mixed ^= mixed >>> 29;
        mixed *= 0xBF58476D1CE4E5B9L;
        mixed ^= mixed >>> 32;
        return (mixed >>> 11) / (double) (1L << 53);
    }

    private static double smooth(double part) {
        return part * part * (3 - 2 * part);
    }

    /** One square with a light for each corner, in the order that faces a viewer in the middle. */
    static int put(float[] quads, int at, double[][] corners, double[] color, double[] lights) {
        double[] a = {corners[1][0] - corners[0][0], corners[1][1] - corners[0][1], corners[1][2] - corners[0][2]};
        double[] b = {corners[3][0] - corners[0][0], corners[3][1] - corners[0][1], corners[3][2] - corners[0][2]};
        double toward = (a[1] * b[2] - a[2] * b[1]) * corners[0][0] + (a[2] * b[0] - a[0] * b[2]) * corners[0][1]
                + (a[0] * b[1] - a[1] * b[0]) * corners[0][2];
        for (int n = 0; n < 4; n++) {
            int corner = toward > 0 ? (4 - n) % 4 : n;
            quads[at++] = (float) corners[corner][0];
            quads[at++] = (float) corners[corner][1];
            quads[at++] = (float) corners[corner][2];
            quads[at++] = (float) color[0];
            quads[at++] = (float) color[1];
            quads[at++] = (float) color[2];
            quads[at++] = (float) lights[corner];
        }
        return at;
    }
}
