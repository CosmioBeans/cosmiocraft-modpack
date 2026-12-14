package io.github.cosmiobeans.cosmiocraft_server.mixin;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft_server.net.Connections;
import javax.annotation.Nullable;
import net.minecraft.network.Connection;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.login.ServerboundHelloPacket;
import net.minecraft.server.network.ServerLoginPacketListenerImpl;
import net.minecraft.util.StringUtil;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * The login phase, which NeoForge does not patch: records each connection's address, name, UUID and account kind;
 * lets the throttle refuse an address at once; records the game's own login refusals (whitelist, bans, failed
 * sign-in). Only adds code at the start of three methods.
 */
@Mixin(ServerLoginPacketListenerImpl.class)
abstract class ServerLoginPacketListenerImplMixin {
    @Shadow
    @Final
    Connection connection;

    @Shadow
    @Nullable
    String requestedUsername;

    @Shadow
    public abstract void disconnect(Component reason);

    @Inject(method = "handleHello", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft_server$onHello(ServerboundHelloPacket packet, CallbackInfo callback) {
        Component refusal = Connections.onHello(connection, packet.name(), packet.profileId());
        if (refusal != null) {
            // The game's own log line for the refusal names requestedUsername; a name the game would refuse stays out.
            if (StringUtil.isValidPlayerName(packet.name())) {
                requestedUsername = packet.name();
            }
            disconnect(refusal);
            callback.cancel();
        }
    }

    @Inject(method = "startClientVerification", at = @At("HEAD"))
    private void cosmiocraft_server$onProfile(GameProfile profile, CallbackInfo callback) {
        Connections.onProfile(connection, profile);
    }

    @Inject(method = "disconnect", at = @At("HEAD"))
    private void cosmiocraft_server$onDisconnect(Component reason, CallbackInfo callback) {
        Connections.onLoginDisconnect(connection, requestedUsername, reason);
    }
}
