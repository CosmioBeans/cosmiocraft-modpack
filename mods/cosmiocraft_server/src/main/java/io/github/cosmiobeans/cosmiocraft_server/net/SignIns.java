package io.github.cosmiobeans.cosmiocraft_server.net;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Predicate;

/**
 * Joins that wait for the player's sign-in. On a server with EasyAuth a player is in the world before the password
 * is given, and whoever knows a name can get that far. So the address of a join counts as the name's own, in
 * {@link AddressHistory}, only once the player has signed in; a player who leaves before that leaves nothing behind.
 * Server thread only.
 */
public final class SignIns {
    /** A join that waits: the name and the address it came from. */
    public record Join(String name, String address) {
    }

    private final Map<UUID, Join> waiting = new LinkedHashMap<>();

    /** A player joined and has not signed in yet. A second join of the same player takes the first one's place. */
    public void joined(UUID id, String name, String address) {
        waiting.put(id, new Join(name, address));
    }

    /** A player left: a join that still waited is forgotten. */
    public void left(UUID id) {
        waiting.remove(id);
    }

    /** The joins whose player has signed in by now, in the order they joined. They wait no longer. */
    public List<Join> signedIn(Predicate<UUID> signedIn) {
        List<Join> done = new ArrayList<>();
        for (Iterator<Map.Entry<UUID, Join>> it = waiting.entrySet().iterator(); it.hasNext();) {
            Map.Entry<UUID, Join> entry = it.next();
            if (signedIn.test(entry.getKey())) {
                done.add(entry.getValue());
                it.remove();
            }
        }
        return done;
    }

    public boolean isEmpty() {
        return waiting.isEmpty();
    }
}
