package io.github.cosmiobeans.cosmiocraft.client.sky;

/**
 * A meteor shower, as squares to draw over the night's sky so that their light adds to it. All of its meteors fly away
 * from one point high in the northeast, as those of a real shower do. Each is a row of squares: a white one in front
 * and a tail that gets smaller and fainter, cool or warm in color. It lights up, flies for about a second and goes out.
 *
 * <p>Everything is worked out from the time alone, so all players of a world see the same meteor at the same place.
 * The numbers are in the game's directions, with the viewer in the middle, as in {@link Aurora}. No Minecraft types
 * here, so the plain unit tests cover it.
 */
final class Meteors {
    /** Rows of meteors that each fly one after the other, apart from the other rows. */
    static final int ROWS = 5;
    /** Squares of one meteor. */
    static final int SQUARES = 20;
    static final float RADIUS = StarMap.RADIUS - 2;
    /** Seconds from the start of a row's meteor to the start of its next one. */
    private static final double EVERY = 5.5;
    /** The point the meteors fly away from: the degrees above the horizon, and from north toward the east. */
    private static final double POINT_HIGH = 58;
    private static final double POINT_EAST = 40;
    private static final double[] HEAD = {1.00, 1.00, 1.00};
    private static final double[][] TAILS = {{0.62, 0.86, 1.00}, {0.55, 1.00, 0.84}, {1.00, 0.86, 0.60}};
    /** Half the width of the square in front, and how much of it the last square has. */
    private static final double HALF = 0.0042;
    private static final double LAST = 0.35;

    private Meteors() {
    }

    /** How many numbers {@link #quads} writes. */
    static int length() {
        return ROWS * SQUARES * 4 * StarMap.CORNER;
    }

    /**
     * Writes the shower's squares at a time in seconds. The squares of a row without a meteor at that time have no
     * light.
     */
    static void quads(double seconds, float[] quads) {
        int at = 0;
        for (int row = 0; row < ROWS; row++) {
            double turn = seconds / EVERY + row / (double) ROWS;
            long number = (long) Math.floor(turn) * ROWS + row;
            double into = (turn - Math.floor(turn)) * EVERY;
            // The start within its turn, the flight's length in time and on the sky, and where it runs.
            double start = 0.2 + 3.2 * Aurora.dealt(number * 11 + 1);
            double lasts = 0.7 + 0.7 * Aurora.dealt(number * 11 + 2);
            double done = (into - start) / lasts;
            double direction = 2 * Math.PI * Aurora.dealt(number * 11 + 3);
            double from = Math.toRadians(8 + 34 * Aurora.dealt(number * 11 + 4));
            double way = Math.toRadians(18 + 20 * Aurora.dealt(number * 11 + 5));
            double tail = Math.toRadians(6 + 5 * Aurora.dealt(number * 11 + 6));
            double strong = 0.55 + 0.45 * Aurora.dealt(number * 11 + 7);
            double[] color = TAILS[(int) (Aurora.dealt(number * 11 + 8) * TAILS.length)];
            boolean flies = done > 0 && done < 1;
            // It lights up quickly and goes out over the last third of its way.
            double light = flies ? strong * Math.min(1, done / 0.12) * Math.min(1, (1 - done) / 0.34) : 0;
            double head = from + way * Math.max(0, Math.min(1, done));
            for (int square = 0; square < SQUARES; square++) {
                double back = square / (double) SQUARES;
                double angle = Math.max(from, head - tail * back);
                double half = HALF * (1 - (1 - LAST) * back);
                double left = 1 - back;
                at = square(quads, at, angle, direction, half, square == 0 ? HEAD : color,
                        light * (square == 0 ? 1 : 0.8 * left * left));
            }
        }
    }

    /** One square on the sky, {@code angle} away from the shower's point toward {@code direction}. */
    private static int square(float[] quads, int at, double angle, double direction, double half, double[] color,
            double light) {
        double high = Math.toRadians(POINT_HIGH);
        double east = Math.toRadians(POINT_EAST);
        double[] point = {Math.cos(high) * Math.sin(east), Math.sin(high), -Math.cos(high) * Math.cos(east)};
        // Two directions across the point: level, and up from there.
        double[] level = {Math.cos(east), 0, Math.sin(east)};
        double[] up = cross(level, point);
        double[] away = new double[3];
        double[] beside = new double[3];
        for (int axis = 0; axis < 3; axis++) {
            away[axis] = Math.cos(direction) * level[axis] + Math.sin(direction) * up[axis];
            beside[axis] = -Math.sin(direction) * level[axis] + Math.cos(direction) * up[axis];
        }
        double[] place = new double[3];
        double[] along = new double[3];
        for (int axis = 0; axis < 3; axis++) {
            place[axis] = Math.cos(angle) * point[axis] + Math.sin(angle) * away[axis];
            along[axis] = -Math.sin(angle) * point[axis] + Math.cos(angle) * away[axis];
        }
        double[][] corners = new double[4][3];
        int[][] sides = {{-1, -1}, {1, -1}, {1, 1}, {-1, 1}};
        for (int corner = 0; corner < 4; corner++) {
            double length = 0;
            for (int axis = 0; axis < 3; axis++) {
                corners[corner][axis] = place[axis] + half * (sides[corner][0] * along[axis] + sides[corner][1] * beside[axis]);
                length += corners[corner][axis] * corners[corner][axis];
            }
            length = Math.sqrt(length);
            for (int axis = 0; axis < 3; axis++) {
                corners[corner][axis] *= RADIUS / length;
            }
        }
        return Aurora.put(quads, at, corners, color, new double[] {light, light, light, light});
    }

    private static double[] cross(double[] a, double[] b) {
        return new double[] {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
    }
}
