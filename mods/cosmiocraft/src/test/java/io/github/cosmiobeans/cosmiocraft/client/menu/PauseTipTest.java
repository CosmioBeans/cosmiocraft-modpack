package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** How solid the pause menu's tip is drawn through its time. */
class PauseTipTest {
    @Test
    void aTipFadesInStaysAndFadesOut() {
        assertEquals(0, PauseTip.opacity(0));
        assertEquals(127, PauseTip.opacity(PauseTip.FADE_NANOS / 2));
        assertEquals(255, PauseTip.opacity(PauseTip.FADE_NANOS));
        assertEquals(255, PauseTip.opacity(PauseTip.SHOWN_NANOS / 2));
        assertEquals(127, PauseTip.opacity(PauseTip.SHOWN_NANOS - PauseTip.FADE_NANOS / 2));
        assertEquals(0, PauseTip.opacity(PauseTip.SHOWN_NANOS));
        // A frame that comes late draws nothing more of the tip.
        assertEquals(0, PauseTip.opacity(PauseTip.SHOWN_NANOS + PauseTip.FADE_NANOS));
    }
}
