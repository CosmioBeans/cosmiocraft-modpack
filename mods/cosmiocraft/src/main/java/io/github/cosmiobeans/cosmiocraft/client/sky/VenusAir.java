package io.github.cosmiobeans.cosmiocraft.client.sky;

/**
 * The air of Venus as its sky shows it: no sky at all, only the underside of a deck of sulfur clouds. The deck is a
 * flat sheet of square cells over the viewer, as the game's own clouds are. The cells drift with the wind and roll,
 * paler and darker than the air around them; where the sun stands behind the deck, a pale patch shows, and now and
 * then lightning lights a part of the deck from within. This works out the cells for a moment.
 *
 * <p>Each cell is a share of a color to lay over the air's own color, so the deck melts into the air toward the
 * horizon. The sheet is worked out where the wind has taken it by whole cells; {@link #drift} tells the rest of the
 * way, so it can be worked out a few times a second and still move with every frame.
 *
 * <p>No Minecraft types here, so the plain unit tests cover it.
 */
public final class VenusAir {
    /** The floats of a corner: where it is, then its color with its share, as in {@link StarMap}. */
    public static final int CORNER = StarMap.CORNER;
    /** The cells along a side of the deck. */
    static final int CELLS = 102;
    /** A cell's width and the deck's height over the viewer, in the sky's own measure. */
    static final double CELL = 2.0;
    static final double HEIGHT = 16;
    /** How far from the point over the viewer the deck starts to melt into the air, and where it is gone. */
    static final double NEAR = 44;
    static final double FAR = 100;
    /** The cells the wind takes the deck in a second, to the east and to the south. */
    private static final double WIND_EAST = 0.50;
    private static final double WIND_SOUTH = 0.29;
    /** How much of the air's color a cell hides at its palest and at its darkest. */
    static final double PALE_SHARE = 0.60;
    static final double DARK_SHARE = 0.62;
    private static final double[] PALE = {1.00, 0.99, 0.86};
    private static final double[] DARK = {0.56, 0.37, 0.08};
    /** The sun's patch: its color, the most of the air's color it hides, and how far from the sun it reaches. */
    private static final double[] SUN = {1.00, 0.99, 0.88};
    static final double SUN_SHARE = 0.62;
    private static final double SUN_REACH = Math.cos(Math.toRadians(36));
    /** Lightning: its color, which the night does not dim, and the most it hides. */
    private static final double[] LIGHTNING = {0.90, 0.88, 1.00};
    static final double LIGHTNING_SHARE = 0.90;
    /** The seconds in which one flash may start, how long a flash lasts, and the three rows of such times. */
    static final double SLOT = 4.0;
    static final double FLASH = 0.86;
    private static final int ROWS = 3;
    /** How far a flash reaches at its least and at its most. */
    private static final double REACH = 7;
    private static final double MORE_REACH = 7;
    /** The chance of a flash in a slot under a clear deck, and what rain adds to it. */
    static final double CHANCE = 0.15;
    static final double CHANCE_IN_RAIN = 0.60;

    private VenusAir() {
    }

    /** The most floats the deck has. */
    public static int length() {
        return CELLS * CELLS * 4 * CORNER;
    }

    /** The most floats the lightning has. */
    public static int lightningLength() {
        int across = 2 * (int) Math.ceil((REACH + MORE_REACH) / CELL) + 2;
        return ROWS * across * across * 4 * CORNER;
    }

    /** How many whole cells the wind has taken the deck by a time, to the east and to the south. */
    public static long[] drifted(double seconds) {
        return new long[] {(long) Math.floor(seconds * WIND_EAST), (long) Math.floor(seconds * WIND_SOUTH)};
    }

    /** How far past those whole cells the wind has taken the deck, to the east and to the south. */
    public static double[] drift(double seconds) {
        long[] whole = drifted(seconds);
        return new double[] {(seconds * WIND_EAST - whole[0]) * CELL, (seconds * WIND_SOUTH - whole[1]) * CELL};
    }

