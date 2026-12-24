package io.github.cosmiobeans.cosmiocraft.client.session;

import static org.junit.jupiter.api.Assertions.assertTrue;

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

    private static void busy(long ms) {
        long until = System.nanoTime() + ms * 1_000_000;
        while (System.nanoTime() < until) {
            Thread.onSpinWait();
        }
    }
}
