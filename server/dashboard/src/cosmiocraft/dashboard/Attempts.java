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
 * <p>As JSON (GET /api/attempts, see {@link #toJson}):
 *
 * <pre>
 * address: { "address": "203.0.113.7", "first": ms, "last": ms,
 *            "attempts": n, "joins": n, "refused": n, "disconnected": n, "scans": n,
 *            "names": [ { "name": "Tomasz_W", "attempts": n, "joins": n, "refused": n, "first": ms, "last": ms } ] }
 * name:    { "name": "Tomasz_W", "first": ms, "last": ms, "joins": n, "refusedCount": n,
 *            "joinedFrom": [ { "address": "203.0.113.7", "count": n, "first": ms, "last": ms } ],
 *            "refused": [ { "time": ms, "why": "neoforge", "message": "...", "address": "198.51.100.2" or null } ] }
 * </pre>
 *
 * Lists are newest first. Names keep the spelling last seen; they are matched without regard to case.
 */
public final class Attempts {
    /** What became of a connection. */
    public static final String JOINED = "joined", REFUSED = "refused", DISCONNECTED = "disconnected", SCANNED = "scanned";

    private static final int MAX_ADDRESSES = 4096;
    private static final int MAX_NAMES = 4096;
    private static final int NAMES_PER_ADDRESS = 64;
    private static final int ADDRESSES_PER_NAME = 64;
    private static final int REFUSALS_PER_NAME = 200;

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
        int joins;
        int refusedCount;
        final Map<String, Use> joinedFrom = new LinkedHashMap<>();
        final ArrayDeque<Refusal> refused = new ArrayDeque<>();
    }

    private final Map<String, Address> addresses = new HashMap<>();
    private final Map<String, Name> names = new HashMap<>();

    /**
     * Counts one attempt. name and address may be null (a scanner has no name; a refusal the log gives no address
     * for has none, until {@link #addressFound} links one).
     */
    public synchronized void add(long time, String name, String address, String outcome, String why, String message) {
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

    /** Whether a join as this name ever came from this address. */
    public synchronized boolean joinedFrom(String name, String address) {
        Name n = names.get(key(name));
        return n != null && n.joinedFrom.containsKey(address);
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
        return a == null ? null : json(a);
    }

    /** One player name, or null when the log never showed it. */
    public synchronized Map<String, Object> name(String name) {
        Name n = names.get(key(name));
        return n == null ? null : json(n);
    }

    /** Everything, the most recently seen first, at most max of each: {"addresses": [...], "names": [...]}. */
    public synchronized Map<String, Object> toJson(int max) {
        List<Address> as = new ArrayList<>(addresses.values());
        as.sort(Comparator.comparingLong((Address a) -> a.last).reversed());
        List<Name> ns = new ArrayList<>(names.values());
        ns.sort(Comparator.comparingLong((Name n) -> n.last).reversed());
        List<Map<String, Object>> aj = new ArrayList<>();
        for (Address a : as.subList(0, Math.min(max, as.size()))) aj.add(json(a));
        List<Map<String, Object>> nj = new ArrayList<>();
        for (Name n : ns.subList(0, Math.min(max, ns.size()))) nj.add(json(n));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("addresses", aj);
        m.put("names", nj);
        return m;
    }

    private static Map<String, Object> json(Address a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("address", a.address);
        m.put("first", a.first);
        m.put("last", a.last);
        m.put("attempts", a.joins + a.refused + a.disconnected + a.scans);
        m.put("joins", a.joins);
        m.put("refused", a.refused);
        m.put("disconnected", a.disconnected);
        m.put("scans", a.scans);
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

    private static Map<String, Object> json(Name n) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", n.name);
        m.put("first", n.first);
        m.put("last", n.last);
        m.put("joins", n.joins);
        m.put("refusedCount", n.refusedCount);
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
