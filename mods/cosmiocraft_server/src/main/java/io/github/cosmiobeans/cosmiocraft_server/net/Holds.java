package io.github.cosmiobeans.cosmiocraft_server.net;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Logins the hold refused, waiting for an operator's approval: each address a name tried, with its latest attempt. In
 * memory. Every address is kept apart, so a second attempt from another address never takes the place of the one an
 * operator was told about, and an approval names the address when there is more than one.
 */
public final class Holds {
    /** Held logins expire after a day; a later attempt holds again. */
    public static final Duration EXPIRY = Duration.ofHours(24);
    /** The most addresses kept for one name; a newer one replaces the oldest. */
    static final int ADDRESSES_PER_NAME = 8;

    public record Hold(String name, String address, Instant time) {
    }

    /**
     * What an approval found: the hold it took, or none and the holds it could have meant (empty when the name has
     * none, more than one when the approval named no address).
     */
    public record Pick(Hold hold, List<Hold> choices) {
    }

    private final Map<String, LinkedHashMap<String, Hold>> pending = new HashMap<>();

    /** Holds a login. True when the name and address had no hold yet, or its last attempt is older than quiet. */
    public synchronized boolean add(String name, String address, Instant now, Duration quiet) {
        LinkedHashMap<String, Hold> addresses = pending.computeIfAbsent(Accounts.nameKey(name),
                key -> new LinkedHashMap<>());
        Hold old = addresses.remove(address);
        addresses.put(address, new Hold(name, address, now));
        while (addresses.size() > ADDRESSES_PER_NAME) {
            Iterator<String> oldest = addresses.keySet().iterator();
            oldest.next();
            oldest.remove();
        }
        return old == null || old.time().plus(EXPIRY).isBefore(now) || old.time().plus(quiet).isBefore(now);
    }

    /**
     * Takes the name's held login from the address; with no address, the name's only held login. Leaves everything
     * held when the address is not held or, without an address, the name has several.
     */
    public synchronized Pick take(String name, String address, Instant now) {
        List<Hold> live = live(name, now);
        Hold hold = null;
        if (address != null) {
            for (Hold candidate : live) {
                if (candidate.address().equals(address)) {
                    hold = candidate;
                }
            }
        } else if (live.size() == 1) {
            hold = live.get(0);
        }
        if (hold == null) {
            return new Pick(null, live);
        }
        LinkedHashMap<String, Hold> addresses = pending.get(Accounts.nameKey(name));
        addresses.remove(hold.address());
        if (addresses.isEmpty()) {
            pending.remove(Accounts.nameKey(name));
        }
        return new Pick(hold, List.of());
    }

    /** The name's held logins, oldest first. */
    public synchronized List<Hold> list(String name, Instant now) {
        return live(name, now);
    }

    /** Every held login, oldest first. */
    public synchronized List<Hold> list(Instant now) {
        pending.values().removeIf(addresses -> {
            addresses.values().removeIf(hold -> hold.time().plus(EXPIRY).isBefore(now));
            return addresses.isEmpty();
        });
        List<Hold> holds = new ArrayList<>();
        pending.values().forEach(addresses -> holds.addAll(addresses.values()));
        holds.sort((a, b) -> a.time().compareTo(b.time()));
        return holds;
    }

    private List<Hold> live(String name, Instant now) {
        LinkedHashMap<String, Hold> addresses = pending.get(Accounts.nameKey(name));
        if (addresses == null) {
            return List.of();
        }
        addresses.values().removeIf(hold -> hold.time().plus(EXPIRY).isBefore(now));
        if (addresses.isEmpty()) {
            pending.remove(Accounts.nameKey(name));
            return List.of();
        }
        List<Hold> holds = new ArrayList<>(addresses.values());
        holds.sort((a, b) -> a.time().compareTo(b.time()));
        return holds;
    }
}