    /**
     * The deck at a moment, without its lightning, where the wind has taken it by whole cells.
     *
     * @param seconds the time
     * @param sun     the direction to the sun, of length one, in the sky as it stands over the land
     * @param light   the light of the air, from 1 by day down to what the night leaves
     * @param quads   takes the cells: four corners each, {@link #CORNER} floats for each corner
     * @return the floats written
     */
    public static int deck(double seconds, double[] sun, double light, float[] quads) {
        long[] whole = drifted(seconds);
        // The patch fades as the sun goes down to the horizon, where the deck itself has melted into the air.
        double sunUp = smooth(sun[1] / 0.3);
        double[] color = new double[4];
        int at = 0;
        for (int i = 0; i < CELLS; i++) {
            double x = (i - CELLS / 2.0) * CELL;
            for (int j = 0; j < CELLS; j++) {
                double z = (j - CELLS / 2.0) * CELL;
                double middleX = x + CELL / 2;
                double middleZ = z + CELL / 2;
                if (middleX * middleX + middleZ * middleZ > (FAR + CELL) * (FAR + CELL)) {
                    continue;
                }
                color[3] = 0;
                double shade = shade(i - whole[0], j - whole[1], seconds);
                if (shade > 0) {
                    over(color, PALE, light, PALE_SHARE * shade);
                } else {
                    over(color, DARK, light, DARK_SHARE * -shade);
                }
                if (sunUp > 0) {
                    double far = Math.sqrt(middleX * middleX + HEIGHT * HEIGHT + middleZ * middleZ);
                    double toSun = (middleX * sun[0] + HEIGHT * sun[1] + middleZ * sun[2]) / far;
                    double patch = smooth((toSun - SUN_REACH) / (1 - SUN_REACH));
                    over(color, SUN, Math.max(light, 0.3), SUN_SHARE * patch * patch * sunUp);
                }
                at = cell(quads, at, x, z, color);
            }
        }
        return at;
    }

    /**
     * The cells that lightning lights at a moment, to draw over the deck, on the deck's own cells.
     *
     * @param rain  how much it rains, from 0 to 1
     * @param quads takes the cells, as {@link #deck} gives them
     * @return the floats written: none between the flashes
     */
    public static int lightning(double seconds, double rain, float[] quads) {
        double[] drift = drift(seconds);
        double[] color = new double[4];
        int at = 0;
        for (double[] flash : flashes(seconds, rain)) {
            // The flash stands still in the sky; the cells it lights are the deck's, which the wind has moved.
            int fromI = (int) Math.floor((flash[0] - drift[0] - flash[2]) / CELL + CELLS / 2.0);
            int toI = (int) Math.ceil((flash[0] - drift[0] + flash[2]) / CELL + CELLS / 2.0);
            int fromJ = (int) Math.floor((flash[1] - drift[1] - flash[2]) / CELL + CELLS / 2.0);
            int toJ = (int) Math.ceil((flash[1] - drift[1] + flash[2]) / CELL + CELLS / 2.0);
            for (int i = fromI; i < toI; i++) {
                double x = (i - CELLS / 2.0) * CELL;
                for (int j = fromJ; j < toJ; j++) {
                    double z = (j - CELLS / 2.0) * CELL;
                    double away = Math.hypot(x + CELL / 2 + drift[0] - flash[0], z + CELL / 2 + drift[1] - flash[1])
                            / flash[2];
                    if (away >= 1 || at + 4 * CORNER > quads.length) {
                        continue;
                    }
                    color[3] = 0;
                    // The cloud's own shapes show in the light: some cells take more of it than others.
                    double takes = 0.55 + 0.45 * StarMap.hash(i, j, 7, 41);
                    over(color, LIGHTNING, 1,
                            LIGHTNING_SHARE * flash[3] * takes * (1 - away * away) * (1 - away * away));
                    at = cell(quads, at, x, z, color);
                }
            }
        }
        return at;
    }

