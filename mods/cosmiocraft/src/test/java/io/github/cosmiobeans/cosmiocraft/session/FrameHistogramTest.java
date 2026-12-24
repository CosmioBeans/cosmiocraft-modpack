package io.github.cosmiobeans.cosmiocraft.session;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/**
 * The record of frame times: the documented bucket edges, averages and percentiles, a percentile never above the
 * longest frame, and adding, clearing and the empty record.
 */
class FrameHistogramTest {
    private static long ms(double ms) {
        return (long) (ms * 1_000_000);
    }

    @Test
    void bucketsHaveTheDocumentedEdges() {
        assertEquals(201, FrameHistogram.BUCKETS);
        assertEquals(0, FrameHistogram.bucket(0));
        assertEquals(0, FrameHistogram.bucket(499));
        assertEquals(1, FrameHistogram.bucket(500));
        assertEquals(99, FrameHistogram.bucket(49_999));
        assertEquals(100, FrameHistogram.bucket(50_000));
        assertEquals(149, FrameHistogram.bucket(149_999));
        assertEquals(150, FrameHistogram.bucket(150_000));
        assertEquals(184, FrameHistogram.bucket(499_999));
        assertEquals(185, FrameHistogram.bucket(500_000));
        assertEquals(199, FrameHistogram.bucket(1_999_999));
        assertEquals(200, FrameHistogram.bucket(2_000_000));
        assertEquals(200, FrameHistogram.bucket(60_000_000));
        for (int bucket = 0; bucket < FrameHistogram.BUCKETS - 1; bucket++) {
            long upperUs = Math.round(FrameHistogram.upperEdgeMs(bucket) * 1000);
            assertEquals(bucket, FrameHistogram.bucket(upperUs - 1), "below the upper edge of " + bucket);
            assertEquals(bucket + 1, FrameHistogram.bucket(upperUs), "at the upper edge of " + bucket);
        }
        assertEquals(Double.POSITIVE_INFINITY, FrameHistogram.upperEdgeMs(200));
    }

    @Test
    void averagesAndPercentiles() {
        FrameHistogram histogram = new FrameHistogram();
        for (int i = 0; i < 985; i++) {
            histogram.record(ms(10.25));
        }
        for (int i = 0; i < 14; i++) {
            histogram.record(ms(41));
        }
        histogram.record(ms(260));
        assertEquals(1000, histogram.frames());
        assertEquals((985 * 10.25 + 14 * 41 + 260) / 1000, histogram.seconds(), 1e-9);
        assertEquals(1000 / histogram.seconds(), histogram.averageFps(), 1e-9);
        assertEquals(10.5, histogram.percentileMs(0.5), 1e-9);
        assertEquals(10.5, histogram.percentileMs(0.98), 1e-9);
        assertEquals(41.5, histogram.percentileMs(0.995), 1e-9);
        assertEquals(260, histogram.percentileMs(1.0), 1e-9);
        assertEquals(260, histogram.longestMs(), 1e-9);
        assertEquals(1000 / 41.5, histogram.lowFps(0.01), 1e-9);
        assertEquals(1000 / 10.5, histogram.lowFps(0.1), 1e-9);
    }

    @Test
    void percentileNeverAboveTheLongestFrame() {
        FrameHistogram histogram = new FrameHistogram();
        histogram.record(ms(16.25));
        assertEquals(16.25, histogram.percentileMs(0.99), 1e-9);
        histogram.record(ms(5000));
        assertEquals(5000, histogram.percentileMs(1.0), 1e-9);
        assertEquals(1, histogram.count(200));
    }

    @Test
    void addClearAndEmpty() {
        FrameHistogram a = new FrameHistogram();
        FrameHistogram b = new FrameHistogram();
        a.record(ms(8));
        b.record(ms(20));
        b.record(-5);
        a.add(b);
        assertEquals(2, a.frames());
        assertEquals(20, a.longestMs(), 1e-9);
        assertEquals(1, a.count(FrameHistogram.bucket(20_000)));
        a.clear();
        assertEquals(0, a.frames());
        assertEquals(0, a.averageFps());
        assertEquals(0, a.percentileMs(0.99));
        assertEquals(0, a.lowFps(0.01));
    }
}
