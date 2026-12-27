package io.github.cosmiobeans.cosmiocraft.client.sky;

import java.util.ArrayList;
import java.util.List;

/**
 * What the End's sky shows over its own dark violet: no stars, since the End lies outside the galaxy the other worlds
 * are in. Clouds of dust, lit violet and magenta along a band and dark where they are thick, and that galaxy itself,
 * far off: a spiral seen at a slant, always in the same place over the middle island's west. The band lies around
 * the galaxy at a right angle to it, so the dust leaves the sky around the galaxy clear and drifts around it. Both
 * are squares, as the star map's Milky Way is. This works out the squares.
 *
 * <p>No Minecraft types here, so the plain unit tests cover it.
 */
public final class EndDust {
    /** The floats of a corner: where it is, then its color with its light, as in {@link StarMap}. */
    public static final int CORNER = StarMap.CORNER;
    /** The dust's cells along the side of a face of the cube around the viewer: each is two of the Milky Way's. */
    static final int FACE = StarMap.FACE_CELLS / 2;
    /** How many steps of light a cell can have; a cell below the first step is left out. */
    static final int STEPS = 8;
    /** The most of the sky behind it that a lit cell hides, and a dark one. */
    static final double LIT = 0.55;
    static final double DARK = 0.62;
    /** Behind the galaxy. */
    static final double DUST_RADIUS = StarMap.RADIUS - 2;
    /** Where the galaxy stands: west of the middle island and a little north, 35 degrees up. */
    public static final double[] GALAXY = StarMap.unit(-0.78, 0.58, -0.22);
    /** The direction at right angles to the band the dust is lit along; the dust drifts around it. */
    public static final double[] POLE = GALAXY;
    private static final double BAND = Math.toRadians(32);
    /** The degrees from the galaxy within which no dust is lit, and from which on it has all of its light. */
    private static final double CLEAR = Math.toRadians(20);
    private static final double CLEAR_TO = Math.toRadians(42);
    private static final double[] VIOLET = {0.56, 0.36, 1.00};
    private static final double[] MAGENTA = {1.00, 0.38, 0.82};
    /** The green of an eye of ender, where the dust is brightest in a few places. */
    private static final double[] TEAL = {0.36, 0.92, 0.80};
    private static final double[] PALE = {0.90, 0.80, 1.00};
    private static final double[] VOID = {0.03, 0.01, 0.06};

    /** Half the galaxy's width in the sky, how far its long side leans from level, and how far the disc is tipped. */
    static final double GALAXY_HALF = Math.toRadians(15);
    private static final double LEAN = Math.toRadians(25);
    private static final double TIP = Math.toRadians(54);
    /** The galaxy's cells along a side, and its steps of light. */
    static final int GALAXY_CELLS = 46;
    static final int GALAXY_STEPS = 10;
    /** The most light a cell of the galaxy has. */
    static final double GALAXY_LIGHT = 0.95;
    private static final double[] CORE = {1.00, 0.93, 0.78};
    private static final double[] ARM = {0.70, 0.74, 1.00};
    private static final double[] KNOT = {1.00, 0.55, 0.80};

    private EndDust() {
    }

    /** The dust as squares: four corners each, {@link #CORNER} floats for each corner. */
    public static float[] dust() {
        List<float[]> cells = new ArrayList<>();
        for (int face = 0; face < 6; face++) {
            for (int i = 0; i < FACE; i++) {
                for (int j = 0; j < FACE; j++) {
                    double[] cell = cell(StarMap.onFace(face, 2 * i + 1, 2 * j + 1), StarMap.hash(i, j, face, 83));
                    if (cell == null) {
                        continue;
                    }
                    double[][] corners = {StarMap.onFace(face, 2 * i, 2 * j), StarMap.onFace(face, 2 * i + 2, 2 * j),
                            StarMap.onFace(face, 2 * i + 2, 2 * j + 2), StarMap.onFace(face, 2 * i, 2 * j + 2)};
                    float[] quad = new float[4 * CORNER];
                    StarMap.put(quad, 0, scaled(corners, DUST_RADIUS), (float) cell[0], (float) cell[1],
                            (float) cell[2], (float) cell[3]);
                    cells.add(quad);
                }
            }
        }
        return joined(cells);
    }

