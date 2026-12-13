package io.github.cosmiobeans.cosmiocraft_server.control;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;

/**
 * {@code <server>/cosmiocraft/server-mod/control.json}, which the dashboard writes:
 * {@code {"v":1, "restartAt": <epoch seconds or null>, "maintenance": <bool>}}. A missing, unreadable or
 * unknown-version file means no restart planned and no maintenance.
 */
public record ControlFile(Long restartAt, boolean maintenance) {
    public static final int FORMAT = 1;
    public static final ControlFile NONE = new ControlFile(null, false);

    public static ControlFile parse(String text) {
        if (text == null) {
            return NONE;
        }
        JsonObject root = Json.parseObject(text);
        if (root == null || Json.integer(root, "v", -1) != FORMAT) {
            return NONE;
        }
        Long restartAt = null;
        JsonElement restart = root.get("restartAt");
        if (restart != null && restart.isJsonPrimitive() && restart.getAsJsonPrimitive().isNumber()) {
            long seconds = restart.getAsLong();
            restartAt = seconds > 0 ? seconds : null;
        }
        JsonElement maintenance = root.get("maintenance");
        boolean on = maintenance != null && maintenance.isJsonPrimitive()
                && maintenance.getAsJsonPrimitive().isBoolean() && maintenance.getAsBoolean();
        return new ControlFile(restartAt, on);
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
