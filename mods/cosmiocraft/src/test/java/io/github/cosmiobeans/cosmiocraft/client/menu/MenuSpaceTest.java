package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** The piece of the loading bar that travels while the game can't tell how far it got. */
class MenuSpaceTest {
    private static final int BAR = 260;

    /** It is a quarter of the bar, comes in at the left one unit every ten milliseconds and leaves at the right. */
    @Test
    void thePieceComesInAtTheLeftAndLeavesAtTheRight() {
        assertArrayEquals(new int[] {0, 0}, MenuSpace.travelling(0, BAR), "it starts outside the bar");
        assertArrayEquals(new int[] {0, 1}, MenuSpace.travelling(10, BAR));
        assertArrayEquals(new int[] {0, 65}, MenuSpace.travelling(650, BAR), "all of it is in");
        assertArrayEquals(new int[] {100, 165}, MenuSpace.travelling(1650, BAR));
        assertArrayEquals(new int[] {259, 260}, MenuSpace.travelling(3240, BAR), "its last unit leaves");
        assertArrayEquals(new int[] {0, 0}, MenuSpace.travelling(3250, BAR), "and it starts over");
    }

    /** Whatever the time, the piece lies inside the bar, the right way round. */
    @Test
    void thePieceNeverLeavesTheBar() {
        for (long millis = 0; millis < 10_000; millis += 7) {
            int[] piece = MenuSpace.travelling(millis, BAR);
            assertTrue(0 <= piece[0] && piece[0] <= piece[1] && piece[1] <= BAR, millis + " ms");
        }
        assertArrayEquals(new int[] {0, 1}, MenuSpace.travelling(10, 1), "a bar of one unit");
    }
}
