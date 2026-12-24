package io.github.cosmiobeans.cosmiocraft.client;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * How long the window keeps answering the system while the game stands still: through a long freeze, not past the
 * point where the window has hung, and counted for each freeze from its own start.
 */
class FrozenWindowTest {
    @Test
    void answersThroughALongFreeze() {
        FrozenWindow window = new FrozenWindow();
        assertTrue(window.answers(false, 0));
        for (long at = 15_000; at <= 105_000; at += 15_000) assertTrue(window.answers(true, at), "at " + at);
    }

    @Test
    void stopsOnceTheWindowHasHung() {
        FrozenWindow window = new FrozenWindow();
        assertTrue(window.answers(true, 1_000));
        assertTrue(window.answers(true, 1_000 + FrozenWindow.LIMIT_MS - 1));
        assertFalse(window.answers(true, 1_000 + FrozenWindow.LIMIT_MS));
        assertTrue(window.answers(false, 200_000));
    }

    @Test
    void countsEachFreezeFromItsOwnStart() {
        FrozenWindow window = new FrozenWindow();
        assertTrue(window.answers(true, 0));
        assertTrue(window.answers(false, 15_000));
        assertTrue(window.answers(true, 130_000));
        assertTrue(window.answers(true, 130_000 + FrozenWindow.LIMIT_MS - 1));
    }
}
