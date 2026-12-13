package io.github.cosmiobeans.cosmiocraft.session;

import java.util.Arrays;

/**
 * Frame times counted into fixed buckets: recording a frame allocates nothing. Buckets are 0.5 ms wide up to 50 ms,
 * 2 ms up to 150 ms, 10 ms up to 500 ms and 100 ms up to 2 s; one more bucket holds every longer frame. Percentiles are
 * the upper edge of the bucket they fall in, so they are at most one bucket width too high, and never above the
 * longest frame seen.
 */
public final class FrameHistogram {
    /** Upper edges of the buckets, in microseconds; the last bucket has none. */
    private static final int[] UPPER_EDGES_US = edges();
    /** The number of buckets, the open-ended one included. */
    public static final int BUCKETS = UPPER_EDGES_US.length + 1;

    private final long[] counts = new long[BUCKETS];
    private long frames;
    private long totalNanos;
    private long longestNanos;

    private static int[] edges() {
        int[] edges = new int[200];
        int i = 0;
        for (int us = 500; us <= 50_000; us += 500) {
            edges[i++] = us;
        }
        for (int us = 52_000; us <= 150_000; us += 2_000) {
            edges[i++] = us;
        }
        for (int us = 160_000; us <= 500_000; us += 10_000) {
            edges[i++] = us;
        }
        for (int us = 600_000; us <= 2_000_000; us += 100_000) {
            edges[i++] = us;
        }
        if (i != edges.length) {
            throw new IllegalStateException("bucket table has " + i + " edges");
        }
        return edges;
    }

    /** The bucket of a frame of {@code micros} microseconds. */
    static int bucket(long micros) {
        if (micros < 50_000) {
            return (int) Math.max(0, micros / 500);
        }
        if (micros < 150_000) {
            return 100 + (int) ((micros - 50_000) / 2_000);
        }
        if (micros < 500_000) {
            return 150 + (int) ((micros - 150_000) / 10_000);
        }
        if (micros < 2_000_000) {
            return 185 + (int) ((micros - 500_000) / 100_000);
        }
        return BUCKETS - 1;
    }

    /** The upper edge of a bucket in milliseconds; the open-ended bucket has none ({@code Double.POSITIVE_INFINITY}). */
    public static double upperEdgeMs(int bucket) {
        return bucket < UPPER_EDGES_US.length ? UPPER_EDGES_US[bucket] / 1000.0 : Double.POSITIVE_INFINITY;
    }

    /** Counts one frame. */
    public void record(long nanos) {
        if (nanos < 0) {
            return;
        }
        counts[bucket(nanos / 1000)]++;
        frames++;
        totalNanos += nanos;
        if (nanos > longestNanos) {
            longestNanos = nanos;
        }
    }

    public void add(FrameHistogram other) {
        for (int i = 0; i < BUCKETS; i++) {
            counts[i] += other.counts[i];
        }
        frames += other.frames;
        totalNanos += other.totalNanos;
        longestNanos = Math.max(longestNanos, other.longestNanos);
    }

    public void clear() {
        Arrays.fill(counts, 0);
        frames = 0;
        totalNanos = 0;
        longestNanos = 0;
    }

    public long frames() {
        return frames;
    }

    public long count(int bucket) {
        return counts[bucket];
    }

    /** The time the counted frames took, in seconds. */
    public double seconds() {
        return totalNanos / 1e9;
    }

    /** Frames per second over the counted frames; 0 without frames. */
    public double averageFps() {
        return totalNanos == 0 ? 0 : frames * 1e9 / totalNanos;
    }

    public double longestMs() {
        return longestNanos / 1e6;
    }

    /**
     * The frame time in milliseconds that {@code fraction} of the frames (0.99 for the 99th percentile) take at most;
     * 0 without frames.
     */
    public double percentileMs(double fraction) {
        if (frames == 0) {
            return 0;
        }
        long wanted = Math.max(1, (long) Math.ceil(fraction * frames));
        long seen = 0;
        for (int i = 0; i < BUCKETS; i++) {
            seen += counts[i];
            if (seen >= wanted) {
                return Math.min(upperEdgeMs(i), longestMs());
            }
        }
        return longestMs();
    }

    /** The frame rate the slowest {@code share} of frames reaches (0.01 for the "1% low"): 1000 / that percentile. */
    public double lowFps(double share) {
        double ms = percentileMs(1 - share);
        return ms <= 0 ? 0 : 1000 / ms;
    }
}
