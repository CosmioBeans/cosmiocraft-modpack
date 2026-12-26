package io.github.cosmiobeans.cosmiocraft.client.sky;

/**
 * Turns the flat square of a body in the sky (a sun, a planet, a moon) into a cube, as everything else in the game
 * is: three of its faces show, each with the body's picture, and the sun lights them, so a body has its phases from
 * where the sun stands. A sun shines by itself and can have its light around it, as three larger and fainter
 * cubes.
 *
 * <p>Nothing here touches the game: {@link CubeBodies} feeds it the squares that Northstar is about to draw.
 */
public final class SkyCubes {
    /** Numbers for each corner of a square: x, y, z and the place in the picture, u and v. */
    public static final int SQUARE_CORNER = 5;
    /** Numbers for each corner of a face: x, y, z, u, v, how bright (0 to 1) and how solid (0 to 1). */
    public static final int FACE_CORNER = 7;
    /** Half the width of a square, at the sky's distance of 100, below which a body stays a flat dot. */
    public static final float SMALLEST = 1.0f;

    /** Half the cube's edge as a share of half the square's width: the cube then covers about as much sky. */
    static final double EDGE = 0.72;
    /** How far the top of the cube leans toward the viewer. */
    static final double LEAN = Math.toRadians(24);
    /** The least light on a face that the sun does not reach, so that the picture can still be made out. */
    static final double SHADE = 0.26;
    /** A sun's light: how much larger than the sun each cube of it is, from the outermost in, and how solid. */
    static final double[][] GLOW = {{1.75, 0.06}, {1.45, 0.12}, {1.20, 0.20}};

    private static final int[][] FACES = {
            // The face's normal, its picture's direction to the right and downward: an axis from 1 to 3, negative
            // for the other way.
            {3, 1, 2}, {1, -3, 2}, {-3, -1, 2}, {-1, 3, 2}, {-2, 1, 3}, {2, 1, -3}};

    private SkyCubes() {
    }

    /** Half the width of a square. */
    public static float half(float[] square) {
        return (float) (length(side(square, 0, 1)) / 2);
    }

    /**
     * The faces of the cube that stands for a square, seen from the origin.
     *
     * @param square four corners of {@link #SQUARE_CORNER} numbers each: the first and second along the picture's
     *               top edge, the third and fourth back along its bottom edge
     * @param sun    the direction to the sun, of length one, or null for a body that shines by itself
     * @param turn   how far the cube is turned around its upright axis, in radians
     * @param glow   for a body that shines: whether its light is drawn around it
     * @return the faces that show, four corners of {@link #FACE_CORNER} numbers each; the faces of the light come
     *         first, the largest first
     */
    public static float[] faces(float[] square, double[] sun, double turn, boolean glow) {
        double[] middle = new double[3];
        for (int corner = 0; corner < 4; corner++) {
            for (int axis = 0; axis < 3; axis++) {
                middle[axis] += square[corner * SQUARE_CORNER + axis] / 4.0;
            }
        }
        double[] across = side(square, 0, 1);
        double half = length(across) / 2;
        double[] right = unit(across);
        double[] down = unit(side(square, 0, 3));
        double[] toViewer = unit(scale(middle, -1));
        double[] out = unit(cross(right, down));
        if (dot(out, toViewer) < 0) {
            out = scale(out, -1);
        }
        double cosTurn = Math.cos(turn);
        double sinTurn = Math.sin(turn);
        double cosLean = Math.cos(LEAN);
        double sinLean = Math.sin(LEAN);
        // The cube's three axes: turned around the upright one, then leaned so that its top shows.
        double[][] axes = {
                mix(right, down, out, cosTurn, -sinTurn * sinLean, -sinTurn * cosLean),
                mix(right, down, out, 0, cosLean, -sinLean),
                mix(right, down, out, sinTurn, cosTurn * sinLean, cosTurn * cosLean)};
        float u0 = square[3];
        float v0 = square[4];
        float u1 = square[SQUARE_CORNER + 3];
        float v1 = square[3 * SQUARE_CORNER + 4];
        double edge = half * EDGE;

        boolean lit = sun == null && glow;
        float[] faces = new float[(lit ? 1 + GLOW.length : 1) * 3 * 4 * FACE_CORNER];
        int at = 0;
        if (lit) {
            float u = (u0 + u1) / 2;
            float v = (v0 + v1) / 2;
            for (double[] step : GLOW) {
                at = cube(faces, at, middle, axes, edge * step[0], u, u, v, v, null, (float) step[1]);
            }
        }
        at = cube(faces, at, middle, axes, edge, u0, u1, v0, v1, sun, 1);
        return at == faces.length ? faces : java.util.Arrays.copyOf(faces, at);
    }

