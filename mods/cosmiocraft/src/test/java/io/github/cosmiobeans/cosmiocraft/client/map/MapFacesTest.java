package io.github.cosmiobeans.cosmiocraft.client.map;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** Where a player outside the full map's view stands, and how large a face is. */
class MapFacesTest {
    private static int[] edge(double x, double z) {
        return MapFaces.onEdge(x, z, -700, -380, 700, 360);
    }

    @Test
    void aPlayerOutsideStandsWhereTheWayThereLeavesTheView() {
        assertArrayEquals(new int[] {700, 0}, edge(9000, 0));
        assertArrayEquals(new int[] {-700, 0}, edge(-9000, 0));
        assertArrayEquals(new int[] {0, -380}, edge(0, -5000));
        assertArrayEquals(new int[] {0, 360}, edge(0, 5000));
        assertArrayEquals(new int[] {700, 350}, edge(7000, 3500));
        assertArrayEquals(new int[] {-380, -380}, edge(-5000, -5000));
    }

    @Test
    void aPlaceWithinTheRoomStaysWhereItIs() {
        assertArrayEquals(new int[] {100, -50}, edge(100, -50));
        assertArrayEquals(new int[] {0, 0}, edge(0, 0));
    }

    @Test
    void playersTheSameWayStandApart() {
        int[] halves = {50, 50, 30};
        assertArrayEquals(new int[] {-300, 0, 300}, MapFaces.spread(new int[] {-300, 0, 300}, halves, -700, 700));
        assertArrayEquals(new int[] {0, 100, 180}, MapFaces.spread(new int[] {0, 0, 10}, halves, -700, 700));
        assertArrayEquals(new int[] {520, 620, 700}, MapFaces.spread(new int[] {700, 700, 700}, halves, -700, 700));
        assertArrayEquals(new int[0], MapFaces.spread(new int[0], new int[0], -700, 700));
    }

    @Test
    void tooManyForAnEdgeShareIt() {
        assertArrayEquals(new int[] {-60, 0, 60},
                MapFaces.spread(new int[] {0, 0, 0}, new int[] {50, 50, 50}, -60, 60));
    }

    @Test
    void namesMeetOnlyWhereTheyCoverEachOther() {
        MapFaces.Box name = new MapFaces.Box(0, 0, 40, 20);
        assertTrue(name.meets(new MapFaces.Box(39, 19, 80, 40)));
        assertFalse(name.meets(new MapFaces.Box(40, 0, 80, 20)));
        assertFalse(name.meets(new MapFaces.Box(0, 20, 40, 40)));
    }

    @Test
    void aFaceGrowsWithTheInterfaceAndStaysSharp() {
        assertEquals(16, MapFaces.side(1));
        assertEquals(24, MapFaces.side(2));
        assertEquals(40, MapFaces.side(3));
        assertEquals(48, MapFaces.side(4));
    }
}
