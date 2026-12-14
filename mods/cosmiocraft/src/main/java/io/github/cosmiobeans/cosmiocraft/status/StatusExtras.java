package io.github.cosmiobeans.cosmiocraft.status;

import com.google.common.collect.MapMaker;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.Optional;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.protocol.status.ServerStatus;

/**
 * The {@code "cosmiocraft"} object of a server's status answer, which the CosmioCraft server tools add, for example
 * {@code {"v":1, "pack":"1.2.1", "restartAt":1765400400, "maintenance":false}}. The game keeps the player list and the
 * description of an answer; this keeps the object next to them, by identity, so whoever holds those can find it.
 */
public final class StatusExtras {
    private static final Map<Object, ServerInfo> BY_PART = new MapMaker().weakKeys().makeMap();

    private StatusExtras() {
    }

    /**
     * What the server tools say about the server.
     *
     * @param pack        the server's pack version
     * @param restartAt   a planned restart
     * @param maintenance the server is in maintenance
     */
    public record ServerInfo(Optional<String> pack, Optional<Instant> restartAt, boolean maintenance) {
    }

    /** Called as the game reads a status answer, with the answer's text. */
    public static void capture(ServerStatus status, String json) {
        if (!json.contains("\"cosmiocraft\"")) {
            return;
        }
        parse(json).ifPresent(info -> {
            status.players().ifPresent(players -> BY_PART.put(players, info));
            if (status.description() != CommonComponents.EMPTY) {
                BY_PART.put(status.description(), info);
            }
        });
    }

    /** The object of the answer one of {@code parts} (its player list or description) came from. */
    public static Optional<ServerInfo> find(Object... parts) {
        for (Object part : parts) {
            if (part != null) {
                ServerInfo info = BY_PART.get(part);
                if (info != null) {
                    return Optional.of(info);
                }
            }
        }
        return Optional.empty();
    }

    /** Reads the {@code "cosmiocraft"} object of a status answer; empty when there is none. */
    public static Optional<ServerInfo> parse(String json) {
        try {
            JsonElement root = JsonParser.parseString(json);
            if (!root.isJsonObject() || !(root.getAsJsonObject().get("cosmiocraft") instanceof JsonObject object)) {
                return Optional.empty();
            }
            Optional<String> pack = string(object.get("pack")).filter(p -> !p.isBlank());
            Optional<Instant> restart = instant(object.has("restartAt") ? object.get("restartAt") : object.get("restart_at"));
            JsonElement maintenance = object.get("maintenance");
            boolean inMaintenance = maintenance != null && maintenance.isJsonPrimitive()
                    && maintenance.getAsJsonPrimitive().isBoolean() && maintenance.getAsBoolean();
            return Optional.of(new ServerInfo(pack, restart, inMaintenance));
        } catch (RuntimeException e) {
            return Optional.empty();
        }
    }

    private static Optional<String> string(JsonElement value) {
        return value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isString()
                ? Optional.of(value.getAsString()) : Optional.empty();
    }

    /** A time as seconds or milliseconds since 1970, or as ISO-8601 text with an offset. */
    static Optional<Instant> instant(JsonElement value) {
        if (value == null || !value.isJsonPrimitive()) {
            return Optional.empty();
        }
        if (value.getAsJsonPrimitive().isNumber()) {
            long number = value.getAsLong();
            if (number <= 0) {
                return Optional.empty();
            }
            return Optional.of(number > 100_000_000_000L ? Instant.ofEpochMilli(number) : Instant.ofEpochSecond(number));
        }
        if (value.getAsJsonPrimitive().isString()) {
            try {
                return Optional.of(OffsetDateTime.parse(value.getAsString()).toInstant());
            } catch (DateTimeParseException e) {
                try {
                    return Optional.of(Instant.parse(value.getAsString()));
                } catch (DateTimeParseException ignored) {
                    return Optional.empty();
                }
            }
        }
        return Optional.empty();
    }
}
