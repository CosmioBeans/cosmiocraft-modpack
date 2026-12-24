package io.github.cosmiobeans.cosmiocraft.refusal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonElement;
import com.mojang.serialization.JsonOps;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.ComponentSerialization;
import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

/**
 * The facts a server sends with a refused login and a game reads from it: the server's entry after the network's,
 * inside other text, added to what is there, and the version in the server tools' text.
 */
class RefusalFactsTest {
    private static Component overTheNetwork(Component component) {
        JsonElement json = ComponentSerialization.CODEC.encodeStart(JsonOps.INSTANCE, component).getOrThrow();
        return ComponentSerialization.CODEC.parse(JsonOps.INSTANCE, json).getOrThrow();
    }

    @Test
    void readsTheServersEntryAfterTheNetwork() {
        Map<ResourceLocation, Component> sent = new HashMap<>();
        sent.put(PackPayload.TYPE.id(), Component.literal("version mismatch"));
        sent.put(Networking.SERVER_PACK_INFO, Component.translatableWithFallback(RefusalFacts.KEY_SERVER, "fallback", "1.2.2", "r1-0123456789abcdef"));
        sent.put(ResourceLocation.fromNamespaceAndPath("other", "channel"), Component.literal("missing"));
        Map<ResourceLocation, Component> received = new HashMap<>();
        sent.forEach((id, text) -> received.put(id, overTheNetwork(text)));

        RefusalFacts facts = RefusalFacts.read(received);
        assertEquals(Optional.of("1.2.2"), facts.serverVersion());
        assertEquals(Optional.of("r1-0123456789abcdef"), facts.serverFingerprint());
        assertTrue(facts.packDiffers());
        assertEquals(1, facts.otherChannels());
    }

    @Test
    void findsTheEntryInsideOtherText() {
        Component wrapped = Component.literal("cosmiocraft: ").append(
                Component.translatable("neoforge.network.negotiation.failure.wrapped",
                        Component.translatable(RefusalFacts.KEY_SERVER_UNKNOWN, "c1-0123456789abcdef")));
        RefusalFacts facts = RefusalFacts.read(Map.of(Networking.SERVER_PACK_INFO, wrapped));
        assertEquals(Optional.empty(), facts.serverVersion());
        assertEquals(Optional.of("c1-0123456789abcdef"), facts.serverFingerprint());
        assertFalse(facts.packDiffers());
        assertEquals(0, facts.otherChannels());
    }

    @Test
    void addsThisServersEntryAndKeepsTheRest() {
        Map<ResourceLocation, Component> failures = Map.of(PackPayload.TYPE.id(), Component.literal("x"));
        Map<ResourceLocation, Component> result = RefusalFacts.withServerPack(failures);
        assertEquals(2, result.size());
        assertEquals("x", result.get(PackPayload.TYPE.id()).getString());
        RefusalFacts facts = RefusalFacts.read(result);
        assertEquals(CosmioCraft.identity().version(), facts.serverVersion());
        assertEquals(Optional.of(CosmioCraft.identity().fingerprint()), facts.serverFingerprint());
    }

    @Test
    void versionInTheServerToolsText() {
        assertEquals(Optional.of("1.2.2"), RefusalFacts.versionInText("This server runs CosmioCraft 1.2.2. The CosmioCraft app installs the matching version."));
        assertEquals(Optional.of("10.0.3"), RefusalFacts.versionInText("Este servidor usa CosmioCraft 10.0.3."));
        assertEquals(Optional.empty(), RefusalFacts.versionInText("This server runs CosmioCraft."));
        assertEquals(Optional.empty(), RefusalFacts.versionInText("Connection lost"));
    }
}
