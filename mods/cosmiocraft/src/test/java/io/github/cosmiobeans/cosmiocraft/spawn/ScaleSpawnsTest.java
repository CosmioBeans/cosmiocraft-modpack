package io.github.cosmiobeans.cosmiocraft.spawn;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/**
 * Multiplying a spawn weight: halved and rounded, never below one, and raised by a factor above one.
 */
class ScaleSpawnsTest {
    @Test
    void halvesAndRounds() {
        assertEquals(15, ScaleSpawns.scaled(30, 0.5F));
        assertEquals(8, ScaleSpawns.scaled(15, 0.5F));
        assertEquals(4, ScaleSpawns.scaled(7, 0.5F));
    }

    @Test
    void neverDropsBelowOne() {
        assertEquals(1, ScaleSpawns.scaled(1, 0.5F));
        assertEquals(1, ScaleSpawns.scaled(5, 0.0F));
    }

    @Test
    void canRaiseToo() {
        assertEquals(20, ScaleSpawns.scaled(10, 2.0F));
    }
}
