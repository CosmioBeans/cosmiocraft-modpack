package io.github.cosmiobeans.cosmiocraft.session;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/**
 * The share of the processor the game used: each call covers the time since the last, and an unknown time gives no
 * share.
 */
class ProcessorUseTest {
    @Test
    void eachCallCoversTheTimeSinceTheLastOne() {
        ProcessorUse use = new ProcessorUse();
        assertEquals(-1, use.percent(500, 10_000), "nothing to compare with yet");
        assertEquals(25, use.percent(4_500, 26_000));
        assertEquals(0, use.percent(4_500, 42_000));
        assertEquals(100, use.percent(30_000, 50_000), "never more than all of it");
    }

    @Test
    void anUnknownTimeGivesNoShare() {
        ProcessorUse use = new ProcessorUse();
        use.percent(500, 10_000);
        assertEquals(-1, use.percent(-1, 20_000));
        assertEquals(-1, use.percent(900, 30_000), "the one before was unknown");
        assertEquals(10, use.percent(1_900, 40_000));
        assertEquals(-1, use.percent(2_000, 40_000), "no time has passed");
    }
}
