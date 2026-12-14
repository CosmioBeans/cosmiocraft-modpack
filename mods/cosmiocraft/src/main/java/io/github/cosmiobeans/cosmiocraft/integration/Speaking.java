package io.github.cosmiobeans.cosmiocraft.integration;

import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.ServerChatEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.server.ServerLifecycleHooks;

/**
 * Players talking, as the triggers {@code cosmiocraft:spoke} and {@code cosmiocraft:voice_group_joined}. Chat
 * messages come from NeoForge's chat event; speech and voice groups from Simple Voice Chat, through {@link
 * VoiceChatPlugin}. Voice packets arrive many times a second on the voice chat's own thread, so only a player's first
 * packet in each session reaches the server thread.
 */
public final class Speaking {
    /** How Xaero's Minimap starts a chat message that shares a waypoint (older versions used the first two). */
    static final List<String> WAYPOINT_PREFIXES = List.of("xaero-waypoint:", "xaero_waypoint:", "xaero_waypoint_add:");
    private static final Set<UUID> SPOKE_THIS_SESSION = ConcurrentHashMap.newKeySet();

    private Speaking() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(ServerChatEvent.class,
                event -> Triggers.SPOKE.get().trigger(event.getPlayer(), sharesWaypoint(event.getRawText())));
        NeoForge.EVENT_BUS.addListener(PlayerEvent.PlayerLoggedOutEvent.class,
                event -> SPOKE_THIS_SESSION.remove(event.getEntity().getUUID()));
    }

    /** Whether a chat message is one that Xaero's Minimap posts to share a waypoint. */
    public static boolean sharesWaypoint(String message) {
        return WAYPOINT_PREFIXES.stream().anyMatch(message::startsWith);
    }

    /** A player, by UUID, sent a voice packet; any thread. */
    static void spokeOverVoice(UUID player) {
        if (SPOKE_THIS_SESSION.add(player)) {
            onServerThread(player, online -> Triggers.SPOKE.get().trigger(online, false));
        }
    }

    /** A player, by UUID, joined or created a voice group; any thread. */
    static void joinedVoiceGroup(UUID player) {
        onServerThread(player, online -> Triggers.VOICE_GROUP_JOINED.get().trigger(online));
    }

    /** Runs {@code action} on the server thread for the player with this UUID, if the player is still online. */
    static void onServerThread(UUID uuid, Consumer<ServerPlayer> action) {
        MinecraftServer server = ServerLifecycleHooks.getCurrentServer();
        if (server == null) {
            return;
        }
        server.execute(() -> {
            ServerPlayer player = server.getPlayerList().getPlayer(uuid);
            if (player != null) {
                action.accept(player);
            }
        });
    }
}
