package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.BooleanSupplier;

/**
 * What needs looking at, for the logbook's "Needs Attention" panel and the count beside the page list. Each item is a
 * map with "kind" (rcon, down, held, new-address, refused, crash, lag, disk, backup-failed, backup-old, update,
 * update-ready, maintenance) and what the page words it by.
 *
 * <p>A held item is a login the server mod's hold refused, waiting for an operator: {"kind": "held", "player",
 * "address", "time", "account"}. They come from state.json, while the server runs.
 *
 * <p>A refused item is one player name and reason over the last three days: {"kind": "refused", "player", "why",
 * "count", "time" (the latest), "message", "account", "addresses": [{"address", "count", "last", "joined"}]}, every
 * address an attempt came from, newest first; joined says whether that name has ever got in from that address.
 * account is the name's profile on this server ("microsoft", "none" for offline, "unknown"), or null without one.
 * With the server mod also "reason" (its reason for the latest) and "mods" (the mods behind mismatched channels).
 * Refusals by the mod's hold (a held item instead) and throttle (a flood, not a player) are left out.
 *
 * <p>A new-address item is one player name that has joined before and, over the last three days, came from addresses
 * it had never joined from (see {@link Attempts}): {"kind": "new-address", "player", "account", "count", "time",
 * "joins", "reasons": [why, ...], "addresses": [{"address", "count", "last"}]}. Attempts from an address that is
 * banned now are left out: they are dealt with. Refusals of such attempts are counted here, not as refused items.
 */
public final class Attention {
    private static final long DAY = 24L * 3_600_000;

    private final Config config;
    private final LogBook log;
    private final Players players;
    private final CrashReports crashes;
    private final Machine machine;
    private final Backups backups;
    private final Pack pack;
    private final ServerFiles files;
    private volatile BooleanSupplier updatesHere = () -> false;

    public Attention(Config config, LogBook log, Players players, CrashReports crashes, Machine machine, Backups backups,
                     Pack pack, ServerFiles files) {
        this.config = config;
        this.log = log;
        this.players = players;
        this.crashes = crashes;
        this.machine = machine;
        this.backups = backups;
        this.pack = pack;
        this.files = files;
    }

    /** Tells whether the Server page can update the pack here; without it the item names the terminal's command. */
    void updatesHere(BooleanSupplier can) {
        updatesHere = can;
    }

    /** What needs looking at now, given the server's state (from {@link ServerState#toJson}). */
    public List<Map<String, Object>> items(Map<String, Object> state) {
        List<Map<String, Object>> out = new ArrayList<>();
        long now = System.currentTimeMillis();

        if (!(Boolean) state.get("rcon")) {
            out.add(Map.of("kind", "rcon", "command", config.dashboardCommand("setup")));
        }
        Object st = state.get("state");
        if (st.equals("failed") || (st.equals("stopped") && Boolean.TRUE.equals(state.get("unexpected")))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "down");
            if (state.get("stoppedAt") != null) m.put("time", state.get("stoppedAt"));
            // The service restarted it several times and no longer does: it stays down until someone starts it.
            if (Boolean.TRUE.equals(state.get("gaveUp"))) m.put("gaveUp", true);
            out.add(m);
        }

        Map<String, String> accounts = players.accountsByName();
        out.addAll(held(files.state(), now, accounts, approvals(log.eventsSince(now - DAY))));
        // Like the events, nothing from before the history start.
        long recent = Math.max(now - 3 * DAY, log.historyStart());
        out.addAll(newAddresses(log.attempts().flaggedSince(recent), players.bannedAddressSet(), accounts));
        for (Map<String, Object> r : refusals(log.eventsSince(now - 3 * DAY), players.whitelistedNames(), log.attempts())) {
            r.put("account", accounts.get(((String) r.get("player")).toLowerCase(Locale.ROOT)));
            out.add(r);
        }

        for (Map<String, Object> c : crashes.list()) {
            if ((long) c.get("time") > recent) {
                Map<String, Object> m = new LinkedHashMap<>(c);
                m.put("kind", "crash");
                out.add(m);
                break;
            }
        }

        int lag = 0;
        long worst = 0;
        for (LogBook.Event e : log.eventsSince(now - 3_600_000)) {
            if (e.kind().equals(LogBook.LAG)) {
                lag++;
                worst = Math.max(worst, (long) e.detail().get("ms"));
            }
        }
        if (lag >= 3) out.add(Map.of("kind", "lag", "count", lag, "worst", worst));

        Map<String, Object> mach = machine.snapshot();
        if (mach.get("diskFree") instanceof Long free && mach.get("diskTotal") instanceof Long total
            && (free < 2L << 30 || free < total / 20)) {
            out.add(Map.of("kind", "disk", "free", free, "total", total));
        }

