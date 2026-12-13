package io.github.cosmiobeans.cosmiocraft_server.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import net.minecraft.network.Connection;
import net.minecraft.network.protocol.status.ServerStatus;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerHandshakePacketListenerImpl;
import net.minecraft.server.network.ServerStatusPacketListenerImpl;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;

/**
 * The status answer (the ping). NeoForge 21.1 builds the status JSON every 5 s and caches it, but the handshake uses
 * the status listener's constructor without the cache, so the answer is encoded again for each ping. This wrap
 * passes the cached JSON with the {@code cosmiocraft} object added to the constructor that takes a cached string.
 * Without the mod's object (before the server started, or if merging fails) the original constructor runs.
 */
@Mixin(ServerHandshakePacketListenerImpl.class)
abstract class ServerHandshakePacketListenerImplMixin {
    @Shadow
    @Final
    private MinecraftServer server;

    @WrapOperation(method = "handleIntention", at = @At(value = "NEW",
            target = "(Lnet/minecraft/network/protocol/status/ServerStatus;Lnet/minecraft/network/Connection;)Lnet/minecraft/server/network/ServerStatusPacketListenerImpl;"))
    private ServerStatusPacketListenerImpl cosmiocraft_server$addStatusField(ServerStatus status, Connection connection,
            Operation<ServerStatusPacketListenerImpl> original) {
        String json = ServerTools.statusJson(server);
        return json == null ? original.call(status, connection) : new ServerStatusPacketListenerImpl(status, connection,
                json);
    }
}
