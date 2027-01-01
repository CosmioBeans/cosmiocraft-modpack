package io.github.cosmiobeans.cosmiocraft.client.map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;

import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Place;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.UUID;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import org.junit.jupiter.api.Test;

/** The source of players that the maps ask, made for interfaces of the same shape as theirs. */
class MapPlayersTest {
    /** As Xaero's ITrackedPlayerReader. */
    public interface Reader<P> {
        UUID getId(P player);

        double getX(P player);

        double getY(P player);

        double getZ(P player);

        ResourceKey<Level> getDimension(P player);
    }

    /** As Xaero's IRenderedPlayerTracker and IPlayerTrackerSystem. */
    public interface Source<P> {
        Reader<P> getReader();

        Iterator<P> getTrackedPlayerIterator();
    }

    @Test
    @SuppressWarnings("unchecked")
    void aMapReadsEveryPlayerAndKeepsTheSameObject() {
        UUID id = new UUID(1, 2);
        Map<UUID, Place> places = new HashMap<>();
        places.put(id, new Place(Level.NETHER, new Vec3(1, 2, 3)));
        Source<Object> source = (Source<Object>) MapPlayers.source(Source.class, Reader.class, () -> places);
        Object player = source.getTrackedPlayerIterator().next();
        Reader<Object> reader = source.getReader();
        assertEquals(id, reader.getId(player));
        assertEquals(1, reader.getX(player));
        assertEquals(2, reader.getY(player));
        assertEquals(3, reader.getZ(player));
        assertEquals(Level.NETHER, reader.getDimension(player));

        places.put(id, new Place(Level.OVERWORLD, new Vec3(9, 2, 3)));
        assertSame(player, source.getTrackedPlayerIterator().next());
        assertEquals(9, reader.getX(player));
        assertEquals(Level.OVERWORLD, reader.getDimension(player));

        places.clear();
        assertFalse(source.getTrackedPlayerIterator().hasNext());
        assertEquals(9, reader.getX(player), "a map may still draw one who has left");
        assertEquals(source, source);
        assertEquals(source.hashCode(), source.hashCode());
    }
}