    /** The faces of one cube that show: at most three. A face's light is told by the sun, or 1 without one. */
    private static int cube(float[] faces, int at, double[] middle, double[][] axes, double edge, float u0,
            float u1, float v0, float v1, double[] sun, float solid) {
        int shown = 0;
        for (int[] face : FACES) {
            double[] normal = axis(axes, face[0]);
            double[] center = add(middle, scale(normal, edge));
            if (dot(normal, center) >= 0 || shown == 3) {
                continue;
            }
            shown++;
            double facing = Math.max(0, dot(normal, unit(scale(center, -1))));
            double light = solid < 1 ? 1 : sun == null ? 0.80 + 0.20 * facing
                    : (SHADE + (1 - SHADE) * Math.min(1, 1.35 * Math.max(0, dot(normal, sun)))) * (0.90 + 0.10 * facing);
            at = put(faces, at, center, axis(axes, face[1]), axis(axes, face[2]), edge, u0, u1, v0, v1, (float) light,
                    solid);
        }
        return at;
    }

    private static int put(float[] faces, int at, double[] center, double[] right, double[] down, double half,
            float u0, float u1, float v0, float v1, float light, float solid) {
        int[][] corners = {{-1, -1}, {1, -1}, {1, 1}, {-1, 1}};
        for (int[] corner : corners) {
            for (int axis = 0; axis < 3; axis++) {
                faces[at++] = (float) (center[axis] + half * (corner[0] * right[axis] + corner[1] * down[axis]));
            }
            faces[at++] = corner[0] < 0 ? u0 : u1;
            faces[at++] = corner[1] < 0 ? v0 : v1;
            faces[at++] = light;
            faces[at++] = solid;
        }
        return at;
    }

    private static double[] axis(double[][] axes, int which) {
        return which > 0 ? axes[which - 1] : scale(axes[-which - 1], -1);
    }

    private static double[] side(float[] square, int from, int to) {
        double[] side = new double[3];
        for (int axis = 0; axis < 3; axis++) {
            side[axis] = square[to * SQUARE_CORNER + axis] - square[from * SQUARE_CORNER + axis];
        }
        return side;
    }

    private static double[] mix(double[] a, double[] b, double[] c, double ofA, double ofB, double ofC) {
        return new double[] {a[0] * ofA + b[0] * ofB + c[0] * ofC, a[1] * ofA + b[1] * ofB + c[1] * ofC,
                a[2] * ofA + b[2] * ofB + c[2] * ofC};
    }

    private static double dot(double[] a, double[] b) {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    private static double[] cross(double[] a, double[] b) {
        return new double[] {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
    }

    private static double[] scale(double[] a, double by) {
        return new double[] {a[0] * by, a[1] * by, a[2] * by};
    }

    private static double[] add(double[] a, double[] b) {
        return new double[] {a[0] + b[0], a[1] + b[1], a[2] + b[2]};
    }

    private static double length(double[] a) {
        return Math.sqrt(dot(a, a));
    }

    private static double[] unit(double[] a) {
        return scale(a, 1 / length(a));
    }
}