        if (backups.lastError() != null) {
            out.add(Map.of("kind", "backup-failed", "problem", backups.lastError().toJson()));
        }
        Long newest = backups.newestWorldBackup();
        if (config.backupEveryHours > 0 && st.equals("running")
            && (newest == null || now - newest > 2L * config.backupEveryHours * 3_600_000 + 3_600_000)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "backup-old");
            if (newest != null) m.put("time", newest);
            out.add(m);
        }

        Map<String, Object> p = pack.status(false);
        Map<String, Object> latest = Json.object(p.get("latest"));
        String installed = Json.string(p.get("installed"));
        String pending = Json.string(p.get("pending"));
        if (pending != null && !pending.equals(installed)) {
            // Downloaded while the server ran: it goes in at the server's next start.
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "update-ready");
            m.put("pending", pending);
            if (installed != null) m.put("installed", installed);
            out.add(m);
        }
        String have = pending != null && Pack.older(installed, pending) ? pending : installed;
        if (Pack.older(have, Json.string(latest.get("version")))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "update");
            m.put("installed", installed);
            m.put("latest", latest.get("version"));
            m.put("command", config.updateCommand());
            m.put("here", updatesHere.getAsBoolean());
            out.add(m);
        }
        if (files.control().maintenance()) out.add(Map.of("kind", "maintenance"));
        return out;
    }

    /**
     * When each held login was last approved, from the dashboard or as the mod tells: keyed by {@link #heldKey} of the
     * name and address, or by the name alone for an approval that names no address (one made before addresses were
     * named, which covered the name).
     */
    static Map<String, Long> approvals(List<LogBook.Event> recent) {
        Map<String, Long> out = new HashMap<>();
        for (LogBook.Event e : recent) {
            boolean approval = e.kind().equals(LogBook.APPROVED)
                || (e.kind().equals(LogBook.DASHBOARD) && "approve".equals(e.detail().get("what")));
            if (approval && e.player() != null) {
                out.merge(heldKey(e.player(), Json.string(e.detail().get("address"))), e.time(), Math::max);
            }
        }
        return out;
    }

    static String heldKey(String name, String address) {
        String key = name.toLowerCase(Locale.ROOT);
        return address == null ? key : key + '\u0000' + address;
    }

    /**
     * Logins the mod's hold refused that wait for an operator, from a state.json of a server that runs; not those
     * approved since (state.json says so within ten seconds; the page asks sooner).
     */
    static List<Map<String, Object>> held(ServerFiles.State state, long now, Map<String, String> accounts,
                                          Map<String, Long> approved) {
        List<Map<String, Object>> out = new ArrayList<>();
        // Saving paused for a backup stops state.json for a while; a stopped server can't approve anyone.
        if (state == null || state.stopped() > 0 || now - state.time() > 15 * 60_000) return out;
        for (Object o : Json.array(state.object("connections").get("held"))) {
            Map<String, Object> h = Json.object(o);
            String name = Json.string(h.get("name"));
            if (name == null || !Players.NAME.matcher(name).matches()) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "held");
            m.put("player", name);
            m.put("address", Json.string(h.get("address")));
            long time = ServerFiles.time(h.get("time"));
            if (time > 0) m.put("time", time);
            String address = Json.string(h.get("address"));
            if (approved.getOrDefault(heldKey(name, null), -1L) >= time
                || (address != null && approved.getOrDefault(heldKey(name, address), -1L) >= time)) continue;
            m.put("account", accounts.get(name.toLowerCase(Locale.ROOT)));
            out.add(m);
        }
        return out;
    }

    /**
     * Who couldn't get in, once per name and reason, with every address the attempts came from; not when the name
     * has got in since, or (refused by the whitelist) is on it now.
     */
    static List<Map<String, Object>> refusals(List<LogBook.Event> recent, Set<String> onList, Attempts attempts) {
        Map<String, Long> joinedAt = new HashMap<>();
        for (LogBook.Event e : recent) {
            if (e.kind().equals(LogBook.JOINED)) joinedAt.put(e.player().toLowerCase(Locale.ROOT), e.time());
        }
        // Refusals from an address new for their name belong to the new-address item.
        Set<String> flagged = new HashSet<>();
        for (Attempts.Attempt a : attempts.flaggedSince(recent.isEmpty() ? 0 : recent.get(0).time())) {
            if (a.outcome().equals(Attempts.REFUSED)) flagged.add(a.time() + "/" + a.name().toLowerCase(Locale.ROOT));
        }
        Map<String, Map<String, Object>> byNameWhy = new LinkedHashMap<>();
        Map<String, Map<String, Map<String, Object>>> addresses = new HashMap<>();
        for (LogBook.Event e : recent) {
            if (!e.kind().equals(LogBook.REFUSED)) continue;
            Object reason = e.detail().get("reason");
            if ("hold".equals(reason) || "throttled".equals(reason)) continue;
            String who = e.player().toLowerCase(Locale.ROOT);
            if (flagged.contains(e.time() + "/" + who)) continue;
            String why = (String) e.detail().get("why");
            Long joined = joinedAt.get(who);
            if (joined != null && joined > e.time()) continue;
            if (why.equals(LogBook.WHITELIST) && onList.contains(who)) continue;
            String key = who + "/" + why;
            Map<String, Object> r = byNameWhy.computeIfAbsent(key, k -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("kind", "refused");
                x.put("player", e.player());
                x.put("why", why);
                x.put("count", 0);
                return x;
            });
            r.put("count", (int) r.get("count") + 1);
            r.put("time", e.time());
            r.put("message", e.detail().get("message"));
            if (reason != null) r.put("reason", reason);
            List<Object> mods = Json.array(e.detail().get("mods"));
            if (!mods.isEmpty()) {
                Set<Object> all = new LinkedHashSet<>(Json.array(r.get("mods")));
                all.addAll(mods);
                r.put("mods", new ArrayList<>(all));
            }
            String address = (String) e.detail().get("address");
            if (address != null) {
                Map<String, Map<String, Object>> by = addresses.computeIfAbsent(key, k -> new LinkedHashMap<>());
                Map<String, Object> a = by.computeIfAbsent(address, k -> {
                    Map<String, Object> x = new LinkedHashMap<>();
                    x.put("address", k);
                    x.put("count", 0);
                    x.put("joined", attempts.joinedFrom(e.player(), k));
                    return x;
                });
                a.put("count", (int) a.get("count") + 1);
                a.put("last", e.time());
            }
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, Map<String, Object>> e : byNameWhy.entrySet()) {
            List<Map<String, Object>> list = new ArrayList<>(addresses.getOrDefault(e.getKey(), Map.of()).values());
            list.sort((a, b) -> Long.compare((long) b.get("last"), (long) a.get("last")));
            e.getValue().put("addresses", list);
            out.add(e.getValue());
        }
        return out;
    }

    /**
     * Names that have joined before and came from addresses they never joined from: one item per name, newest
     * first, with each such address and what became of the attempts. flagged: the flagged attempts, oldest first.
     */
    static List<Map<String, Object>> newAddresses(List<Attempts.Attempt> flagged, Set<String> banned,
                                                  Map<String, String> accounts) {
        Map<String, Map<String, Object>> byName = new LinkedHashMap<>();
        Map<String, Map<String, Map<String, Object>>> addresses = new HashMap<>();
        Map<String, Set<String>> reasons = new HashMap<>();
        for (Attempts.Attempt a : flagged) {
            if (banned.contains(a.address())) continue;
            String who = a.name().toLowerCase(Locale.ROOT);
            Map<String, Object> item = byName.computeIfAbsent(who, k -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("kind", "new-address");
                x.put("player", a.name());
                x.put("account", accounts.get(k));
                x.put("count", 0);
                x.put("joins", 0);
                return x;
            });
            item.put("player", a.name());
            item.put("count", (int) item.get("count") + 1);
            item.put("time", a.time());
            if (a.outcome().equals(Attempts.JOINED)) item.put("joins", (int) item.get("joins") + 1);
            if (a.outcome().equals(Attempts.REFUSED) && a.why() != null) {
                reasons.computeIfAbsent(who, k -> new LinkedHashSet<>()).add(a.why());
            }
            Map<String, Object> at = addresses.computeIfAbsent(who, k -> new LinkedHashMap<>())
                .computeIfAbsent(a.address(), k -> {
                    Map<String, Object> x = new LinkedHashMap<>();
                    x.put("address", k);
                    x.put("count", 0);
                    return x;
                });
            at.put("count", (int) at.get("count") + 1);
            at.put("last", a.time());
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, Map<String, Object>> e : byName.entrySet()) {
            List<Map<String, Object>> list = new ArrayList<>(addresses.get(e.getKey()).values());
            list.sort((a, b) -> Long.compare((long) b.get("last"), (long) a.get("last")));
            e.getValue().put("reasons", new ArrayList<>(reasons.getOrDefault(e.getKey(), Set.of())));
            e.getValue().put("addresses", list);
            out.add(e.getValue());
        }
        out.sort((a, b) -> Long.compare((long) b.get("time"), (long) a.get("time")));
        return out;
    }
}
