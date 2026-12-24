package cosmiocraft.dashboard;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * What the /cosmiocraft commands of CosmioCraft server tools do, request by request ({@link Requests}). Each action
 * calls the same method of {@link Dashboard} as the page that does it, so a command and a click are refused for the
 * same reasons and recorded alike. Answers are text keys the mod words in the asker's language, with plain values:
 * times as "2026-12-14 04:00" in the server's time zone, sizes as "1.2 GB".
 *
 * <p>Actions and their values: status; restart and stop (when: "now", "at" with at in ms, or "cancel"); backup;
 * backups; keep and unkeep (name); restore (name, confirm); maintenance (on); update; logbook (count).
 */
final class Commands implements Requests.Handler {
    static final int BACKUPS_SHOWN = 10;
    static final int LOGBOOK_MAX = 50;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.ROOT);

    private final Dashboard d;

    Commands(Dashboard dashboard) {
        this.d = dashboard;
    }

    @Override
    public void handle(Requests.Request r, Requests.Reply reply) throws RequestError {
        switch (r.action()) {
            case "status" -> reply.send(true, status());
            case "restart", "stop" -> control(r, reply);
            case "backup" -> backup(r, reply);
            case "backups" -> reply.send(true, backups());
            case "keep", "unkeep" -> keep(r, reply);
            case "restore" -> restore(r, reply);
            case "maintenance" -> {
                boolean on = r.flag("on");
                d.maintenance(on, r.from());
                reply.send(true, Requests.Line.of(on ? "maintenance.on" : "maintenance.off"));
            }
            case "update" -> reply.send(true, update());
            case "logbook" -> reply.send(true, logbook((int) r.number("count")));
            default -> throw new RequestError("request.unknown", "The dashboard does not know the request "
                + r.action() + "; it may be older than the server tools mod.", "action", r.action());
        }
    }

    // ---- stop and restart -----------------------------------------------------------------------------------------

    private void control(Requests.Request r, Requests.Reply reply) throws RequestError {
        String kind = r.action();
        String when = r.text("when");
        switch (when == null ? "" : when) {
            case "now" -> {
                d.control(kind, Control.Notices.ENGLISH, r.from());
                int seconds = d.config.warnSeconds;
                reply.send(true, seconds > 0 ? Requests.Line.of(kind + ".begins", seconds)
                    : Requests.Line.of(kind + ".now"));
            }
            case "at" -> {
                if (!kind.equals("restart")) throw incomplete();
                long at = r.number("at");
                d.planRestart(at, Control.Notices.ENGLISH, r.from());
                reply.send(true, Requests.Line.of("restart.planned", time(at)));
            }
            case "cancel" -> {
                Object doing = d.control.status().get("doing");
                boolean under = kind.equals("stop") ? "stopping".equals(doing) : "restarting".equals(doing);
                if (under && d.cancel(r.from())) {
                    reply.send(true, Requests.Line.of(kind + ".cancelled"));
                    return;
                }
                Long planned = d.files.control().restartAt();
                if (kind.equals("restart") && planned != null && d.unplanRestart(r.from())) {
                    reply.send(true, Requests.Line.of("restart.unplanned", time(planned)));
                    return;
                }
                throw new RequestError("control.nothing", "No " + kind + " to cancel.", "kind", kind);
            }
            default -> throw incomplete();
        }
    }

    // ---- backups ----------------------------------------------------------------------------------------------------

    /** Answers when the backup begins and again when it ends; a small world's end may not overtake its beginning. */
    private void backup(Requests.Request r, Requests.Reply reply) throws RequestError {
        synchronized (reply) {
            d.worldPage.backupNow(r.from(), (b, problem) -> {
                if (b != null) reply.send(true, Requests.Line.of("backup.done", b.name(), size(b.bytes())));
                else reply.fail(problem);
            });
            reply.send(false, Requests.Line.of("backup.begins"));
        }
    }

    private List<Requests.Line> backups() {
        List<Backups.Backup> all = d.backups.list();
        if (all.isEmpty()) return List.of(Requests.Line.of("backups.none"));
        Set<String> kept = d.backups.kept();
        List<Requests.Line> out = new ArrayList<>();
        out.add(Requests.Line.of("backups.title", Math.min(all.size(), BACKUPS_SHOWN), all.size()));
        for (Backups.Backup b : all.subList(0, Math.min(all.size(), BACKUPS_SHOWN))) {
            String key = kept.contains(b.name()) ? "backups.kept_line"
                : b.kind().equals("update") ? "backups.update_line" : "backups.line";
            out.add(Requests.Line.of(key, b.name(), time(b.time()), size(b.bytes())));
        }
        return out;
    }

    private void keep(Requests.Request r, Requests.Reply reply) throws RequestError {
        boolean keep = r.action().equals("keep");
        String name = r.text("name");
        d.world.keep(name, keep, r.from());
        reply.send(true, Requests.Line.of(keep ? "backup.kept" : "backup.unkept", name));
    }

    /**
     * A restore stops the server, so the mod is gone before it ends: the answer comes when it begins, and the World page
     * and the logbook show the rest. Without confirm it only says what would happen.
     */
    private void restore(Requests.Request r, Requests.Reply reply) throws RequestError {
        String name = r.text("name");
        String kind = kindOf(name);
        if (d.backups.find(kind, name) == null) throw new RequestError("backup.missing", "No such backup.");
        if (!r.flag("confirm")) {
            reply.send(true, Requests.Line.of("restore.confirm", name, name));
            return;
        }
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("action", "restore");
        b.put("kind", kind);
        b.put("name", name);
        b.put("confirm", name);
        b.put("settings", false);
        d.worldPage.action(b, r.from());
        reply.send(true, Requests.Line.of("restore.begins", name));
    }

    /** The kind of a backup by its name: the updater's are cosmiocraft-<stamp>, the dashboard's world-<stamp>. */
    static String kindOf(String name) {
        return name != null && name.startsWith("cosmiocraft-") ? "update" : "world";
    }

    // ---- what the pages show --------------------------------------------------------------------------------------

    private List<Requests.Line> status() {
        List<Requests.Line> out = new ArrayList<>();
        Map<String, Object> control = d.control.status();
        if ("restarting".equals(control.get("doing")) || "stopping".equals(control.get("doing"))) {
            out.add(Requests.Line.of("status." + control.get("doing")));
        }
        Long newest = d.backups.newestWorldBackup();
        out.add(newest == null ? Requests.Line.of("status.no_backup") : Requests.Line.of("status.backup", time(newest)));
        Long next = d.backups.nextDue(System.currentTimeMillis());
        if (next != null) out.add(Requests.Line.of("status.next_backup", time(Math.max(next, System.currentTimeMillis()))));
        Map<String, Object> pack = d.pack.status(false);
        String installed = Json.string(pack.get("installed"));
        String pending = Json.string(pack.get("pending"));
        String latest = Json.string(Json.object(pack.get("latest")).get("version"));
        if (pending != null) out.add(Requests.Line.of("status.update_waiting", pending));
        else if (latest != null && Pack.older(installed, latest)) out.add(Requests.Line.of("status.update_newer", latest));
        return out;
    }

    private List<Requests.Line> update() {
        Map<String, Object> pack = d.pack.status(false);
        String installed = Json.string(pack.get("installed"));
        String pending = Json.string(pack.get("pending"));
        String latest = Json.string(Json.object(pack.get("latest")).get("version"));
        List<Requests.Line> out = new ArrayList<>();
        out.add(installed == null ? Requests.Line.of("update.unknown") : Requests.Line.of("update.installed", installed));
        if (latest == null) out.add(Requests.Line.of("update.unchecked"));
        else if (Pack.older(installed, latest)) out.add(Requests.Line.of("update.newer", latest));
        else out.add(Requests.Line.of("update.current"));
        if (pending != null) out.add(Requests.Line.of("update.waiting", pending));
        else if (latest != null && Pack.older(installed, latest)) out.add(Requests.Line.of("update.how", d.config.updateCommand()));
        return out;
    }

    /** The newest of the dashboard's own records (starts, stops, backups, player changes), in English as recorded. */
    private List<Requests.Line> logbook(int count) {
        int max = Math.max(1, Math.min(count <= 0 ? 10 : count, LOGBOOK_MAX));
        List<Requests.Line> out = new ArrayList<>();
        for (LogBook.Event e : d.log.newest(2000)) {
            if (!e.kind().equals(LogBook.DASHBOARD)) continue;
            out.add(Requests.Line.of("logbook.line", time(e.time()), e.text()));
            if (out.size() == max) break;
        }
        return out.isEmpty() ? List.of(Requests.Line.of("logbook.none")) : out;
    }

    // ---- values ---------------------------------------------------------------------------------------------------

    private String time(long ms) {
        return TIME.format(Instant.ofEpochMilli(ms).atZone(d.zone));
    }

    static String time(long ms, ZoneId zone) {
        return TIME.format(Instant.ofEpochMilli(ms).atZone(zone));
    }

    /** Bytes in the units people read: 512 B, 3.4 MB, 1.2 GB. */
    static String size(long bytes) {
        if (bytes < 1024) return bytes + " B";
        String[] units = {"KB", "MB", "GB", "TB"};
        double v = bytes;
        int u = -1;
        do {
            v /= 1024;
            u++;
        } while (v >= 1024 && u < units.length - 1);
        return String.format(Locale.ROOT, v < 10 ? "%.1f %s" : "%.0f %s", v, units[u]);
    }

    private static RequestError incomplete() {
        return new RequestError("request.incomplete", "The request is missing a value.");
    }
}
