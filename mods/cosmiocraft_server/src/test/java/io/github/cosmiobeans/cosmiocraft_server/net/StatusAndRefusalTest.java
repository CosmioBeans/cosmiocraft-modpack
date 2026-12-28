package io.github.cosmiobeans.cosmiocraft_server.net;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.util.List;
import net.minecraft.network.chat.Component;
import org.junit.jupiter.api.Test;

/** The ping field, the refusal text and the refusal reason codes. */
class StatusAndRefusalTest {
    private static final String STATUS = "{\"description\":{\"text\":\"A server\"},\"players\":{\"max\":20,"
            + "\"online\":1},\"version\":{\"name\":\"1.21.1\",\"protocol\":767},\"isModded\":true}";

    @Test
    void theFieldIsAddedAndEverythingElseKept() {
        String field = Json.COMPACT.toJson(StatusField.object("1.4.0", 1765400000L, false, 12L));
        JsonObject merged = Json.parseObject(StatusField.merge(STATUS, field));
        assertEquals(767, merged.getAsJsonObject("version").get("protocol").getAsInt());
        assertEquals("A server", merged.getAsJsonObject("description").get("text").getAsString());
        assertTrue(merged.get("isModded").getAsBoolean());
        JsonObject ours = merged.getAsJsonObject(StatusField.KEY);
        assertEquals(1, ours.get("v").getAsInt());
        assertEquals("1.4.0", ours.get("pack").getAsString());
        assertEquals(1765400000L, ours.get("restartAt").getAsLong());
        assertFalse(ours.get("maintenance").getAsBoolean());
        assertEquals(12, ours.get("day").getAsLong());
    }

    @Test
    void sharedMilestonesAreOneMoreKeyAndAreLeftOutOfAnAnswerTooLongWithThem() {
        JsonObject milestones = new JsonObject();
        milestones.addProperty("note", "x".repeat(2000));
        JsonObject whole = StatusField.object("1.4.0", null, false, 12L, milestones);
        assertEquals(2000, whole.getAsJsonObject(StatusField.MILESTONES).get("note").getAsString().length());
        assertFalse(StatusField.object("1.4.0", null, false, 12L).has(StatusField.MILESTONES));

        StatusField field = new StatusField();
        field.update(whole);
        JsonObject merged = Json.parseObject(field.mergedFor(STATUS));
        assertTrue(merged.getAsJsonObject(StatusField.KEY).has(StatusField.MILESTONES));

        // A status that leaves room for the plain object only: the pack version still gets through.
        String room = "x".repeat(StatusField.MAX_LENGTH - 1500);
        String large = "{\"description\":{\"text\":\"" + room + "\"}}";
        JsonObject plain = Json.parseObject(field.mergedFor(large)).getAsJsonObject(StatusField.KEY);
        assertEquals("1.4.0", plain.get("pack").getAsString());
        assertFalse(plain.has(StatusField.MILESTONES));
    }

    @Test
    void unknownValuesAreNull() {
        JsonObject object = StatusField.object(null, null, true, null);
        assertTrue(object.get("pack").isJsonNull());
        assertTrue(object.get("restartAt").isJsonNull());
        assertTrue(object.get("day").isJsonNull());
        assertTrue(Json.COMPACT.toJson(object).contains("\"restartAt\":null"));
    }

    @Test
    void aBadOrOversizedStatusIsLeftAlone() {
        String field = Json.COMPACT.toJson(StatusField.object("1.4.0", null, false, 0L));
        assertNull(StatusField.merge("not json", field));
        assertNull(StatusField.merge("[1,2]", field));
        assertNull(StatusField.merge(null, field));
        assertNull(StatusField.merge(STATUS, null));
        String huge = "{\"description\":{\"text\":\"" + "x".repeat(StatusField.MAX_LENGTH) + "\"}}";
        assertNull(StatusField.merge(huge, field));
    }

    @Test
    void theMergedTextIsCachedUntilEitherSideChanges() {
        StatusField status = new StatusField();
        status.update(StatusField.object("1.4.0", null, false, 1L));
        String first = status.mergedFor(STATUS);
        assertSame(first, status.mergedFor(STATUS));
        status.update(StatusField.object("1.4.0", null, false, 1L));
        assertSame(first, status.mergedFor(STATUS), "the same values keep the cache");
        status.update(StatusField.object("1.4.0", null, true, 1L));
        assertTrue(Json.parseObject(status.mergedFor(STATUS)).getAsJsonObject("cosmiocraft").get("maintenance")
                .getAsBoolean());
    }

    @Test
    void theRefusalTextNamesThePackAndTheMods() {
        assertEquals("This server runs CosmioCraft 1.4.0. The installed mods do not match: Create, Mekanism. "
                + "The CosmioCraft app installs the matching version.",
                RefusalText.compose("en_us", "1.4.0", false, "21.1.267", List.of("Create", "Mekanism")));
        assertEquals("This server runs CosmioCraft. It needs NeoForge 21.1.267 and the pack's mods. "
                + "The CosmioCraft app installs the matching version.",
                RefusalText.compose("en_gb", null, true, "21.1.267", List.of()));
        assertEquals("This server runs CosmioCraft 1.4.0. The installed mods do not match. "
                + "The CosmioCraft app installs the matching version.",
                RefusalText.compose("en_us", "1.4.0", false, "21.1.267", List.of()));
    }

    @Test
    void theRefusalTextIsInTheClientsLanguage() {
        String spanish = RefusalText.compose("es_ar", "1.4.0", true, "21.1.267", List.of());
        assertTrue(spanish.startsWith("Este servidor usa CosmioCraft 1.4.0."), spanish);
        String german = RefusalText.compose("de_de", "1.4.0", false, "21.1.267", List.of("Create"));
        assertTrue(german.contains("Create"), german);
        assertFalse(german.contains("This server"), german);
    }

    @Test
    void refusalReasonsGetShortCodes() {
        assertEquals("not-whitelisted",
                Connections.reasonCode(Component.translatable("multiplayer.disconnect.not_whitelisted")));
        assertEquals("banned", Connections.reasonCode(Component.translatable("multiplayer.disconnect.banned.reason",
                "griefing")));
        assertEquals("banned", Connections.reasonCode(Component.translatable(
                "multiplayer.disconnect.banned_ip.reason", "griefing")));
        assertEquals("timeout", Connections.reasonCode(Component.translatable("multiplayer.disconnect.slow_login")));
        assertEquals("incompatible", Connections.reasonCode(Component.translatable(
                "multiplayer.disconnect.incompatible", "NeoForge 21.1.267")));
        assertEquals("other", Connections.reasonCode(Component.literal("Bye")));
    }
}
