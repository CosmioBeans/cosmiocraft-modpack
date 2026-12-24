package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The World page: the world, its backups and their schedule, the game rules, pregeneration and the jobs that replace
 * the world ({@link World} does the work). The backups started by hand and by the schedule are made here, never while
 * a start, stop or restart runs.
 */
final class WorldPage extends DashboardPart {
    /** When the schedule last tried a backup: after a failure it waits a quarter of an hour. */
    private volatile long lastScheduledTry;

    WorldPage(Dashboard dashboard) {
        super(dashboard);
    }

    /**
     * The World page: the world and its facts, the backups, the job under way, the game rules and pregeneration; with
     * the server's state and the backup settings.
     */
    public Map<String, Object> page() {
        boolean running = running();
        Map<String, Object> m = world.page(running);
        m.put("running", running);
        Players.Online o = state.online();
        m.put("online", o == null ? null : o.count());
        m.put("updating", update.running());
        m.put("busy", backups.busy());
        m.put("canStart", control.canStart());
        Map<String, Object> schedule = new LinkedHashMap<>();
        schedule.put("every", config.backupEveryHours);
        schedule.put("keep", config.keepWorldBackups);
        schedule.put("next", backups.nextDue(System.currentTimeMillis()));
        m.put("schedule", schedule);
        m.put("error", backups.lastError() == null ? null : backups.lastError().toJson());
        Map<String, Object> folders = new LinkedHashMap<>();
        folders.put("world", shown(config.worldBackups));
        folders.put("update", shown(config.updateBackups));
        m.put("folders", folders);
        return m;
    }

    /** A folder as the pages show it: from the server folder when it's inside it, else in full. */
    private String shown(Path folder) {
        Path a = folder.toAbsolutePath().normalize();
        Path s = config.server.toAbsolutePath().normalize();
        return a.startsWith(s) && !a.equals(s) ? s.relativize(a).toString() : a.toString();
    }

    /**
     * What the World page asks for: action keep (name, keep), delete (kind, name), schedule (every, keep), rule (name,
     * value), restore (kind, name, confirm, settings), new (seed, levelName, rules, keepSpawn), retry (seed), keepNew,
     * pregen (what, dimension, radius).
     */
    public Map<String, Object> action(Map<String, Object> b, String from) throws RequestError {
        String action = Json.string(b.get("action"));
        WorldJobs.Job job;
        switch (action == null ? "" : action) {
            case "keep" -> {
                world.keep(Json.string(b.get("name")), Boolean.TRUE.equals(b.get("keep")), from);
                return Map.of("done", true);
            }
            case "delete" -> {
                world.delete(Json.string(b.get("kind")), Json.string(b.get("name")), from);
                dashboard.backupsChanged();
                return Map.of("done", true);
            }
            case "schedule" -> {
                world.backupSettings(b.get("every") instanceof Number n ? n.longValue() : -1,
                    b.get("keep") instanceof Number n ? n.longValue() : -1, from);
                return Map.of("done", true);
            }
            case "rule" -> {
                Object value = b.get("value");
                world.setRule(Json.string(b.get("name")), value == null ? null : String.valueOf(value), rcon::run, running(), from);
                return Map.of("done", true);
            }
            case "restore" -> job = world.restore(Json.string(b.get("kind")), Json.string(b.get("name")),
                Json.string(b.get("confirm")), Boolean.TRUE.equals(b.get("settings")), from);
            case "new" -> {
                Map<String, String> rules = new LinkedHashMap<>();
                for (Map.Entry<String, Object> e : Json.object(b.get("rules")).entrySet()) {
                    rules.put(e.getKey(), e.getValue() == null ? null : String.valueOf(e.getValue()));
                }
                job = world.newWorld(Json.string(b.get("seed")), Json.string(b.get("levelName")), rules,
                    Boolean.TRUE.equals(b.get("keepSpawn")), from);
            }
            case "retry" -> job = world.retry(Json.string(b.get("seed")), from);
            case "keepNew" -> {
                world.keepNew(from);
                return Map.of("done", true);
            }
            case "pregen" -> {
                long radius = b.get("radius") instanceof Number n ? n.longValue() : 0;
                String answer = world.pregen(Json.string(b.get("what")), Json.string(b.get("dimension")),
                    (int) Math.max(0, Math.min(radius, Integer.MAX_VALUE)), rcon::run, running(), from);
                return Map.of("answer", answer);
            }
            default -> throw new RequestError("request.incomplete", "Unknown World page action.");
        }
        state.forget();
        return job.toJson();
    }

    /** Starts a world backup in the background. A second click while one runs is refused, not recorded as a failure. */
    public void backupNow(String from) throws RequestError {
        backupNow(from, (b, problem) -> {});
    }

    /** What a backup started by {@link #backupNow(String, BackupDone)} came to: the backup, or the problem. */
    public interface BackupDone {
        void done(Backups.Backup backup, Problem problem);
    }

    public void backupNow(String from, BackupDone then) throws RequestError {
        update.refuse();
        // Between stopped and running the game writes its files without taking commands.
        boolean running = running();
        if (!running && state.gameUp()) throw new RequestError("server.starting", "The server is starting or stopping.");
        synchronized (dashboard.actions) {
            refuseWhileControlling();
            if (!backups.claim()) throw new RequestError("backup.busy", "A backup is already in progress.");
        }
        Thread.ofVirtual().name("backup").start(() -> {
            Map<String, Object> d = from(from);
            try {
                Backups.Backup b = backups.makeClaimed(rcon::run, running);
                d.put("file", b.name());
                notes.note(null, "backup", "World backup " + b.name(), d);
                dashboard.backupsChanged(); // the new backup completes in /cosmiocraft at the next heartbeat
                then.done(b, null);
            } catch (IOException | RuntimeException e) {
                Problem p = Problem.of(e instanceof IOException io ? io : new IOException(e.toString(), e));
                d.put("problem", p.toJson());
                notes.note(null, "backupFailed", "World backup failed: " + p.getMessage(), d);
                then.done(null, p);
            }
        });
    }

    private void refuseWhileControlling() throws RequestError {
        if (control.busy()) {
            throw new RequestError("backup.control", "A start, stop or restart is in progress: the backup waits until it ends.");
        }
    }

    /** The backup of the schedule, when one is due: every minute's check. */
    void scheduledBackup() {
        if (config.backupEveryHours == 0 || backups.busy() || update.running()) return;
        Long due = backups.nextDue(System.currentTimeMillis());
        if (due == null || due > System.currentTimeMillis()) return;
        // An unchanged world isn't backed up again: only while the server runs.
        if (!running()) return;
        // After a failure, wait a quarter of an hour before trying again.
        if (backups.lastError() != null && System.currentTimeMillis() - lastScheduledTry < 15 * 60_000) return;
        synchronized (dashboard.actions) {
            // A stop or restart under way (or its warning) comes first; the backup runs at a later tick.
            if (control.busy() || !backups.claim()) return;
        }
        lastScheduledTry = System.currentTimeMillis();
        try {
            Backups.Backup b = backups.makeClaimed(rcon::run, true);
            notes.note(null, "backup", "World backup " + b.name(), Map.of("file", b.name(), "scheduled", true));
        } catch (IOException e) {
            notes.note(null, "backupFailed", "Scheduled world backup failed: " + e.getMessage(),
                Map.of("problem", Problem.of(e).toJson(), "scheduled", true));
        }
    }
}
