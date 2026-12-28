package io.github.cosmiobeans.cosmiocraft.client.menu;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import io.github.cosmiobeans.cosmiocraft.client.menu.MenuBands.Bands;
import org.junit.jupiter.api.Test;

/** The bands a menu gets, from where its head ends and its foot starts. */
class MenuBandsTest {
    /** Options has a head for its title and two of its buttons, the list of servers a foot of two rows of buttons. */
    @Test
    void aHeadAndAFootGetABandEach() {
        assertEquals(new Bands(33, 33), Bands.between(33, 327, 360));
        assertEquals(new Bands(61, 33), Bands.between(61, 327, 360));
        assertEquals(new Bands(32, 64), Bands.between(32, 296, 360));
    }

    /** A list that reaches the window's bottom has no foot, one that starts at its top no head. */
    @Test
    void aSideWithoutRoomHasNoBand() {
        assertEquals(new Bands(32, 0), Bands.between(32, 360, 360));
        assertEquals(new Bands(0, 40), Bands.between(0, 320, 360));
        assertEquals(new Bands(0, 40), Bands.between(1, 320, 360), "a line alone is no band");
    }

    /** A screen that isn't built with a head and a foot around a middle gets nothing. */
    @Test
    void aScreenBuiltAnotherWayGetsNoBands() {
        assertNull(Bands.between(0, 360, 360), "a list over the whole window");
        assertNull(Bands.between(200, 200, 360), "nothing between the head and the foot");
        assertNull(Bands.between(220, 180, 360), "a foot that starts inside the head");
        assertNull(Bands.between(-4, 300, 360), "a list that starts above the window");
        assertNull(Bands.between(30, 400, 360), "a list that ends below the window");
    }
}
