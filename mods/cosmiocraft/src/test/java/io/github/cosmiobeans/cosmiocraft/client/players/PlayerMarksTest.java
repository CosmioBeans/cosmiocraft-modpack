package io.github.cosmiobeans.cosmiocraft.client.players;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import net.minecraft.world.phys.Vec3;
import org.junit.jupiter.api.Test;

/** Where a player's mark stands on the experience bar. In the game, yaw 0 looks south (+Z) and 90 west (-X). */
class PlayerMarksTest {
    private static final Vec3 EYE = new Vec3(0, 64, 0);

    @Test
    void straightAheadIsTheMiddle() {
        assertEquals(new PlayerMarks.Mark(0, false, 0), PlayerMarks.mark(EYE, 0, new Vec3(0, 64, 50), 2));
        assertEquals(new PlayerMarks.Mark(0, false, 0), PlayerMarks.mark(EYE, 90, new Vec3(-50, 64, 0), 2));
        // The camera's yaw goes on past a full turn.
        assertEquals(new PlayerMarks.Mark(0, false, 0), PlayerMarks.mark(EYE, 720, new Vec3(0, 64, 50), 2));
    }

    @Test
    void rightIsRightAndLeftIsLeft() {
        // Looking south, west is on the right.
        assertTrue(PlayerMarks.mark(EYE, 0, new Vec3(-20, 64, 50), 2).offset() > 0);
        assertTrue(PlayerMarks.mark(EYE, 0, new Vec3(20, 64, 50), 2).offset() < 0);
    }

    @Test
    void behindStandsAtTheNearerEnd() {
        PlayerMarks.Mark right = PlayerMarks.mark(EYE, 0, new Vec3(-5, 64, -50), 2);
        PlayerMarks.Mark left = PlayerMarks.mark(EYE, 0, new Vec3(5, 64, -50), 2);
        assertTrue(right.aside() && left.aside());
        assertEquals(88, right.offset());
        assertEquals(-88, left.offset());
        assertFalse(PlayerMarks.mark(EYE, 0, new Vec3(-50, 64, 50), 2).aside());
    }

    @Test
    void aPointSaysWellAboveOrBelow() {
        assertEquals(1, PlayerMarks.mark(EYE, 0, new Vec3(0, 104, 50), 2).height());
        assertEquals(-1, PlayerMarks.mark(EYE, 0, new Vec3(0, 20, 50), 2).height());
        assertEquals(0, PlayerMarks.mark(EYE, 0, new Vec3(0, 70, 5), 2).height(), "a few blocks say nothing");
        assertEquals(0, PlayerMarks.mark(EYE, 0, new Vec3(0, 104, 500), 2).height(), "nor does a hill far away");
    }
}
