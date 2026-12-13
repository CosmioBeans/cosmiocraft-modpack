package io.github.cosmiobeans.cosmiocraft.status;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonPrimitive;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.status.ServerStatus;
import org.junit.jupiter.api.Test;

class StatusExtrasTest {
    @Test
    void readsTheServerToolsObject() {
        StatusExtras.ServerInfo info = StatusExtras.parse("""
                {"description": "A server", "cosmiocraft": {"v": 1, "pack": "1.2.2", "restartAt": 1796875200, "maintenance": false, "day": 12}}
                """).orElseThrow();
        assertEquals(Optional.of("1.2.2"), info.pack());
        assertEquals(Optional.of(Instant.ofEpochSecond(1796875200)), info.restartAt());
        assertFalse(info.maintenance());
    }

    @Test
    void missingOrOddValues() {
        assertTrue(StatusExtras.parse("{\"description\": \"A server\"}").isEmpty());
        assertTrue(StatusExtras.parse("{\"cosmiocraft\": 3}").isEmpty());
        assertTrue(StatusExtras.parse("not json").isEmpty());
        StatusExtras.ServerInfo info = StatusExtras.parse("{\"cosmiocraft\": {\"pack\": null, \"restartAt\": null, \"maintenance\": true}}").orElseThrow();
        assertEquals(Optional.empty(), info.pack());
        assertEquals(Optional.empty(), info.restartAt());
        assertTrue(info.maintenance());
    }

    @Test
    void timesInSecondsMillisecondsOrText() {
        Instant at = Instant.parse("2026-12-11T03:00:00Z");
        assertEquals(Optional.of(at), StatusExtras.instant(new JsonPrimitive(at.getEpochSecond())));
        assertEquals(Optional.of(at), StatusExtras.instant(new JsonPrimitive(at.toEpochMilli())));
        assertEquals(Optional.of(at), StatusExtras.instant(new JsonPrimitive("2026-12-11T04:00:00+01:00")));
        assertEquals(Optional.of(at), StatusExtras.instant(new JsonPrimitive("2026-12-11T03:00:00Z")));
        assertEquals(Optional.empty(), StatusExtras.instant(new JsonPrimitive(0)));
        assertEquals(Optional.empty(), StatusExtras.instant(new JsonPrimitive("tomorrow")));
    }

    @Test
    void foundByThePartsOfTheAnswer() {
        ServerStatus.Players players = new ServerStatus.Players(20, 1, List.of());
        Component description = Component.literal("A server");
        ServerStatus status = new ServerStatus(description, Optional.of(players), Optional.empty(), Optional.empty(), false, true);
        StatusExtras.capture(status, "{\"cosmiocraft\": {\"pack\": \"1.2.2\"}}");
        assertEquals(Optional.of("1.2.2"), StatusExtras.find(players).flatMap(StatusExtras.ServerInfo::pack));
        assertEquals(Optional.of("1.2.2"), StatusExtras.find(null, description).flatMap(StatusExtras.ServerInfo::pack));
        assertTrue(StatusExtras.find(new ServerStatus.Players(20, 1, List.of())).isEmpty(), "found by identity, not by value");
    }
}
