package io.github.cosmiobeans.cosmiocraft.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/**
 * The size of the title screen's texts: the game's size where a text has room, smaller for a text wider than the
 * window, and never too small to read.
 */
class TitleSizeTest {
    @Test
    void keepsTheGamesSizeWhereTheTextHasRoom() {
        assertEquals(4.0F, TitleSize.fit(4.0F, 60, 427));
        assertEquals(2.0F, TitleSize.fit(2.0F, 0, 320));
    }

    @Test
    void shrinksATextWiderThanTheWindow() {
        float scale = TitleSize.fit(4.0F, 137, 427);
        assertTrue(scale < 4.0F);
        assertEquals(427 - 2 * TitleSize.MARGIN, 137 * scale, 0.01F);
    }

    @Test
    void staysReadable() {
        assertEquals(1.0F, TitleSize.fit(4.0F, 2000, 320));
    }
}
