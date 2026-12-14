package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.advancement.EmotePlayedTrigger;
import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.Collection;
import java.util.UUID;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.server.ServerLifecycleHooks;
import org.slf4j.Logger;

/**
 * Emotecraft's emotes as the advancement trigger {@code cosmiocraft:emote_played}. Emotecraft fires its server event
 * {@code ServerEmoteEvents.EMOTE_PLAY} when a player's emote passes its checks and goes out to the other players (and
 * when the server plays one on a player through its API). The listener is registered through reflection, so
 * Emotecraft stays off the build and the mod works without it.
 */
public final class Emotes {
    public static final String MOD_ID = "emotecraft";
    static final String EVENTS = "io.github.kosmx.emotes.api.events.server.ServerEmoteEvents";
    private static final Logger LOGGER = LogUtils.getLogger();
    private static volatile boolean listening;

    private Emotes() {
    }

    public static void register(IEventBus modBus) {
        if (ModList.get().isLoaded(MOD_ID)) {
            modBus.addListener(FMLCommonSetupEvent.class, event -> event.enqueueWork(Emotes::listen));
        }
    }

    /** Whether the listener is registered with Emotecraft. */
    public static boolean listening() {
        return listening;
    }

    private static void listen() {
        try {
            Class<?> events = Class.forName(EVENTS);
            Class<?> listenerType = Class.forName(EVENTS + "$EmotePlayEvent");
            Object event = events.getField("EMOTE_PLAY").get(null);
            Object listener = Proxy.newProxyInstance(listenerType.getClassLoader(), new Class<?>[] {listenerType},
                    Emotes::invoke);
            event.getClass().getMethod("register", Object.class).invoke(event, listener);
            listening = true;
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            LOGGER.warn("CosmioCraft: Emotecraft's server emote event was not found; emotes grant no advancements", e);
        }
    }

    private static Object invoke(Object proxy, Method method, Object[] args) {
        return switch (method.getName()) {
            case "onEmotePlay" -> {
                if (args != null && args.length == 2 && args[1] instanceof UUID player) {
                    played(player);
                }
                yield null;
            }
            case "equals" -> proxy == args[0];
            case "hashCode" -> System.identityHashCode(proxy);
            case "toString" -> "CosmioCraft emote listener";
            default -> null;
        };
    }

    /** A player, by UUID, played an emote; the check runs on the server thread. */
    private static void played(UUID uuid) {
        MinecraftServer server = ServerLifecycleHooks.getCurrentServer();
        if (server == null) {
            return;
        }
        server.execute(() -> {
            ServerPlayer player = server.getPlayerList().getPlayer(uuid);
            if (player != null) {
                played(player, player.serverLevel().players());
            }
        });
    }

    /** A player played an emote; {@code players} are the players who might be near (usually those of its level). */
    public static void played(ServerPlayer player, Collection<? extends Player> players) {
        Triggers.EMOTE_PLAYED.get().trigger(player, playersNearby(player, players));
    }

    /** How many of {@code players}, other than {@code player} and spectators, are within the trigger's radius. */
    public static int playersNearby(Player player, Collection<? extends Player> players) {
        double limit = EmotePlayedTrigger.RADIUS * EmotePlayedTrigger.RADIUS;
        int count = 0;
        for (Player other : players) {
            if (other != player && !other.isSpectator() && other.level() == player.level()
                    && other.distanceToSqr(player) <= limit) {
                count++;
            }
        }
        return count;
    }
}
