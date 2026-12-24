package io.github.cosmiobeans.cosmiocraft.session;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Naming the cause of a freeze from what was measured: garbage collection, a full computer, a pause of everything, the
 * window or the graphics driver in the stack, and loading right after a join.
 */
class FreezeTest {
    private static final ZonedDateTime TIME = ZonedDateTime.of(2026, 12, 14, 20, 21, 0, 0, ZoneOffset.UTC);
    private static final double EIGHT_GB = 8064;

    private static String cause(double ms, double gc, double cpu, double stopped, double free, String loading,
            StackSamples.Result where) {
        return new Freeze(TIME, ms, gc, cpu, stopped, free, EIGHT_GB, "minecraft:overworld", null, loading, where).cause();
    }

    private static StackSamples.Result where(boolean driver, boolean window) {
        return new StackSamples.Result("a.B.c", null, List.of(), driver, window, 4);
    }

    @Test
    void garbageCollectionTakesHalfOfIt() {
        assertEquals("garbage collection", cause(400, 350, 10, 350, 3000, null, where(false, false)));
        assertEquals("game", cause(400, 100, 290, 100, 3000, null, where(false, false)));
    }

    @Test
    void aFullComputerComesFirstForLongStandstills() {
        assertEquals("memory", cause(36_000, 200, 900, 0, 120, null, where(false, false)), "the thread waited for the disk");
        assertEquals("memory", cause(5_000, 4_900, 100, 4_900, 120, null, where(false, false)), "a collection that had to page");
        assertEquals("memory", cause(5_000, 0, 10, 4_900, 120, null, where(false, false)));
        assertEquals("game", cause(5_000, 0, 4_800, 0, 120, null, where(false, false)), "it worked the whole time");
        assertEquals("garbage collection", cause(300, 280, 0, 280, 120, null, where(false, false)));
    }

    @Test
    void everythingStoppedIsAPause() {
        assertEquals("paused", cause(36_000, 0, 5, 35_900, 3000, null, StackSamples.Result.NONE));
    }

    @Test
    void theStackTellsTheWindowAndTheDriver() {
        assertEquals("window", cause(2_000, 0, 10, 0, 3000, null, where(false, true)));
        assertEquals("graphics driver", cause(2_000, 0, 1_900, 0, 3000, Freeze.JOIN, where(true, false)));
        assertEquals("waiting", cause(2_000, 0, 10, 0, 3000, null, where(false, false)));
    }

    @Test
    void workRightAfterAJoinIsLoading() {
        assertEquals("loading", cause(800, 50, 700, 0, 3000, Freeze.JOIN, where(false, false)));
        assertEquals("game", cause(800, 50, 700, 0, 3000, null, where(false, false)));
        assertEquals("game", cause(800, 50, -1, 0, -1, null, where(false, false)), "unknown figures name nothing");
    }
}