    /**
     * How pale or dark a cell of the cloud is, from -1 to 1. Large shapes and small ones move through each other, so
     * the deck rolls as it drifts.
     *
     * @param i the cell's place in the cloud, which the wind does not change
     */
    static double shade(long i, long j, double seconds) {
        double large = StarMap.noise(i * 0.068, j * 0.068, seconds * 0.030, 3);
        double small = StarMap.noise(i * 0.184 + 7, j * 0.184, seconds * 0.055, 11);
        double fine = StarMap.noise(i * 0.49, j * 0.49 + 3, seconds * 0.090, 19);
        // More of the underside is in shade than is pale.
        return Math.max(-1, Math.min(1, (0.52 * large + 0.32 * small + 0.16 * fine - 0.54) * 4.4));
    }

    /**
     * The flashes of lightning at a moment: for each, where it is under the deck (east and south of the viewer), how
     * far it reaches and its light from 0 to 1.
     */
    static double[][] flashes(double seconds, double rain) {
        double[][] found = new double[ROWS][];
        int count = 0;
        for (int row = 0; row < ROWS; row++) {
            double time = seconds + row * SLOT / ROWS;
            long slot = (long) Math.floor(time / SLOT);
            if (StarMap.hash(slot, row, 1, 41) >= CHANCE + CHANCE_IN_RAIN * rain) {
                continue;
            }
            double since = time - slot * SLOT - StarMap.hash(slot, row, 2, 41) * (SLOT - FLASH);
            double light = flash(since);
            if (light <= 0) {
                continue;
            }
            // Anywhere under the part of the deck that has not melted into the air.
            double around = StarMap.hash(slot, row, 3, 41) * Math.PI * 2;
            double away = Math.sqrt(StarMap.hash(slot, row, 4, 41)) * NEAR;
            found[count++] = new double[] {away * Math.cos(around), away * Math.sin(around),
                    REACH + MORE_REACH * StarMap.hash(slot, row, 5, 41), light};
        }
        return count == ROWS ? found : java.util.Arrays.copyOf(found, count);
    }

    /** A flash's light over its time: a strike, a dip, a second and weaker strike, and its fading. */
    static double flash(double since) {
        if (since < 0 || since >= FLASH) {
            return 0;
        }
        if (since < 0.06) {
            return since / 0.06;
        }
        if (since < 0.18) {
            return 1 - 0.75 * (since - 0.06) / 0.12;
        }
        if (since < 0.26) {
            return 0.25 + 0.60 * (since - 0.18) / 0.08;
        }
        return 0.85 * (1 - (since - 0.26) / (FLASH - 0.26));
    }

    /** Lays a color over what a cell has so far: its red, green and blue, and how much of the air it hides. */
    private static void over(double[] cell, double[] color, double light, double share) {
        if (share <= 0) {
            return;
        }
        double hidden = cell[3] + share - cell[3] * share;
        for (int part = 0; part < 3; part++) {
            cell[part] = (cell[part] * cell[3] * (1 - share) + color[part] * light * share) / hidden;
        }
        cell[3] = hidden;
    }

    private static int cell(float[] quads, int at, double x, double z, double[] color) {
        at = corner(quads, at, x, z, color);
        at = corner(quads, at, x + CELL, z, color);
        at = corner(quads, at, x + CELL, z + CELL, color);
        return corner(quads, at, x, z + CELL, color);
    }

    private static int corner(float[] quads, int at, double x, double z, double[] color) {
        double melted = 1 - smooth((Math.sqrt(x * x + z * z) - NEAR) / (FAR - NEAR));
        quads[at] = (float) x;
        quads[at + 1] = (float) HEIGHT;
        quads[at + 2] = (float) z;
        quads[at + 3] = (float) color[0];
        quads[at + 4] = (float) color[1];
        quads[at + 5] = (float) color[2];
        quads[at + 6] = (float) (color[3] * melted);
        return at + CORNER;
    }

    private static double smooth(double value) {
        double held = Math.max(0, Math.min(1, value));
        return held * held * (3 - 2 * held);
    }
}
