package cosmiocraft.dashboard;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Every connection attempt the log shows, by address and by player name: successful joins, refused connections,
 * connections that ended during the login, and non-Minecraft connections (scanners). The logbook feeds it while it
 * reads the log, so it covers the same two months of history; it is kept in memory only, within fixed limits.
 *
 * <p>An attempt is flagged (newAddress) when its name had joined before, but never from its address: the address
 * view marks it, and "Needs Attention" lists it. The flag is decided when the attempt happens, so the first join from
 * a new address is flagged and the joins after it are not.
 *
 * <p>As JSON (GET /api/attempts, see {@link #toJson}):
 *
 * <pre>
 * address: { "address": "203.0.113.7", "first": ms, "last": ms,
 *            "attempts": n, "joins": n, "refused": n, "disconnected": n, "scans": n, "flagged": n,
 *            "reasons": { "throttled": n, ... } (refusals by the server mod's reason; only with the mod),
 *            "names": [ { "name": "Tomasz_W", "attempts": n, "joins": n, "refused": n, "first": ms, "last": ms } ] }
 * name:    { "name": "Tomasz_W", "first": ms, "last": ms, "attempts": n, "joins": n, "refusedCount": n, "flagged": n,
 *            "joinedFrom": [ { "address": "203.0.113.7", "count": n, "first": ms, "last": ms } ],
 *            "refused": [ { "time": ms, "why": "neoforge", "message": "...", "address": "198.51.100.2" or null } ] }
 * attempt: { "time": ms, "name": "Tomasz_W", "address": "198.51.100.9" or null, "outcome": "joined", "refused" or
 *            "disconnected", "why": "neoforge" or null, "message": "..." or null, "newAddress": true or false,
 *            "reason": the server mod's reason ("channels", "throttled", ...; only with the mod),
 *            "mods": [ the mods behind the channels that did not match ] (only with the mod) }
 * </pre>
 *
 * Lists are newest first. Names keep the spelling last seen; they are matched without regard to case. Scanners are
 * counted by address only: they have no name and no attempt of their own.
 */
public final class Attempts {
    /** What became of a connection. */
    public static final String JOINED = "joined", REFUSED = "refused", DISCONNECTED = "disconnected", SCANNED = "scanned";

    private static final int MAX_ADDRESSES = 4096;
    private static final int MAX_NAMES = 4096;
    private static final int NAMES_PER_ADDRESS = 64;
    private static final int ADDRESSES_PER_NAME = 64;
    private static final int REFUSALS_PER_NAME = 200;
    private static final int KEEP_ATTEMPTS = 5000;

    /** One attempt with a name: what the address view writes as a sentence. */
    public record Attempt(long time, String name, String address, String outcome, String why, String message,
                          boolean newAddress, String reason, List<String> mods) {
        Attempt(long time, String name, String address, String outcome, String why, String message, boolean newAddress) {
            this(time, name, address, outcome, why, message, newAddress, null, List.of());
        }

        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("time", time);
            m.put("name", name);
            m.put("address", address);
            m.put("outcome", outcome);
            m.put("why", why);
            m.put("message", message);
            m.put("newAddress", newAddress);
            if (reason != null) m.put("reason", reason);
            if (!mods.isEmpty()) m.put("mods", mods);
            return m;
        }
    }

    private static final class Count {
        String name;
        long first = Long.MAX_VALUE;
        long last;
        int attempts;
        int joins;
        int refused;

        void add(long time, String outcome) {
            first = Math.min(first, time);
            last = Math.max(last, time);
            attempts++;
            if (outcome.equals(JOINED)) joins++;
            if (outcome.equals(REFUSED)) refused++;
        }
    }

    private static final class Address {
        final String address;
        long first = Long.MAX_VALUE;
        long last;
        int joins;
        int refused;
        int disconnected;
        int scans;
        final Map<String, Count> names = new LinkedHashMap<>();
        final Map<String, Integer> reasons = new LinkedHashMap<>();

        Address(String address) {
            this.address = address;
        }
    }

    private static final class Use {
        final String address;
        long first = Long.MAX_VALUE;
        long last;
        int count;

        Use(String address) {
            this.address = address;
        }
    }

    private record Refusal(long time, String why, String message, String address) {}

    private static final class Name {
        String name;
        long first = Long.MAX_VALUE;
        long last;
        int attempts;
        int joins;
        int refusedCount;
        final Map<String, Use> joinedFrom = new LinkedHashMap<>();
        final ArrayDeque<Refusal> refused = new ArrayDeque<>();
    }

    private final Map<String, Address> addresses = new HashMap<>();
    private final Map<String, Name> names = new HashMap<>();
    /** Attempts with a name, in the order they were counted (nearly the order they happened). */
    private final ArrayDeque<Attempt> recent = new ArrayDeque<>();

    /**
     * Counts one attempt. name and address may be null (a scanner has no name; a refusal the log gives no address
     * for has none, until {@link #addressFound} links one).
     */
    public synchronized void add(long time, String name, String address, String outcome, String why, String message) {
        if (name != null) {
            remember(new Attempt(time, name, address, outcome, why, message, address != null && isNew(name, address)));
        }
        if (address != null) {
            Address a = addresses.computeIfAbsent(address, Address::new);
            a.first = Math.min(a.first, time);
            a.last = Math.max(a.last, time);
            switch (outcome) {
                case JOINED -> a.joins++;
                case REFUSED -> a.refused++;
                case DISCONNECTED -> a.disconnected++;
                default -> a.scans++;
            }
            if (name != null) {
                Count c = a.names.get(key(name));
                if (c == null && a.names.size() < NAMES_PER_ADDRESS) a.names.put(key(name), c = new Count());
                if (c != null) {
                    c.name = name;
                    c.add(time, outcome);
                }
            }
            if (addresses.size() > MAX_ADDRESSES) forgetOldest(addresses, x -> x.last);
        }
        if (name == null) return;
        Name n = names.computeIfAbsent(key(name), k -> new Name());
        n.name = name;
        n.first = Math.min(n.first, time);
        n.last = Math.max(n.last, time);
        n.attempts++;
        if (outcome.equals(JOINED)) {
            n.joins++;
            if (address != null) {
                Use u = n.joinedFrom.get(address);
                if (u == null && n.joinedFrom.size() < ADDRESSES_PER_NAME) n.joinedFrom.put(address, u = new Use(address));
                if (u != null) {
                    u.first = Math.min(u.first, time);
                    u.last = Math.max(u.last, time);
                    u.count++;
                }
            }
        } else if (outcome.equals(REFUSED)) {
            n.refusedCount++;
            n.refused.addLast(new Refusal(time, why, message, address));
            while (n.refused.size() > REFUSALS_PER_NAME) n.refused.pollFirst();
        }
        if (names.size() > MAX_NAMES) forgetOldest(names, x -> x.last);
    }

    /** A refusal counted without an address got one from a later line of the log: the same name, close in time. */
    public synchronized void addressFound(long time, String name, String address) {
        Name n = names.get(key(name));
        if (n == null) return;
        Refusal found = null;
        for (Refusal r : n.refused) if (r.time() == time && r.address() == null) found = r;
        if (found == null) return;
        List<Refusal> all = new ArrayList<>(n.refused);
        all.set(all.lastIndexOf(found), new Refusal(found.time(), found.why(), found.message(), address));
        n.refused.clear();
        n.refused.addAll(all);
        // The attempt itself, with its address and whether the address is new for the name.
        ArrayDeque<Attempt> after = new ArrayDeque<>();
        while (!recent.isEmpty() && after.size() < 2000) {
            Attempt x = recent.pollLast();
            if (x.time() == time && x.address() == null && x.outcome().equals(REFUSED) && x.name().equalsIgnoreCase(name)) {
                after.push(new Attempt(x.time(), x.name(), address, x.outcome(), x.why(), x.message(), isNew(name, address)));
                break;
            }
            after.push(x);
        }
        while (!after.isEmpty()) recent.addLast(after.pop());
        // Counted for the address now; the name's own count already has it.
        Address a = addresses.computeIfAbsent(address, Address::new);
        a.first = Math.min(a.first, time);
        a.last = Math.max(a.last, time);
        a.refused++;
        Count c = a.names.get(key(name));
        if (c == null && a.names.size() < NAMES_PER_ADDRESS) a.names.put(key(name), c = new Count());
        if (c != null) {
            c.name = name;
            c.add(time, REFUSED);
        }
    }

    /**
     * The server mod told of a refusal the log showed too: the attempt gets the mod's reason and the mods behind it,
     * and the address (when the log had none), and the address counts the reason.
     */
    public synchronized void refine(long time, String name, String address, String reason, List<String> mods) {
        if (name != null) {
            Attempt found = null;
            for (var it = recent.descendingIterator(); it.hasNext(); ) {
                Attempt x = it.next();
                if (time - x.time() > 60_000) break;
                if (x.outcome().equals(REFUSED) && x.reason() == null && x.name().equalsIgnoreCase(name)
                    && Math.abs(x.time() - time) <= 10_000) {
                    found = x;
                    break;
                }
            }
            if (found == null) return;
            if (found.address() == null && address != null) {
                addressFound(found.time(), found.name(), address);
                for (var it = recent.descendingIterator(); it.hasNext(); ) {
                    Attempt x = it.next();
                    if (x.time() == found.time() && x.name().equalsIgnoreCase(name) && x.outcome().equals(REFUSED)) {
                        found = x;
                        break;
                    }
                }
            }
            Attempt refined = new Attempt(found.time(), found.name(), found.address(), found.outcome(), found.why(),
                found.message(), found.newAddress(), reason, List.copyOf(mods));
            List<Attempt> all = new ArrayList<>(recent);
            all.set(all.lastIndexOf(found), refined);
            recent.clear();
            recent.addAll(all);
            if (found.address() != null) address = found.address();
        }
        if (address == null) return;
        Address a = addresses.get(address);
        if (a != null) a.reasons.merge(reason, 1, Integer::sum);
    }

    /** Whether a join as this name ever came from this address. */
    public synchronized boolean joinedFrom(String name, String address) {
        Name n = names.get(key(name));
        return n != null && n.joinedFrom.containsKey(address);
    }

    /** Whether this name has joined before, from other addresses only. */
    private boolean isNew(String name, String address) {
        Name n = names.get(key(name));
        return n != null && !n.joinedFrom.isEmpty() && !n.joinedFrom.containsKey(address);
    }

    private void remember(Attempt a) {
        recent.addLast(a);
        while (recent.size() > KEEP_ATTEMPTS) recent.pollFirst();
    }

    /** The flagged attempts since a time (see the class), oldest first. */
    public synchronized List<Attempt> flaggedSince(long since) {
        List<Attempt> out = new ArrayList<>();
        for (Attempt a : recent) if (a.newAddress() && a.time() >= since) out.add(a);
        out.sort(Comparator.comparingLong(Attempt::time));
        return out;
    }

    /**
     * The attempts as this name (any spelling), from this address, or both; null for either means any. Newest first,
     * at most max.
     */
    public synchronized List<Attempt> list(String name, String address, int max) {
        List<Attempt> out = new ArrayList<>();
        for (Attempt a : recent) {
            if (name != null && !a.name().equalsIgnoreCase(name)) continue;
            if (address != null && !address.equals(a.address())) continue;
            out.add(a);
        }
        out.sort(Comparator.comparingLong(Attempt::time).reversed());
        return out.size() > max ? new ArrayList<>(out.subList(0, max)) : out;
    }

    private static String key(String name) {
        return name.toLowerCase(Locale.ROOT);
    }

    private static <T> void forgetOldest(Map<String, T> map, java.util.function.ToLongFunction<T> last) {
        String oldest = null;
        long time = Long.MAX_VALUE;
        for (Map.Entry<String, T> e : map.entrySet()) {
            long t = last.applyAsLong(e.getValue());
            if (t < time) {
                time = t;
                oldest = e.getKey();
            }
        }
        if (oldest != null) map.remove(oldest);
    }

    // ---- what the pages ask for ---------------------------------------------------------------------------------

    /** One address, or null when the log never showed it. */
    public synchronized Map<String, Object> address(String address) {
        Address a = addresses.get(address);
        return a == null ? null : json(a, flagged(true));
    }

    /** One player name, or null when the log never showed it. */
    public synchronized Map<String, Object> name(String name) {
        Name n = names.get(key(name));
        return n == null ? null : json(n, flagged(false));
    }

    /**
     * Everything, the most recently seen first, at most max of each: {"addresses": [...], "names": [...],
     * "attempts": [...]}.
     */
    public synchronized Map<String, Object> toJson(int max) {
        List<Address> as = new ArrayList<>(addresses.values());
        as.sort(Comparator.comparingLong((Address a) -> a.last).reversed());
        List<Name> ns = new ArrayList<>(names.values());
        ns.sort(Comparator.comparingLong((Name n) -> n.last).reversed());
        Map<String, Integer> byAddress = flagged(true);
        Map<String, Integer> byName = flagged(false);
        List<Map<String, Object>> aj = new ArrayList<>();
        for (Address a : as.subList(0, Math.min(max, as.size()))) aj.add(json(a, byAddress));
        List<Map<String, Object>> nj = new ArrayList<>();
        for (Name n : ns.subList(0, Math.min(max, ns.size()))) nj.add(json(n, byName));
        List<Map<String, Object>> tj = new ArrayList<>();
        for (Attempt t : list(null, null, max)) tj.add(t.toJson());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("addresses", aj);
        m.put("names", nj);
        m.put("attempts", tj);
        return m;
    }

    /** How many flagged attempts each address (or each name, in lower case) has. */
    private Map<String, Integer> flagged(boolean byAddress) {
        Map<String, Integer> out = new HashMap<>();
        for (Attempt t : recent) {
            if (t.newAddress()) out.merge(byAddress ? t.address() : key(t.name()), 1, Integer::sum);
        }
        return out;
    }

    private static Map<String, Object> json(Address a, Map<String, Integer> flagged) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("address", a.address);
        m.put("first", a.first);
        m.put("last", a.last);
        m.put("attempts", a.joins + a.refused + a.disconnected + a.scans);
        m.put("joins", a.joins);
        m.put("refused", a.refused);
        m.put("disconnected", a.disconnected);
        m.put("scans", a.scans);
        m.put("flagged", flagged.getOrDefault(a.address, 0));
        if (!a.reasons.isEmpty()) m.put("reasons", new LinkedHashMap<>(a.reasons));
        List<Count> cs = new ArrayList<>(a.names.values());
        cs.sort(Comparator.comparingLong((Count c) -> c.last).reversed());
        List<Map<String, Object>> list = new ArrayList<>();
        for (Count c : cs) {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("name", c.name);
            x.put("attempts", c.attempts);
            x.put("joins", c.joins);
            x.put("refused", c.refused);
            x.put("first", c.first);
            x.put("last", c.last);
            list.add(x);
        }
        m.put("names", list);
        return m;
    }

    private static Map<String, Object> json(Name n, Map<String, Integer> flagged) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", n.name);
        m.put("first", n.first);
        m.put("last", n.last);
        m.put("attempts", n.attempts);
        m.put("joins", n.joins);
        m.put("refusedCount", n.refusedCount);
        m.put("flagged", flagged.getOrDefault(key(n.name), 0));
        List<Use> us = new ArrayList<>(n.joinedFrom.values());
        us.sort(Comparator.comparingLong((Use u) -> u.last).reversed());
        List<Map<String, Object>> from = new ArrayList<>();
        for (Use u : us) {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("address", u.address);
            x.put("count", u.count);
            x.put("first", u.first);
            x.put("last", u.last);
            from.add(x);
        }
        m.put("joinedFrom", from);
        List<Map<String, Object>> refused = new ArrayList<>();
        var it = n.refused.descendingIterator();
        while (it.hasNext()) {
            Refusal r = it.next();
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("time", r.time());
            x.put("why", r.why());
            x.put("message", r.message());
            x.put("address", r.address());
            refused.add(x);
        }
        m.put("refused", refused);
        return m;
    }
}
