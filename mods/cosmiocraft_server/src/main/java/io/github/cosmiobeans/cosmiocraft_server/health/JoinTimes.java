package io.github.cosmiobeans.cosmiocraft_server.health;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * How long each join holds the server. The game finishes a login on the server thread: it reads the player's files,
 * builds the player and places it in the world, and no tick runs meanwhile. Two figures per join: the time of that
 * login step, and the longest tick from the one the join fell in until a second after it, which is what the players
 * online see. Times are {@link System#nanoTime()} readings. Server thread only.
 */
public final class JoinTimes {
    /** One join, measured. {@code loginMs} is below zero when the start of the login step was not seen. */
    public record Time(UUID id, String name, Instant joined, double loginMs, double worstTickMs) {
    }

    private static final long WATCH_NANOS = 1_000_000_000L;
    /** A login step that began and never ended in a join (a refused or broken one) is forgotten after this. */
    private static final long FORGET_NANOS = 60_000_000_000L;

    private static final class Watch {
        final UUID id;
        final String name;
        final Instant joined;
        final long joinedNanos;
        final double loginMs;
        long worstNanos;

        Watch(UUID id, String name, Instant joined, long joinedNanos, double loginMs) {
            this.id = id;
            this.name = name;
            this.joined = joined;
            this.joinedNanos = joinedNanos;
            this.loginMs = loginMs;
        }
    }

    private final Map<UUID, Long> started = new HashMap<>();
    private final List<Watch> watched = new ArrayList<>();
    private boolean ticked;
    private long lastTick;

    /** The login step of this player begins. */
    public void started(UUID id, long nanos) {
        started.put(id, nanos);
    }

    /** The player is in the world: the login step is over, and the ticks of the next second are watched. */
    public void joined(UUID id, String name, Instant at, long nanos) {
        Long start = started.remove(id);
        watched.add(new Watch(id, name, at, nanos, start == null ? -1 : (nanos - start) / 1_000_000.0));
    }

    /** A tick starts. Returns the joins whose second is over. */
    public List<Time> tick(long nanos) {
        long gap = ticked ? nanos - lastTick : 0;
        ticked = true;
        lastTick = nanos;
        started.values().removeIf(start -> nanos - start > FORGET_NANOS);
        if (watched.isEmpty()) {
            return List.of();
        }
        List<Time> done = new ArrayList<>();
        for (Iterator<Watch> it = watched.iterator(); it.hasNext(); ) {
            Watch watch = it.next();
            watch.worstNanos = Math.max(watch.worstNanos, gap);
            if (nanos - watch.joinedNanos >= WATCH_NANOS) {
                it.remove();
                done.add(new Time(watch.id, watch.name, watch.joined, watch.loginMs, watch.worstNanos / 1_000_000.0));
            }
        }
        return done;
    }

    /** The server stops: nothing is left to watch. */
    public void clear() {
        started.clear();
        watched.clear();
        ticked = false;
    }
}
