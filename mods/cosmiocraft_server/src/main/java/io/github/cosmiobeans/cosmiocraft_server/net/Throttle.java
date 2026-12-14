package io.github.cosmiobeans.cosmiocraft_server.net;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.TreeMap;

/**
 * After {@code limit} refusals within {@code window} from one address, refuses new connections from it for
 * {@code block}. Kept in memory only: it never writes banned-ips.json and forgets everything on restart.
 */
public final class Throttle {
    /** The throttle's numbers; read again for each call so a changed setting applies at once. */
    public record Settings(boolean enabled, int limit, Duration window, Duration block) {
    }

    private final Map<String, Deque<Instant>> recent = new HashMap<>();
    private final Map<String, Instant> blocked = new HashMap<>();

    /** When the address's block ends, or null when it is not blocked. */
    public synchronized Instant blockedUntil(String address, Instant now) {
        Instant until = blocked.get(address);
        if (until != null && !until.isAfter(now)) {
            blocked.remove(address);
            return null;
        }
        return until;
    }

    /**
     * Counts a refusal of a connection from the address. Returns the end of the block when this refusal starts
     * one, otherwise null.
     */
    public synchronized Instant recordRefusal(String address, Instant now, Settings settings) {
        if (!settings.enabled() || blockedUntil(address, now) != null) {
            return null;
        }
        Deque<Instant> times = recent.computeIfAbsent(address, key -> new ArrayDeque<>());
        times.addLast(now);
        Instant oldest = now.minus(settings.window());
        while (!times.isEmpty() && times.peekFirst().isBefore(oldest)) {
            times.removeFirst();
        }
        if (times.size() >= settings.limit()) {
            recent.remove(address);
            Instant until = now.plus(settings.block());
            blocked.put(address, until);
            return until;
        }
        // Forget addresses whose refusals are all outside the window.
        recent.values().removeIf(deque -> deque.isEmpty() || deque.peekLast().isBefore(oldest));
        return null;
    }

    /** The current blocks, by address. */
    public synchronized Map<String, Instant> blocks(Instant now) {
        blocked.values().removeIf(until -> !until.isAfter(now));
        return new TreeMap<>(blocked);
    }
}
