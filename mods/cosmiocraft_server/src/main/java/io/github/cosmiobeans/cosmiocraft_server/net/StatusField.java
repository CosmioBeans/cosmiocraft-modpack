package io.github.cosmiobeans.cosmiocraft_server.net;

import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;

/**
 * The {@code cosmiocraft} object in the server's status answer (the ping). Anyone who can reach the port reads it,
 * so it carries only public facts: the pack version, the next restart, the maintenance flag and the world's day.
 *
 * <p>The game thread and the writer thread update the object; network threads merge it into NeoForge's cached
 * status JSON. The merged text is cached until either side changes, so a flood of pings costs one string compare.
 */
public final class StatusField {
    public static final String KEY = "cosmiocraft";
    public static final int FORMAT = 1;
    /** The longest status answer a client accepts (FriendlyByteBuf.writeUtf's limit). */
    public static final int MAX_LENGTH = 32767;

    private record Merged(String base, String field, String merged) {
    }

    private volatile String field;
    private volatile Merged cache;

    /** The object: {"v":1,"pack":...,"restartAt":...,"maintenance":...,"day":...}. */
    public static JsonObject object(String pack, Long restartAt, boolean maintenance, Long day) {
        JsonObject object = new JsonObject();
        object.addProperty("v", FORMAT);
        object.addProperty("pack", pack);
        object.addProperty("restartAt", restartAt);
        object.addProperty("maintenance", maintenance);
        object.addProperty("day", day);
        return object;
    }

    /**
     * The status JSON with the object added; null when the status is not a JSON object or would grow past what a
     * client accepts, so the caller sends the status unchanged.
     */
    public static String merge(String statusJson, String fieldJson) {
        if (statusJson == null || fieldJson == null) {
            return null;
        }
        JsonObject status = Json.parseObject(statusJson);
        JsonObject field = Json.parseObject(fieldJson);
        if (status == null || field == null) {
            return null;
        }
        status.add(KEY, field);
        String merged = Json.COMPACT.toJson(status);
        return merged.length() > MAX_LENGTH ? null : merged;
    }

    public void update(JsonObject object) {
        String text = Json.COMPACT.toJson(object);
        if (!text.equals(field)) {
            field = text;
        }
    }

    public String field() {
        return field;
    }

    /** The merged status for NeoForge's cached status JSON; null to send the status unchanged. */
    public String mergedFor(String base) {
        String current = field;
        Merged cached = cache;
        if (cached != null && cached.base() == base && cached.field() == current) {
            return cached.merged();
        }
        String merged = merge(base, current);
        cache = new Merged(base, current, merged);
        return merged;
    }
}
