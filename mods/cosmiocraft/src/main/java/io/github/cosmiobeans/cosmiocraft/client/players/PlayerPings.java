package io.github.cosmiobeans.cosmiocraft.client.players;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Place;
import java.lang.reflect.Constructor;
import java.util.UUID;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.phys.Vec3;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.network.PacketDistributor;
import org.slf4j.Logger;

/**
 * A ping of Ping Wheel (1.13) on a player who was picked from a list, the same as one made with its key while looking at
 * them: the same message goes to the server, so everyone it pings for sees the mark on the player in the sender's color
 * and hears it, and the mod's own rules for channels, teams and too many pings hold. It works however far away the
 * player is, and in another dimension, where the key can't reach; only those who are in that dimension see and hear it
 * then. The message is made by reflection, so the mod builds and runs without Ping Wheel. Render thread only.
 */
public final class PlayerPings {
    static final String MOD_ID = "pingwheel";
    static final String MESSAGE = "nx.pingwheel.common.network.PingLocationC2SPacket";
    static final String SETTINGS = "nx.pingwheel.common.config.ClientConfig";
    static final ResourceLocation CHANNEL = ResourceLocation.fromNamespaceAndPath("ping-wheel-c2s", "ping-location");
    private static final Logger LOGGER = LogUtils.getLogger();
    /** The height of a player, above which the mark stands; Ping Wheel moves it there itself for one who is near. */
    private static final double HEAD = 1.8;

    private PlayerPings() {
    }

    /** Whether the server the player is on takes pings. */
    public static boolean there() {
        ClientPacketListener connection = Minecraft.getInstance().getConnection();
        return ModList.get().isLoaded(MOD_ID) && connection != null && connection.hasChannel(CHANNEL);
    }

    /** Pings a player at the place the server told. False where it can't. */
    public static boolean ping(UUID player, Place place) {
        try {
            PacketDistributor.sendToServer((CustomPacketPayload) message(channel(), player, place));
            return true;
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: Ping Wheel can't ping a player: {}", e.toString());
            return false;
        }
    }

    private static String channel() throws ReflectiveOperationException {
        Class<?> type = Class.forName(SETTINGS);
        Object handler = type.getField("HANDLER").get(null);
        Object settings = handler.getClass().getMethod("getConfig").invoke(handler);
        return (String) type.getMethod("getChannel").invoke(settings);
    }

    /**
     * Ping Wheel's message. It tells a sender's pings apart by a number that counts up, and a new one with the number of
     * an old one takes its place. The number here is one of the player's own, below zero where the key's never are, so a
     * player has one mark from a sender however often the button is pressed.
     */
    static Object message(String channel, UUID player, Place place) throws ReflectiveOperationException {
        Constructor<?> message = Class.forName(MESSAGE)
                .getConstructor(String.class, Vec3.class, UUID.class, int.class, int.class);
        return message.newInstance(channel, place.position().add(0, HEAD, 0), player,
                player.hashCode() | Integer.MIN_VALUE, place.dimension().location().hashCode());
    }
}
