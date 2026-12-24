package io.github.cosmiobeans.cosmiocraft.client.look;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** The color a window's text is written in on the night sky. */
class LabelColorTest {
    @Test
    void theGamesLabelGrayAndBlackBecomeCream() {
        assertEquals(LabelColor.CREAM, LabelColor.lift(0x404040));
        assertEquals(0xFF000000 | LabelColor.CREAM, LabelColor.lift(0xFF000000));
    }

    @Test
    void theAlphaIsKept() {
        assertEquals(0x80000000 | LabelColor.CREAM, LabelColor.lift(0x80404040));
    }

    @Test
    void lightColorsStay() {
        assertEquals(0xFFFFFF, LabelColor.lift(0xFFFFFF));
        assertEquals(0xFF808080, LabelColor.lift(0xFF808080));
        assertEquals(0xFFFF55, LabelColor.lift(0xFFFF55));
    }

    @Test
    void aDarkColorKeepsItsHue() {
        int red = LabelColor.lift(0xAA0000);
        int r = red >> 16 & 0xFF;
        int g = red >> 8 & 0xFF;
        int b = red & 0xFF;
        assertTrue(r > g + 40 && g == b, Integer.toHexString(red));
        assertTrue((r * 299 + g * 587 + b * 114) / 1000 >= 190, Integer.toHexString(red));
    }
}
