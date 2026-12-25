package io.github.cosmiobeans.cosmiocraft.client.session;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

/**
 * The watch for freezes follows the thread that draws frames, not the one that made the watch: its stack and its
 * processor time are what a freeze is explained with.
 */
class FreezeWatchTest {
    /** The game makes the watch while mods load, on a thread of the loader. */
    @Test
    void followsTheThreadThatDrawsFramesNotTheOneThatMadeIt() throws Exception {
        FreezeWatch watch = CompletableFuture.supplyAsync(FreezeWatch::new).get();
        watch.frame(System.nanoTime());
        Thread.sleep(150);
        long start = System.nanoTime();
        watch.frame(start);
        busy(600);
        FreezeWatch.Watched seen = watch.explain(start);
        assertTrue(seen.where().stack().stream().anyMatch(line -> line.contains("FreezeWatchTest.busy")),
                () -> "stack: " + seen.where().stack());
        assertTrue(seen.renderCpuMs() > 200, () -> "processor time: " + seen.renderCpuMs());
    }

    /**
     * Keeps this thread at work until it has had {@code ms} of processor time, however long that takes: beside other
     * programs at work a thread gets a part of the time that passes, and the test once failed on that. Where the
     * computer does not count a thread's processor time, the time that passes is taken.
     */
    private static void busy(long ms) {
        ThreadMXBean threads = ManagementFactory.getThreadMXBean();
        boolean counted = threads.isCurrentThreadCpuTimeSupported() && threads.isThreadCpuTimeEnabled();
        long from = counted ? threads.getCurrentThreadCpuTime() : System.nanoTime();
        long had = 0;
        while (had < ms * 1_000_000) {
            // The time is read once in many turns, so that a look at this thread finds it here.
            for (int turn = 0; turn < 100_000; turn++) {
                Thread.onSpinWait();
            }
            had = (counted ? threads.getCurrentThreadCpuTime() : System.nanoTime()) - from;
        }
    }
}
