package io.github.cosmiobeans.cosmiocraft_server.files;

import com.google.gson.JsonObject;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;
import java.util.Set;

/**
 * One line of an event file: {@code {"v":1,"time":"...","type":"...", ...fields}}. Build it on any thread; it is
 * serialized on the writer thread. docs/server-files.md lists every type and field.
 */
public final class Event {
    /** The event format's major version. It changes only when a field changes meaning or disappears. */
    public static final int VERSION = 1;
    private static final Set<String> RESERVED = Set.of("v", "time", "type");

    private final String type;
    private final Instant time;
    private final JsonObject fields = new JsonObject();

    private Event(String type, Instant time) {
        this.type = type;
        this.time = time;
    }

    public static Event of(String type) {
        return new Event(type, Instant.now());
    }

    public static Event of(String type, Instant time) {
        return new Event(type, time);
    }

    /** Adds a field; see {@link Json#of} for the values it takes. */
    public Event put(String key, Object value) {
        if (RESERVED.contains(key)) {
            throw new IllegalArgumentException(key + " is reserved");
        }
        fields.add(key, Json.of(value));
        return this;
    }

    public Event putAll(Map<String, ?> values) {
        values.forEach(this::put);
        return this;
    }

    public String type() {
        return type;
    }

    public Instant time() {
        return time;
    }

    /** The field's value as text, for tests and log lines. */
    public String field(String key) {
        return Json.string(fields, key);
    }

    public JsonObject toJson(ZoneId zone) {
        JsonObject object = new JsonObject();
        object.addProperty("v", VERSION);
        object.addProperty("time", Json.time(time, zone));
        object.addProperty("type", type);
        for (Map.Entry<String, com.google.gson.JsonElement> entry : fields.entrySet()) {
            object.add(entry.getKey(), entry.getValue());
        }
        return object;
    }

    /** The event as one line of JSON, without the line break. */
    public String toLine(ZoneId zone) {
        return Json.COMPACT.toJson(toJson(zone));
    }
}
