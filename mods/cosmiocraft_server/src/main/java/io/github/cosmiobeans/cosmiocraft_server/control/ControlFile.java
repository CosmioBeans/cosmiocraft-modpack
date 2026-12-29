package io.github.cosmiobeans.cosmiocraft_server.control;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.util.HashMap;
import java.util.Map;

/**
 * {@code <server>/cosmiocraft/server-mod/control.json}, which the dashboard writes:
 * {@code {"v":1, "restartAt": <epoch seconds or null>, "maintenance": <bool>, "warning": {"kind": "stop" or
 * "restart", "at": <epoch seconds>}, "backupAt": <epoch seconds>}}. The warning is there while the dashboard waits
 * WARN_SECONDS before a stop or restart, and backupAt while a scheduled backup lies ahead. A missing, unreadable or
 * unknown-version file means no restart planned, no warning, no maintenance and no backup known.
 */
public record ControlFile(Long restartAt, boolean maintenance, Warning warning, Long backupAt) {
    public static final int FORMAT = 1;
    public static final ControlFile NONE = new ControlFile(null, false, null, null);
    /** The names of the times in {@link #schedule()}. */
    public static final String RESTART_AT = "restart_at";
    public static final String BACKUP_AT = "backup_at";

    /** A stop or restart the players are being warned about, and when it happens (epoch seconds). */
    public record Warning(String kind, long at) {
    }

    public ControlFile(Long restartAt, boolean maintenance) {
        this(restartAt, maintenance, null, null);
    }

    public ControlFile(Long restartAt, boolean maintenance, Warning warning) {
        this(restartAt, maintenance, warning, null);
    }

    public static ControlFile parse(String text) {
        if (text == null) {
            return NONE;
        }
        JsonObject root = Json.parseObject(text);
        if (root == null || Json.integer(root, "v", -1) != FORMAT) {
            return NONE;
        }
        Long restartAt = positive(root.get("restartAt"));
        JsonElement maintenance = root.get("maintenance");
        boolean on = maintenance != null && maintenance.isJsonPrimitive()
                && maintenance.getAsJsonPrimitive().isBoolean() && maintenance.getAsBoolean();
        Warning warning = null;
        JsonObject w = Json.object(root, "warning");
        if (w != null) {
            String kind = Json.string(w, "kind");
            Long at = positive(w.get("at"));
            if (at != null && ("stop".equals(kind) || "restart".equals(kind))) {
                warning = new Warning(kind, at);
            }
        }
        return new ControlFile(restartAt, on, warning, positive(root.get("backupAt")));
    }

    /**
     * What the players are counted down to: the warning under way, else the planned restart, else null. When a
     * planned restart's time comes, the dashboard begins it with the usual warning, so for a few seconds both are
     * there with nearly the same time; the warning is the one that holds.
     */
    public Countdown.Target target() {
        if (warning != null) {
            return new Countdown.Target(warning.kind(), warning.at());
        }
        return restartAt == null ? null : new Countdown.Target("restart", restartAt);
    }

    /** When the server restarts next, as the status ping tells it: a restart under way, else the planned one. */
    public Long nextRestart() {
        return warning != null && warning.kind().equals("restart") ? Long.valueOf(warning.at()) : restartAt;
    }

    /**
     * The times a player's pause menu shows, for the pack's mod of both sides to send on: the next restart and the
     * next scheduled backup, each in epoch seconds and left out when there is none.
     */
    public Map<String, Long> schedule() {
        Map<String, Long> times = new HashMap<>();
        Long restart = nextRestart();
        if (restart != null) {
            times.put(RESTART_AT, restart);
        }
        if (backupAt != null) {
            times.put(BACKUP_AT, backupAt);
        }
        return Map.copyOf(times);
    }

    private static Long positive(JsonElement value) {
        if (value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isNumber()) {
            long seconds = value.getAsLong();
            return seconds > 0 ? seconds : null;
        }
        return null;
    }

    /** The pack version in release.json ({@code "version"}), or null. */
    public static String packVersion(String releaseJson) {
        if (releaseJson == null) {
            return null;
        }
        String version = Json.string(Json.parseObject(releaseJson), "version");
        return version == null || version.isBlank() ? null : version.trim();
    }
}
