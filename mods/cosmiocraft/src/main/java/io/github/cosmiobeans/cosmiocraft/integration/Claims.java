package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.UUID;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import org.slf4j.Logger;

/**
 * Open Parties and Claims' chunk claims as the advancement trigger {@code cosmiocraft:chunk_claimed}. A listener on
 * its claims tracker hears every chunk that changes owner; a chunk that a player on the server now owns fires the
 * trigger for that player. Each server start has its own claims manager, so the listener is registered at every start.
 * It goes through reflection, so Open Parties and Claims stays off the build and the mod works without it.
 */
public final class Claims {
    public static final String MOD_ID = "openpartiesandclaims";
    static final String API = "xaero.pac.common.server.api.OpenPACServerAPI";
    static final String CLAIMS = "xaero.pac.common.server.claims.api.IServerClaimsManagerAPI";
    static final String TRACKER = "xaero.pac.common.claims.tracker.api.IClaimsManagerTrackerRegisterAPI";
    static final String LISTENER = "xaero.pac.common.claims.tracker.api.IClaimsManagerListenerAPI";
    static final String CLAIM = "xaero.pac.common.claims.player.api.IPlayerChunkClaimAPI";
    private static final Logger LOGGER = LogUtils.getLogger();

    private Claims() {
    }

    public static void register() {
        if (ModList.get().isLoaded(MOD_ID)) {
            NeoForge.EVENT_BUS.addListener(ServerStartedEvent.class, event -> listen(event.getServer()));
        }
    }

    private static void listen(MinecraftServer server) {
        try {
            // Methods come from the API's public types: the objects behind them may be of non-public classes.
            Class<?> apiType = Class.forName(API);
            Object api = apiType.getMethod("get", MinecraftServer.class).invoke(null, server);
            Object claims = apiType.getMethod("getServerClaimsManager").invoke(api);
            Object tracker = Class.forName(CLAIMS).getMethod("getTracker").invoke(claims);
            Class<?> listenerType = Class.forName(LISTENER);
            Method owner = Class.forName(CLAIM).getMethod("getPlayerId");
            Object listener = Proxy.newProxyInstance(listenerType.getClassLoader(), new Class<?>[] {listenerType},
                    (proxy, method, args) -> invoke(server, owner, proxy, method, args));
            Class.forName(TRACKER).getMethod("register", listenerType).invoke(tracker, listener);
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            LOGGER.warn("CosmioCraft: Open Parties and Claims' claims tracker was not found;"
                    + " claims grant no advancements", e);
        }
    }

    private static Object invoke(MinecraftServer server, Method owner, Object proxy, Method method, Object[] args) {
        return switch (method.getName()) {
            case "onChunkChange" -> {
                // (dimension, chunk x, chunk z, claim); the claim is null when the chunk is unclaimed.
                if (args != null && args.length == 4 && args[3] != null) {
                    claimed(server, owner, args[3]);
                }
                yield null;
            }
            case "equals" -> proxy == args[0];
            case "hashCode" -> System.identityHashCode(proxy);
            case "toString" -> "CosmioCraft claims listener";
            default -> null;
        };
    }

    private static void claimed(MinecraftServer server, Method owner, Object claim) {
        try {
            if (owner.invoke(claim) instanceof UUID uuid) {
                server.execute(() -> {
                    ServerPlayer player = server.getPlayerList().getPlayer(uuid);
                    if (player != null) {
                        Triggers.CHUNK_CLAIMED.get().trigger(player);
                    }
                });
            }
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.debug("CosmioCraft: a claim's owner could not be read", e);
        }
    }
}
