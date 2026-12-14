package io.github.cosmiobeans.cosmiocraft_server.net;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Logins the hold refused, waiting for an operator's approval: the latest address for each name. In memory. */
public final class Holds {
    /** Held logins expire after a day; a later attempt holds again. */
    public static final Duration EXPIRY = Duration.ofHours(24);

    public record Hold(String name, String address, Instant time) {
    }

    private final Map<String, Hold> pending = new HashMap<>();

    public synchronized void add(String name, String address, Instant now) {
        pending.put(Accounts.nameKey(name), new Hold(name, address, now));
    }

    /** Removes and returns the name's held login, or null when there is none. */
    public synchronized Hold take(String name, Instant now) {
        Hold hold = pending.remove(Accounts.nameKey(name));
        return hold == null || hold.time().plus(EXPIRY).isBefore(now) ? null : hold;
    }

    public synchronized List<Hold> list(Instant now) {
        pending.values().removeIf(hold -> hold.time().plus(EXPIRY).isBefore(now));
        List<Hold> holds = new ArrayList<>(pending.values());
        holds.sort((a, b) -> a.time().compareTo(b.time()));
        return holds;
    }
}
