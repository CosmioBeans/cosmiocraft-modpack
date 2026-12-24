package cosmiocraft.dashboard;

import java.io.IOException;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.UnaryOperator;

/**
 * A restart planned for a set time, and the maintenance flag. Both live in control.json ({@link ServerFiles}), which
 * CosmioCraft server tools reads: the mod counts down to the restart in each player's language (10 and 5 minutes,
 * 1 minute, 30 and 10 seconds), says so when the plan is called off, and puts the maintenance flag in the server's
 * status ping. The mod never restarts the server itself: the dashboard does, at the planned time, with the warning
 * WARN_SECONDS before it like any restart. Without the mod the restart happens all the same, with an English chat
 * warning only.
 *
 * <p>Since the plan is in control.json alone, it outlasts a restart of the dashboard. It is cleared once the server
 * is back from the restart; when the restart is called off or fails; when the server is not running at the time; and
 * when the time passed more than five minutes ago without a restart (the dashboard was not running then).
 */
public final class RestartPlan {
    static final long MIN_AHEAD = 60_000;
    static final long MAX_AHEAD = 7 * 24 * 3_600_000L;
    /** How late a planned restart may still begin. */
    static final long LATE = 5 * 60_000;
    /** How long to wait for the server to be back before the plan is cleared all the same. */
    static final long BACK_WAIT = 20 * 60_000;

    /** What the plan needs of the rest of the dashboard. */
    public interface Server {
        boolean running();

        boolean canRestart();

        /** When the server last finished starting, while it runs. */
        Long startedAt();

        /** Begins the restart (with the chat warning); throws when it can't begin now. */
        void restart(Control.Notices notices) throws RequestError;

        /** Whether a start, stop or restart is under way. */
        boolean busy();

        /** Whether a world backup is under way, which holds the restart back until it ends. */
        default boolean backingUp() {
            return false;
        }

        /** How the last one ended: done, cancelled or failed. */
        String outcome();
    }

    private final ServerFiles files;
    private final ActionNotes notes;
    private final Server server;
    private final long warnMs;
    private volatile Control.Notices notices = Control.Notices.ENGLISH;
    /** When the planned restart began; 0 while none is under way. */
    private volatile long begun;
    /** Whether the planned restart waited for a world backup: then it isn't late, however long the backup took. */
    private volatile boolean held;
    /** Whether other work on the server refused the planned restart: a plan given up for that is not a missed one. */
    private volatile boolean refused;
    /** Readings in a row that found the server stopped at the planned time. */
    private int stoppedReadings;

    public RestartPlan(ServerFiles files, ActionNotes notes, int warnSeconds, Server server) {
        this.files = files;
        this.notes = notes;
        this.server = server;
        this.warnMs = Math.max(0, warnSeconds) * 1000L;
    }

    /** For the pages: restartAt (ms, or absent), maintenance, whether the restart is under way, and when it begins. */
    public Map<String, Object> toJson() {
        ServerFiles.Control c = files.control();
        Map<String, Object> m = new LinkedHashMap<>();
        if (c.restartAt() != null) {
            m.put("restartAt", c.restartAt());
            m.put("begins", c.restartAt() - warnMs);
            m.put("begun", begun > 0);
        }
        m.put("maintenance", c.maintenance());
        return m;
    }

