package io.github.cosmiobeans.cosmiocraft_server.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;

/**
 * Which pregeneration tasks the mod pauses and continues: only running ones and only its own pauses, and a change
 * that met the pack updater's lock is made once the lock is gone.
 */
class PregenTest {
    /** Chunky as far as the mod uses it: the worlds with a running task, and what was asked of it. */
    private static final class Chunky implements Pregen.Tasks {
        final Set<String> running = new TreeSet<>();
        final List<String> asked = new ArrayList<>();

        @Override
        public boolean isRunning(String world) {
            return running.contains(world);
        }

        @Override
        public boolean pause(String world) {
            asked.add("pause " + world);
            return running.remove(world);
        }

        @Override
        public boolean resume(String world) {
            asked.add("resume " + world);
            return running.add(world);
        }
    }

    private static final List<String> WORLDS = List.of("minecraft:overworld", "minecraft:the_nether");

    @Test
    void pausesRunningTasksForPlayersAndContinuesItsOwnPauses() {
        Chunky chunky = new Chunky();
        chunky.running.add("minecraft:overworld");
        Pregen.Paused paused = new Pregen.Paused();

        assertEquals(List.of("minecraft:overworld"), paused.apply(chunky, 1, WORLDS, false));
        assertEquals(List.of(), paused.apply(chunky, 2, WORLDS, false), "a second player changes nothing");
        assertEquals(List.of("minecraft:overworld"), paused.worlds());

        assertEquals(List.of("minecraft:overworld"), paused.apply(chunky, 0, WORLDS, false));
        assertTrue(paused.worlds().isEmpty());
        assertEquals(List.of("pause minecraft:overworld", "resume minecraft:overworld"), chunky.asked);
    }

    @Test
    void aTaskSomeoneElsePausedStaysPaused() {
        Chunky chunky = new Chunky();
        Pregen.Paused paused = new Pregen.Paused();
        assertEquals(List.of(), paused.apply(chunky, 1, WORLDS, false));
        assertEquals(List.of(), paused.apply(chunky, 0, WORLDS, false));
        assertTrue(chunky.asked.isEmpty());
    }

    @Test
    void aChangeThatMetTheUpdateLockIsMadeOnceTheLockIsGone() {
        Chunky chunky = new Chunky();
        chunky.running.add("minecraft:overworld");
        Pregen.Paused paused = new Pregen.Paused();
        paused.apply(chunky, 1, WORLDS, false);
        assertFalse(paused.waits());

        // The last player leaves while an update holds the lock.
        assertEquals(List.of(), paused.apply(chunky, 0, WORLDS, true));
        assertTrue(paused.waits());
        assertEquals(0, paused.waitingPlayers());
        assertEquals(List.of(), paused.retry(chunky, true), "the lock is still there");
        assertTrue(paused.waits());

        assertEquals(List.of("minecraft:overworld"), paused.retry(chunky, false));
        assertFalse(paused.waits());
        assertEquals(List.of(), paused.retry(chunky, false), "made once");
        assertTrue(chunky.running.contains("minecraft:overworld"));
    }

    @Test
    void theNewestChangeIsTheOneThatWaits() {
        Chunky chunky = new Chunky();
        chunky.running.add("minecraft:overworld");
        Pregen.Paused paused = new Pregen.Paused();

        // A player joins and leaves again, all under the lock: nothing was paused, so nothing is continued.
        paused.apply(chunky, 1, WORLDS, true);
        paused.apply(chunky, 0, WORLDS, true);
        assertEquals(List.of(), paused.retry(chunky, false));
        assertTrue(chunky.asked.isEmpty());

        // A player joins under the lock and stays: the task is paused once the lock is gone.
        paused.apply(chunky, 1, WORLDS, true);
        assertEquals(List.of("minecraft:overworld"), paused.retry(chunky, false));
    }
}