    /**
     * The dust in a direction: red, green, blue and how much of the sky behind it the cell hides, or null where the
     * sky stays clear.
     *
     * @param uneven a number from 0 to 1 that differs from cell to cell, so the steps of light don't draw rings
     */
    static double[] cell(double[] d, double uneven) {
        double lat = Math.asin(Math.max(-1, Math.min(1, d[0] * POLE[0] + d[1] * POLE[1] + d[2] * POLE[2])));
        double band = Math.exp(-Math.pow(lat / BAND, 2));
        // The clouds' shapes are pulled about, so they are wisps and not round.
        double pullX = StarMap.fbm(d[0] * 3.1, d[1] * 3.1, d[2] * 3.1, 3, 101) - 0.5;
        double pullY = StarMap.fbm(d[0] * 3.1 + 5, d[1] * 3.1, d[2] * 3.1, 3, 103) - 0.5;
        double pullZ = StarMap.fbm(d[0] * 3.1, d[1] * 3.1 + 5, d[2] * 3.1, 3, 107) - 0.5;
        double veil = StarMap.fbm((d[0] + 0.9 * pullX) * 2.4, (d[1] + 0.9 * pullY) * 2.4, (d[2] + 0.9 * pullZ) * 2.4,
                4, 23);
        double wisps = StarMap.fbm(d[0] * 6.5, d[1] * 6.5, d[2] * 6.5, 3, 31);
        double fromGalaxy = Math.PI / 2 - lat;
        double lit = clamp((veil - 0.46) * 4.5) * (0.22 + 0.78 * band) * (0.55 + 0.6 * wisps)
                * smooth((fromGalaxy - CLEAR) / (CLEAR_TO - CLEAR));
        int step = (int) Math.floor((Math.min(lit, 1) + (uneven - 0.5) / STEPS) * STEPS);
        if (step >= 1) {
            double hue = clamp((StarMap.fbm(d[0] * 1.6, d[1] * 1.6, d[2] * 1.6, 3, 47) - 0.35) * 3.3);
            double pale = clamp((lit - 0.72) * 2.4);
            double teal = clamp((StarMap.fbm(d[0] * 2.7, d[1] * 2.7, d[2] * 2.7, 3, 67) - 0.58) * 6) * clamp(lit * 2);
            double[] cell = new double[4];
            for (int part = 0; part < 3; part++) {
                double color = VIOLET[part] + (MAGENTA[part] - VIOLET[part]) * hue;
                color += (TEAL[part] - color) * teal;
                cell[part] = color + (PALE[part] - color) * pale;
            }
            cell[3] = Math.min(step, STEPS) * LIT / STEPS;
            return cell;
        }
        double thick = clamp((0.42 - veil) * 4.2)
                * clamp((StarMap.fbm(d[0] * 3.3, d[1] * 3.3, d[2] * 3.3, 3, 59) - 0.4) * 3);
        step = (int) Math.floor((thick + (uneven - 0.5) / STEPS) * STEPS);
        if (step >= 1) {
            return new double[] {VOID[0], VOID[1], VOID[2], Math.min(step, STEPS) * DARK / STEPS};
        }
        return null;
    }

