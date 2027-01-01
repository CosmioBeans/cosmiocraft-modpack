package io.github.cosmiobeans.cosmiocraft.gametest.client;

import com.mojang.authlib.GameProfile;
import io.netty.channel.ChannelHandlerContext;
import io.netty.channel.ChannelOutboundHandlerAdapter;
import io.netty.channel.ChannelPromise;
import io.netty.channel.embedded.EmbeddedChannel;
import io.netty.util.ReferenceCountUtil;
import net.minecraft.core.UUIDUtil;
import net.minecraft.network.Connection;
import net.minecraft.network.protocol.PacketFlow;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.CommonListenerCookie;
import net.minecraft.world.level.GameType;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.network.registration.ChannelAttributes;

/** Development only: players without a game of their own, for looking at what the pack shows of others. */
final class MockPlayers {
    private MockPlayers() {
    }

    /**
     * Has a player of that name join the server and stand at {@code at}, in the air if need be. The server takes the
     * game behind it for one like {@code real}'s, with the same mods; what it is sent goes nowhere.
     */
    static ServerPlayer join(MinecraftServer server, ServerPlayer real, String name, ServerLevel level, Vec3 at) {
        GameProfile profile = new GameProfile(UUIDUtil.createOfflinePlayerUUID(name), name);
        CommonListenerCookie cookie = new CommonListenerCookie(profile, 34, real.clientInformation(), false,
                ChannelAttributes.getConnectionType(real.connection.getConnection()));
        ServerPlayer player = new ServerPlayer(server, level, profile, cookie.clientInformation());
        Connection connection = new Connection(PacketFlow.SERVERBOUND);
        new EmbeddedChannel(new ChannelOutboundHandlerAdapter() {
            @Override
            public void write(ChannelHandlerContext context, Object message, ChannelPromise promise) {
                ReferenceCountUtil.release(message);
                promise.setSuccess();
            }
        }, connection);
        Connection like = real.connection.getConnection();
        ChannelAttributes.setPayloadSetup(connection, ChannelAttributes.getPayloadSetup(like));
        ChannelAttributes.setConnectionType(connection, ChannelAttributes.getConnectionType(like));
        ChannelAttributes.getOrCreateAdHocChannels(connection).addAll(ChannelAttributes.getOrCreateAdHocChannels(like));
        server.getPlayerList().placeNewPlayer(connection, player, cookie);
        player.setGameMode(GameType.CREATIVE);
        player.getAbilities().flying = true;
        player.onUpdateAbilities();
        player.setNoGravity(true);
        player.teleportTo(level, at.x, at.y, at.z, 0, 0);
        return player;
    }
}
