package io.github.cosmiobeans.cosmiocraft.client.sky;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * The pack's one star map: the same stars and the same Milky Way, in the same places, for every world that shows
 * them. Made from fixed numbers, so every game draws the same sky. The Milky Way is a band of square cells on the six
 * faces of the sky's cube, each of one color, about as large as a pixel of the game's own sun; the stars are small
 * squares in five colors, most of them faint, and half of them gathered along the band.
 *
 * <p>Nothing here touches the game: {@link StarSky} hands {@link #quads()} to the game to draw.
 */
public final class StarMap {
    /** Cells along one edge of a face of the sky's cube: one cell is about one degree wide. */
    public static final int FACE_CELLS = 96;
    /** How many steps of light a cell can have; a cell below the first step is left out. */
    public static final int CELL_STEPS = 12;
    public static final int STARS = 9000;
    /** How far from the viewer the map is drawn, as the game draws its own stars. */
    public static final float RADIUS = 100;
    /** Numbers for each corner in {@link #quads()}: x, y, z, red, green, blue and light. */
    public static final int CORNER = 7;
    /** How much of its light a twinkling star loses at its dimmest. */
    public static final double TWINKLE = 0.5;

    /** The direction at right angles to the Milky Way's band. */
    static final double[] POLE = unit(0.45, 0.55, -0.70);
    private static final double[] CENTER = unit(cross(POLE, new double[] {0, 1, 0}));
    private static final double[] SIDE = cross(POLE, CENTER);
    private static final double[][] STAR_COLORS = {
            {0.70, 0.80, 1.00}, {1.00, 1.00, 1.00}, {1.00, 0.95, 0.80}, {1.00, 0.80, 0.56}, {1.00, 0.60, 0.45}};
    private static final double[] STAR_SHARES = {0.15, 0.45, 0.70, 0.90, 1.00};
    private static final double[] WARM = {1.00, 0.90, 0.74};
    private static final double[] COOL = {0.66, 0.78, 1.00};
    private static final double[] GAS = {1.00, 0.32, 0.50};

    private StarMap() {
    }

    /**
     * One star: where it stands (a direction of length one), half the width of its square at a distance of 100, how
     * far the square is turned, its color (the strongest part is 1) and its light from 0 to 1.
     */
    public record Star(float x, float y, float z, float size, float turn, float red, float green, float blue,
            float light) {
    }

    /**
     * One cell of the Milky Way: its four corners (directions of length one, x, y and z of each in turn), its color
     * (the strongest part is 1) and its light from 0 to 1.
     */
    public record Cell(float[] corners, float red, float green, float blue, float light) {
    }

    public static List<Star> stars() {
        Random random = new Random(20261225L);
        List<Star> stars = new ArrayList<>(STARS);
        for (int n = 0; n < STARS; n++) {
            double[] at;
            if (n % 2 == 0) {
                at = unit(random.nextGaussian(), random.nextGaussian(), random.nextGaussian());
            } else {
                double lat = random.nextGaussian() * Math.toRadians(9);
                double lon = random.nextGaussian() * 1.5;
                at = add(scale(add(scale(CENTER, Math.cos(lon)), scale(SIDE, Math.sin(lon))), Math.cos(lat)),
                        scale(POLE, Math.sin(lat)));
            }
            // Each step of brightness has about three times the stars of the step before, as in a real sky.
            double magnitude = 6.8 + 2.0 * Math.log10(1.0 - random.nextDouble());
            double light = clamp(0.32 + 0.68 * (6.8 - magnitude) / 4.0, 0.32, 1.0);
            // No star is smaller than this: a smaller square flickers on a small window.
            double size = 0.12 + 0.05 * random.nextDouble() + 0.30 * Math.max(0.0, (3.6 - magnitude) / 6.0);
            double pick = random.nextDouble();
            int kind = 0;
            while (pick > STAR_SHARES[kind]) {
                kind++;
            }
            double[] color = STAR_COLORS[kind];
            stars.add(new Star((float) at[0], (float) at[1], (float) at[2], (float) Math.min(size, 0.45),
                    (float) (random.nextDouble() * Math.PI * 2), (float) color[0], (float) color[1], (float) color[2],
                    (float) light));
        }
        return stars;
    }

    public static List<Cell> milkyWay() {
        List<Cell> cells = new ArrayList<>();
        for (int face = 0; face < 6; face++) {
            for (int i = 0; i < FACE_CELLS; i++) {
                for (int j = 0; j < FACE_CELLS; j++) {
                    double[] color = glow(onFace(face, i + 0.5, j + 0.5));
                    double strongest = Math.max(color[0], Math.max(color[1], color[2]));
                    // A little unevenness from cell to cell, so the steps of light don't draw rings.
                    double uneven = (hash(i, j, face, 77) - 0.5) / CELL_STEPS;
                    int step = (int) Math.floor((Math.min(strongest, 0.9) + uneven) * CELL_STEPS / 0.9);
                    if (step < 1) {
                        continue;
                    }
                    float[] corners = new float[12];
                    double[][] at = {onFace(face, i, j), onFace(face, i + 1, j), onFace(face, i + 1, j + 1),
                            onFace(face, i, j + 1)};
                    for (int corner = 0; corner < 4; corner++) {
                        for (int axis = 0; axis < 3; axis++) {
                            corners[corner * 3 + axis] = (float) at[corner][axis];
                        }
                    }
                    cells.add(new Cell(corners, (float) (color[0] / strongest), (float) (color[1] / strongest),
                            (float) (color[2] / strongest), Math.min(step, CELL_STEPS) * 0.9f / CELL_STEPS));
                }
            }
        }
        return cells;
    }

    /**
     * The whole map as squares to draw: first the Milky Way's cells, then the stars over them. Four corners for each
     * square, {@link #CORNER} numbers for each corner, at {@link #RADIUS} from the viewer, and in the order that
     * faces a viewer in the middle.
     */
    public static float[] quads() {
        float[] cells = milkyWayQuads();
        float[] stars = starQuads(1)[0];
        float[] quads = new float[cells.length + stars.length];
        System.arraycopy(cells, 0, quads, 0, cells.length);
        System.arraycopy(stars, 0, quads, cells.length, stars.length);
        return quads;
    }

    /** The Milky Way alone, as squares like those of {@link #quads()}. */
    public static float[] milkyWayQuads() {
        List<Cell> cells = milkyWay();
        float[] quads = new float[cells.size() * 4 * CORNER];
        int at = 0;
        for (Cell cell : cells) {
            double[][] corners = new double[4][3];
            for (int corner = 0; corner < 4; corner++) {
                for (int axis = 0; axis < 3; axis++) {
                    corners[corner][axis] = cell.corners()[corner * 3 + axis] * RADIUS;
                }
            }
            at = put(quads, at, corners, cell.red(), cell.green(), cell.blue(), cell.light());
        }
        return quads;
    }

    /**
     * The stars alone, as squares like those of {@link #quads()}, dealt into this many groups by fixed numbers. Each
     * group has stars all over the sky, so groups that are drawn with a light of their own ({@link #twinkle}) make
     * the sky twinkle star by star and not part by part.
     */
    public static float[][] starQuads(int groups) {
        List<Star> stars = stars();
        Random random = new Random(20261226L);
        int[] group = new int[stars.size()];
        int[] sizes = new int[groups];
        for (int n = 0; n < group.length; n++) {
            group[n] = random.nextInt(groups);
            sizes[group[n]]++;
        }
        float[][] quads = new float[groups][];
        int[] at = new int[groups];
        for (int n = 0; n < groups; n++) {
            quads[n] = new float[sizes[n] * 4 * CORNER];
        }
        for (int n = 0; n < group.length; n++) {
            Star star = stars.get(n);
            double[] d = {star.x(), star.y(), star.z()};
            double[] right = unit(cross(Math.abs(d[1]) < 0.9 ? new double[] {0, 1, 0} : new double[] {1, 0, 0}, d));
            double[] up = cross(d, right);
            double cos = Math.cos(star.turn()) * star.size();
            double sin = Math.sin(star.turn()) * star.size();
            double[] a = add(scale(right, cos), scale(up, sin));
            double[] b = add(scale(right, -sin), scale(up, cos));
            double[] middle = scale(d, RADIUS);
            double[][] corners = {add(middle, add(scale(a, -1), scale(b, -1))), add(middle, add(a, scale(b, -1))),
                    add(middle, add(a, b)), add(middle, add(scale(a, -1), b))};
            at[group[n]] = put(quads[group[n]], at[group[n]], corners, star.red(), star.green(), star.blue(),
                    star.light());
        }
        return quads;
    }

    /**
     * The share of its light that a group of stars has at a time in seconds, from one less {@link #TWINKLE} to one.
     * A slow wave and a quick one, of other lengths in every group, so no two groups keep step.
     */
    public static double twinkle(int group, double seconds) {
        double slow = Math.sin(seconds * (1.1 + 0.37 * (group % 5)) + 2.4 * group);
        double quick = Math.sin(seconds * (3.9 + 0.61 * (group % 7)) + 1.7 * group);
        return 1 - TWINKLE * (0.5 + 0.5 * (0.65 * slow + 0.35 * quick));
    }

    private static int put(float[] quads, int at, double[][] corners, float red, float green, float blue,
            float light) {
        double[] normal = cross(add(corners[1], scale(corners[0], -1)), add(corners[2], scale(corners[0], -1)));
        boolean turned = dot(normal, corners[0]) > 0;
        for (int n = 0; n < 4; n++) {
            double[] corner = corners[turned ? (4 - n) % 4 : n];
            quads[at++] = (float) corner[0];
            quads[at++] = (float) corner[1];
            quads[at++] = (float) corner[2];
            quads[at++] = red;
            quads[at++] = green;
            quads[at++] = blue;
            quads[at++] = light;
        }
        return at;
    }

    /** The Milky Way's light in a direction: red, green and blue, each from 0 to about 1. */
    static double[] glow(double[] d) {
        double lat = Math.asin(clamp(dot(d, POLE), -1, 1));
        double lon = Math.atan2(dot(d, SIDE), dot(d, CENTER));
        double clouds = fbm(d[0] * 3, d[1] * 3, d[2] * 3, 5, 1);
        double fine = fbm(d[0] * 9, d[1] * 9, d[2] * 9, 4, 5);
        // Brightest and widest toward the middle of the galaxy.
        double bulge = Math.exp(-Math.pow(lon / 0.65, 2));
        double band = Math.exp(-Math.pow(lat / Math.toRadians(5.5 + 6.5 * bulge), 2));
        double light = band * (0.34 + 0.50 * bulge) * (0.15 + 1.7 * clouds) * (0.65 + 0.7 * fine);
        // A dark lane of dust wanders along the middle of the band.
        double laneAt = Math.toRadians(3.0) * (clouds - 0.5) * 2;
        double lane = Math.exp(-Math.pow((lat - laneAt) / Math.toRadians(2.2), 2)) * clamp((fine - 0.35) * 3, 0, 1);
        light *= 1 - 0.8 * lane;
        // Clouds of glowing gas, pink, here and there along the band.
        double gas = band * clamp((fbm(d[0] * 14, d[1] * 14, d[2] * 14, 3, 9) - 0.60) * 6, 0, 1) * (1 - lane);
        double[] color = new double[3];
        for (int part = 0; part < 3; part++) {
            color[part] = light * (COOL[part] + (WARM[part] - COOL[part]) * bulge) * 0.62 + gas * GAS[part] * 0.26;
        }
        return color;
    }

    /** A point on a face of the cube around the viewer, as a direction of length one; i and j count cells. */
    static double[] onFace(int face, double i, double j) {
        double a = 2.0 * i / FACE_CELLS - 1;
        double b = 2.0 * j / FACE_CELLS - 1;
        return switch (face) {
            case 0 -> unit(1, b, -a);
            case 1 -> unit(-1, b, a);
            case 2 -> unit(a, 1, -b);
            case 3 -> unit(a, -1, b);
            case 4 -> unit(a, b, 1);
            default -> unit(-a, b, -1);
        };
    }

    private static double fbm(double x, double y, double z, int octaves, int seed) {
        double strength = 0.5;
        double sum = 0;
        double weight = 0;
        for (int octave = 0; octave < octaves; octave++) {
            sum += strength * noise(x, y, z, seed + octave * 17);
            weight += strength;
            x = x * 2 + 11.3;
            y = y * 2 + 11.3;
            z = z * 2 + 11.3;
            strength *= 0.5;
        }
        return sum / weight;
    }

    private static double noise(double x, double y, double z, int seed) {
        long ix = (long) Math.floor(x);
        long iy = (long) Math.floor(y);
        long iz = (long) Math.floor(z);
        double u = smooth(x - ix);
        double v = smooth(y - iy);
        double w = smooth(z - iz);
        double x00 = mix(hash(ix, iy, iz, seed), hash(ix + 1, iy, iz, seed), u);
        double x10 = mix(hash(ix, iy + 1, iz, seed), hash(ix + 1, iy + 1, iz, seed), u);
        double x01 = mix(hash(ix, iy, iz + 1, seed), hash(ix + 1, iy, iz + 1, seed), u);
        double x11 = mix(hash(ix, iy + 1, iz + 1, seed), hash(ix + 1, iy + 1, iz + 1, seed), u);
        return mix(mix(x00, x10, v), mix(x01, x11, v), w);
    }

    private static double hash(long x, long y, long z, long seed) {
        long h = (x * 374761393L + y * 668265263L + z * 2147483647L + seed * 144665L) & 0xFFFFFFFFL;
        h = ((h ^ (h >>> 13)) * 1274126177L) & 0xFFFFFFFFL;
        h ^= h >>> 16;
        return (h & 0xFFFF) / 65535.0;
    }

    private static double smooth(double t) {
        return t * t * (3 - 2 * t);
    }

    private static double mix(double a, double b, double t) {
        return a + (b - a) * t;
    }

    private static double clamp(double value, double low, double high) {
        return Math.max(low, Math.min(high, value));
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

    private static double[] unit(double... a) {
        double length = Math.sqrt(dot(a, a));
        return new double[] {a[0] / length, a[1] / length, a[2] / length};
    }
}