    /** The galaxy as squares like those of {@link #dust()}, in front of the dust. */
    public static float[] galaxy() {
        double[] up = {0, 1, 0};
        double[] right = StarMap.unit(StarMap.cross(GALAXY, up));
        double[] above = StarMap.cross(right, GALAXY);
        // The disc's long side as the sky shows it, and its other side, tipped away from the viewer.
        double[] along = mix(right, Math.cos(LEAN), above, Math.sin(LEAN));
        double[] across = mix(StarMap.cross(GALAXY, along), Math.cos(TIP), GALAXY, Math.sin(TIP));
        double half = Math.tan(GALAXY_HALF);
        List<float[]> cells = new ArrayList<>();
        for (int i = 0; i < GALAXY_CELLS; i++) {
            for (int j = 0; j < GALAXY_CELLS; j++) {
                double u = (2.0 * i + 1) / GALAXY_CELLS - 1;
                double v = (2.0 * j + 1) / GALAXY_CELLS - 1;
                double[] light = galaxyCell(u, v, StarMap.hash(i, j, 3, 91), StarMap.hash(i, j, 5, 91));
                if (light == null) {
                    continue;
                }
                double[][] corners = new double[4][];
                int[][] steps = {{0, 0}, {1, 0}, {1, 1}, {0, 1}};
                for (int corner = 0; corner < 4; corner++) {
                    double cu = (2.0 * (i + steps[corner][0])) / GALAXY_CELLS - 1;
                    double cv = (2.0 * (j + steps[corner][1])) / GALAXY_CELLS - 1;
                    corners[corner] = StarMap.unit(GALAXY[0] + half * (cu * along[0] + cv * across[0]),
                            GALAXY[1] + half * (cu * along[1] + cv * across[1]),
                            GALAXY[2] + half * (cu * along[2] + cv * across[2]));
                }
                float[] quad = new float[4 * CORNER];
                StarMap.put(quad, 0, scaled(corners, StarMap.RADIUS - 1), (float) light[0], (float) light[1],
                        (float) light[2], (float) light[3]);
                cells.add(quad);
            }
        }
        return joined(cells);
    }

    /**
     * A cell of the galaxy's disc: red, green, blue and its light, or null outside the galaxy. The middle of the
     * disc is at 0, 0 and its rim at a distance of 1.
     *
     * @param clump a number from 0 to 1 that differs from cell to cell: how much the cell has of its arm's light
     * @param knot  another such number: a few cells in the arms are pink clouds of gas
     */
    static double[] galaxyCell(double u, double v, double clump, double knot) {
        double far = Math.hypot(u, v);
        if (far > 1) {
            return null;
        }
        // Two arms that wind outward.
        double arm = Math.pow(0.5 + 0.5 * Math.cos(2 * (Math.atan2(v, u) - 2.6 * Math.log(far + 0.08))), 3.0);
        double core = Math.exp(-Math.pow(far / 0.11, 2));
        double bulge = 0.40 * Math.exp(-Math.pow(far / 0.24, 2));
        double disc = Math.exp(-far / 0.55) * (1 - smooth((far - 0.84) / 0.16));
        double light = Math.min(1, core + bulge + disc * (0.05 + 1.25 * arm) * (0.65 + 0.7 * clump));
        int step = (int) Math.floor(light * GALAXY_STEPS);
        if (step < 1) {
            return null;
        }
        double warm = clamp(core * 1.2 + bulge * 1.4);
        double[] from = arm > 0.6 && knot > 0.90 && warm < 0.3 ? KNOT : ARM;
        double[] cell = new double[4];
        for (int part = 0; part < 3; part++) {
            cell[part] = from[part] + (CORE[part] - from[part]) * warm;
        }
        cell[3] = step * GALAXY_LIGHT / GALAXY_STEPS;
        return cell;
    }

    private static double[][] scaled(double[][] corners, double radius) {
        double[][] scaled = new double[corners.length][3];
        for (int corner = 0; corner < corners.length; corner++) {
            for (int axis = 0; axis < 3; axis++) {
                scaled[corner][axis] = corners[corner][axis] * radius;
            }
        }
        return scaled;
    }

    private static float[] joined(List<float[]> cells) {
        float[] quads = new float[cells.size() * 4 * CORNER];
        int at = 0;
        for (float[] cell : cells) {
            System.arraycopy(cell, 0, quads, at, cell.length);
            at += cell.length;
        }
        return quads;
    }

    private static double[] mix(double[] a, double ofA, double[] b, double ofB) {
        return new double[] {a[0] * ofA + b[0] * ofB, a[1] * ofA + b[1] * ofB, a[2] * ofA + b[2] * ofB};
    }

    private static double clamp(double value) {
        return Math.max(0, Math.min(1, value));
    }

    private static double smooth(double value) {
        double held = clamp(value);
        return held * held * (3 - 2 * held);
    }
}
