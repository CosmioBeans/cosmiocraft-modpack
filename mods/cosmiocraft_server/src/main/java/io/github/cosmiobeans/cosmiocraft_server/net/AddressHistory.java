package io.github.cosmiobeans.cosmiocraft_server.net;

import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * For each player name, the addresses it has joined from (or that an operator approved), with first and last use.
 * An address leaves the history when it has not been used for the days to keep. Thread-safe: logins arrive on
 * network threads.
 */
public final class AddressHistory {
    public static final int FORMAT = 1;

    /** One address of one name. {@code joins} counts completed joins; an approved address may have none. */
    public record Use(String address, Instant first, Instant last, int joins, boolean approved) {
    }

    private static final class Entry {
        String name;
        final Map<String, Use> uses = new LinkedHashMap<>();
    }

    private final Map<String, Entry> names = new HashMap<>();
    private final Map<String, Instant> alerted = new HashMap<>();
    private boolean dirty;

    /** Whether the name has any address in its history. */
    public synchronized boolean knows(String name) {
        Entry entry = names.get(Accounts.nameKey(name));
        return entry != null && !entry.uses.isEmpty();
    }

    public synchronized boolean hasUsed(String name, String address) {
        Entry entry = names.get(Accounts.nameKey(name));
        return entry != null && entry.uses.containsKey(address);
    }

    public synchronized int addressCount(String name) {
        Entry entry = names.get(Accounts.nameKey(name));
        return entry == null ? 0 : entry.uses.size();
    }

    /** A completed join of the name from the address. */
    public synchronized void recordJoin(String name, String address, Instant now) {
        Entry entry = entry(name);
        Use old = entry.uses.get(address);
        entry.uses.put(address, old == null
                ? new Use(address, now, now, 1, false)
                : new Use(address, old.first(), now, old.joins() + 1, old.approved()));
        dirty = true;
    }

    /** An operator's approval of the address for the name. */
    public synchronized void approve(String name, String address, Instant now) {
        Entry entry = entry(name);
        Use old = entry.uses.get(address);
        entry.uses.put(address, old == null
                ? new Use(address, now, now, 0, true)
                : new Use(address, old.first(), now, old.joins(), true));
        dirty = true;
    }

    /**
     * Whether a login attempt as the name from the address should raise an alert: the name is known, the address
     * is new for it, and no alert for the same name and network ({@link Accounts#group}) was raised within
     * {@code quiet}, so a client that changes its IPv6 address raises one alert, not one per address.
     */
    public synchronized boolean shouldAlert(String name, String address, Instant now, Duration quiet) {
        if (!knows(name) || hasUsed(name, address)) {
            return false;
        }
        String key = Accounts.nameKey(name) + '\u0000' + Accounts.group(address);
        Instant last = alerted.get(key);
        if (last != null && last.plus(quiet).isAfter(now)) {
            return false;
        }
        alerted.put(key, now);
        alerted.values().removeIf(time -> time.plus(quiet).isBefore(now));
        return true;
    }

    /** Drops addresses whose last use is older than keep, and names left without addresses. */
    public synchronized void prune(Instant now, Duration keep) {
        Instant oldest = now.minus(keep);
        Iterator<Entry> entries = names.values().iterator();
        while (entries.hasNext()) {
            Entry entry = entries.next();
            if (entry.uses.values().removeIf(use -> use.last().isBefore(oldest))) {
                dirty = true;
            }
            if (entry.uses.isEmpty()) {
                entries.remove();
                dirty = true;
            }
        }
    }

    /** True once after each change, so the file is written only when something changed. */
    public synchronized boolean takeDirty() {
        boolean was = dirty;
        dirty = false;
        return was;
    }

    public synchronized void markDirty() {
        dirty = true;
    }

    private Entry entry(String name) {
        Entry entry = names.computeIfAbsent(Accounts.nameKey(name), key -> new Entry());
        entry.name = name;
        return entry;
    }

    public synchronized JsonObject toJson() {
        JsonObject root = new JsonObject();
        root.addProperty("v", FORMAT);
        JsonObject all = new JsonObject();
        for (Map.Entry<String, Entry> named : names.entrySet()) {
            JsonObject name = new JsonObject();
            name.addProperty("name", named.getValue().name);
            JsonObject addresses = new JsonObject();
            for (Use use : named.getValue().uses.values()) {
                JsonObject item = new JsonObject();
                item.addProperty("first", Json.time(use.first()));
                item.addProperty("last", Json.time(use.last()));
                item.addProperty("joins", use.joins());
                item.addProperty("approved", use.approved());
                addresses.add(use.address(), item);
            }
            name.add("addresses", addresses);
            all.add(named.getKey(), name);
        }
        root.add("names", all);
        return root;
    }

    /** Reads a history written by {@link #toJson}; an unknown major format gives an empty history. */
    public static AddressHistory fromJson(JsonObject root) {
        AddressHistory history = new AddressHistory();
        if (root == null || Json.integer(root, "v", -1) != FORMAT) {
            return history;
        }
        for (Map.Entry<String, com.google.gson.JsonElement> named : Json.object(root, "names").entrySet()) {
            if (!named.getValue().isJsonObject()) {
                continue;
            }
            JsonObject name = named.getValue().getAsJsonObject();
            Entry entry = new Entry();
            entry.name = Json.string(name, "name") != null ? Json.string(name, "name") : named.getKey();
            for (Map.Entry<String, com.google.gson.JsonElement> address : Json.object(name, "addresses").entrySet()) {
                if (!address.getValue().isJsonObject()) {
                    continue;
                }
                JsonObject item = address.getValue().getAsJsonObject();
                Instant first = Json.instant(item, "first");
                Instant last = Json.instant(item, "last");
                if (first == null || last == null) {
                    continue;
                }
                boolean approved = Json.bool(item, "approved", false);
                entry.uses.put(address.getKey(),
                        new Use(address.getKey(), first, last, Json.integer(item, "joins", 0), approved));
            }
            if (!entry.uses.isEmpty()) {
                history.names.put(Accounts.nameKey(entry.name), entry);
            }
        }
        return history;
    }
}
