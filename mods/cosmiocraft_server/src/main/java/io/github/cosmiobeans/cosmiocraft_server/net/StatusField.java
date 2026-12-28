package io.github.cosmiobeans.cosmiocraft_server.net;

import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;

/**
 * The {@code cosmiocraft} object in the server's status answer (the ping). Anyone who can reach the port reads it,
 * so it carries only public facts: the pack version, the next restart, the maintenance flag and the world's day.
 * A server whose settings say so also shares its milestones there: the newest firsts, by name, and the Common Works.
 *
 * <p>The game thread and the writer thread update the object; network threads merge it into NeoForge's cached
 * status JSON. The merged text is cached until either side changes, so a flood of pings costs one string compare.
 */
public final class StatusField {
    public static final String KEY = "cosmiocraft";
    public static final int FORMAT = 1;
    /** The longest status answer a client accepts (FriendlyByteBuf.writeUtf's limit). */
    public static final int MAX_LENGTH = 32767;

    private record Merged(String base, Field field, String merged) {
    }

    /** The object with and without the milestones: an answer too long with them is sent without. */
    private record Field(String whole, String plain) {
    }

    public static final String MILESTONES = "milestones";

    private volatile Field field;
    private volatile Merged cache;

    /** The object: {"v":1,"pack":...,"restartAt":...,"maintenance":...,"day":...}. */
    public static JsonObject object(String pack, Long restartAt, boolean maintenance, Long day) {
        return object(pack, restartAt, maintenance, day, null);
    }

    /** The object with the server's milestones, when it shares them: one more key, {@code milestones}. */
    public static JsonObject object(String pack, Long restartAt, boolean maintenance, Long day,
            JsonObject milestones) {
        JsonObject object = new JsonObject();
        object.addProperty("v", FORMAT);
        object.addProperty("pack", pack);
        object.addProperty("restartAt", restartAt);
        object.addProperty("maintenance", maintenance);
        object.addProperty("day", day);
        if (milestones != null) {
            object.add(MILESTONES, milestones);
        }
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
        String whole = Json.COMPACT.toJson(object);
        Field current = field;
        if (current != null && whole.equals(current.whole())) {
            return;
        }
        String plain = whole;
        if (object.has(MILESTONES)) {
            JsonObject without = object.deepCopy();
            without.remove(MILESTONES);
            plain = Json.COMPACT.toJson(without);
        }
        field = new Field(whole, plain);
    }

    public String field() {
        Field current = field;
        return current == null ? null : current.whole();
    }

    /** The merged status for NeoForge's cached status JSON; null to send the status unchanged. */
    public String mergedFor(String base) {
        Field current = field;
        Merged cached = cache;
        if (cached != null && cached.base() == base && cached.field() == current) {
            return cached.merged();
        }
        String merged = current == null ? null : merge(base, current.whole());
        if (merged == null && current != null && !current.plain().equals(current.whole())) {
            merged = merge(base, current.plain());
        }
        cache = new Merged(base, current, merged);
        return merged;
    }
}