    /** Plans the restart for a time (ms), from one minute to seven days ahead. notices: as for any restart. */
    public synchronized void plan(long at, Control.Notices notices, String from) throws RequestError {
        long now = System.currentTimeMillis();
        if (!server.canRestart()) {
            throw new RequestError("control.noRestart", "No way to start this server again is configured: "
                + "no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
        }
        if (begun > 0) throw new RequestError("control.busy", "The planned restart is in progress.", "doing", "restarting");
        if (at < now + MIN_AHEAD) throw new RequestError("plan.soon", "The restart time must be at least a minute ahead.");
        if (at > now + MAX_AHEAD) throw new RequestError("plan.far", "The restart time must be at most seven days ahead.");
        write(c -> c.withRestartAt(at));
        this.notices = notices == null ? Control.Notices.ENGLISH : notices;
        Map<String, Object> d = detail(from);
        d.put("at", at);
        notes.note(null, "restartPlanned", "Restart planned for " + Commands.time(at, ZoneId.systemDefault()), d);
    }

    /** Calls off the planned restart; whether there was one that had not begun. */
    public synchronized boolean cancel(String from) throws RequestError {
        ServerFiles.Control c = files.control();
        if (c.restartAt() == null || begun > 0) return false;
        write(x -> x.withRestartAt(null));
        Map<String, Object> d = detail(from);
        d.put("at", c.restartAt());
        notes.note(null, "restartUnplanned", "Planned restart for " + Commands.time(c.restartAt(), ZoneId.systemDefault())
            + " canceled", d);
        return true;
    }

    /** Turns the maintenance flag on or off. */
    public synchronized void maintenance(boolean on, String from) throws RequestError {
        ServerFiles.Control c = files.control();
        if (c.maintenance() == on) return;
        write(x -> x.withMaintenance(on));
        notes.note(null, on ? "maintenanceOn" : "maintenanceOff",
            on ? "Maintenance flag turned on" : "Maintenance flag turned off", detail(from));
    }

    /** At the dashboard's start: a plan whose time passed while the dashboard was not running is dropped. */
    public synchronized void load(long now) {
        ServerFiles.Control c = files.control();
        if (c.restartAt() != null && now > c.restartAt() + LATE) missed(c);
    }

    /** Every few seconds: begins the planned restart at its time, and clears the plan once it is over. */
    public synchronized void tick(long now) {
        ServerFiles.Control c = files.control();
        if (begun > 0) {
            if (server.busy()) return;
            String outcome = server.outcome();
            Long started = server.startedAt();
            boolean back = server.running() && started != null && started >= begun;
            if (back || !"done".equals(outcome) || now - begun > BACK_WAIT) {
                begun = 0;
                clear(c);
            }
            return;
        }
        if (c.restartAt() == null || now < c.restartAt() - warnMs) return;
        // The game must not stop while a backup reads the world: the restart waits for the backup to end.
        if (server.backingUp()) {
            held = true;
            return;
        }
        if (now > c.restartAt() + LATE && !held) {
            if (refused) heldBack(c);
            else missed(c);
            return;
        }
        if (!server.running()) {
            // One reading can fail under heavy lag: the plan is skipped once the server reads as stopped three times.
            if (++stoppedReadings < 3) return;
            clear(c);
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("at", c.restartAt());
            notes.note(null, "restartSkipped", "Planned restart skipped: the server was not running", d);
            return;
        }
        stoppedReadings = 0;
        try {
            server.restart(notices);
            begun = now;
            held = false;
        } catch (RequestError e) {
            // Another start or stop, a world job or the updater is at work: the next tick tries again, until it's too
            // late.
            refused = true;
        }
    }

    private void missed(ServerFiles.Control c) {
        clear(c);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("at", c.restartAt());
        notes.note(null, "restartMissed", "Planned restart missed: the dashboard was not running at the time", d);
    }

    /** The plan is given up: other work on the server refused the restart until it was too late. */
    private void heldBack(ServerFiles.Control c) {
        clear(c);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("at", c.restartAt());
        notes.note(null, "restartHeldBack", "Planned restart not done: other work on the server was in progress", d);
    }

    private void clear(ServerFiles.Control c) {
        held = false;
        refused = false;
        stoppedReadings = 0;
        try {
            write(x -> x.withRestartAt(null));
        } catch (RequestError e) {
            System.err.println("dashboard: " + e.getMessage());
        }
    }

    private void write(UnaryOperator<ServerFiles.Control> change) throws RequestError {
        try {
            files.updateControl(change);
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing control.json failed: " + e.getMessage(),
                "file", "control.json", "detail", String.valueOf(e.getMessage()));
        }
    }

    private static Map<String, Object> detail(String from) {
        Map<String, Object> d = new LinkedHashMap<>();
        if (from != null) d.put("from", from);
        return d;
    }
}
