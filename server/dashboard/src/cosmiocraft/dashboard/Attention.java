package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * What needs looking at, for the logbook's "Needs attention" panel and the count beside the page list. Each item is a
 * map with "kind" (rcon, down, refused, crash, lag, disk, backup-failed, backup-old, update) and what the page words
 * it by.
 *
 * <p>A refused item is one player name and reason over the last three days: {"kind": "refused", "player", "why",
 * "count", "time" (the latest), "message", "addresses": [{"address", "count", "last", "joined"}]}, every address an
 * attempt came from, newest first; joined says whether that name has ever got in from that address.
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

    public Attention(Config config, LogBook log, Players players, CrashReports crashes, Machine machine, Backups backups,
                     Pack pack) {
        this.config = config;
        this.log = log;
        this.players = players;
        this.crashes = crashes;
        this.machine = machine;
        this.backups = backups;
        this.pack = pack;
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
            out.add(m);
        }

        out.addAll(refusals(log.eventsSince(now - 3 * DAY), players.whitelistedNames(), log.attempts()));

        for (Map<String, Object> c : crashes.list()) {
            if ((long) c.get("time") > now - 3 * DAY) {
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
        if (Pack.older((String) p.get("installed"), Json.string(latest.get("version")))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "update");
            m.put("installed", p.get("installed"));
            m.put("latest", latest.get("version"));
            m.put("command", config.updateCommand());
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
        Map<String, Map<String, Object>> byNameWhy = new LinkedHashMap<>();
        Map<String, Map<String, Map<String, Object>>> addresses = new HashMap<>();
        for (LogBook.Event e : recent) {
            if (!e.kind().equals(LogBook.REFUSED)) continue;
            String who = e.player().toLowerCase(Locale.ROOT);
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
}
