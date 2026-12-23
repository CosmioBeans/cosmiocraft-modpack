package io.github.cosmiobeans.cosmiocraft_server.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.net.Connections;
import java.util.Map;
import java.util.Set;
import net.minecraft.network.ConnectionProtocol;
import net.minecraft.network.protocol.common.ServerboundPongPacket;
import net.minecraft.network.protocol.configuration.ServerConfigurationPacketListener;
import net.minecraft.network.protocol.configuration.ServerboundFinishConfigurationPacket;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import net.neoforged.neoforge.network.payload.ModdedNetworkQueryComponent;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * The configuration phase, where NeoForge refuses clients. Wraps NeoForge's two negotiation calls so the refusal
 * inside them can be recognized (see ServerCommonPacketListenerImplMixin); both still run unchanged. Adds the
 * hold check before the configuration starts, and marks where the game starts to finish a login, for the join times.
 */
@Mixin(ServerConfigurationPacketListenerImpl.class)
abstract class ServerConfigurationPacketListenerImplMixin {
    @Shadow
    @Final
    private GameProfile gameProfile;

    @WrapOperation(method = "handleCustomPayload", at = @At(value = "INVOKE",
            target = "Lnet/neoforged/neoforge/network/registration/NetworkRegistry;initializeNeoForgeConnection(Lnet/minecraft/network/protocol/configuration/ServerConfigurationPacketListener;Ljava/util/Map;)V"))
    private void cosmiocraft_server$markChannelNegotiation(ServerConfigurationPacketListener listener,
            Map<ConnectionProtocol, Set<ModdedNetworkQueryComponent>> channels, Operation<Void> original) {
        Connections.negotiate(this, false, channels, () -> original.call(listener, channels));
    }

    @WrapOperation(method = "handlePong", at = @At(value = "INVOKE",
            target = "Lnet/neoforged/neoforge/network/registration/NetworkRegistry;initializeOtherConnection(Lnet/minecraft/network/protocol/configuration/ServerConfigurationPacketListener;)Z"))
    private boolean cosmiocraft_server$markVanillaNegotiation(ServerConfigurationPacketListener listener,
            Operation<Boolean> original) {
        return Connections.negotiate(this, true, Map.of(), () -> original.call(listener));
    }

    @Inject(method = "handlePong", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft_server$hold(ServerboundPongPacket packet, CallbackInfo callback) {
        // Pong 0 answers the ping that starts the configuration; the client's settings have arrived before it.
        if (packet.getId() == 0
                && Connections.hold((ServerConfigurationPacketListenerImpl) (Object) this)) {
            callback.cancel();
        }
    }

    @Inject(method = "handleConfigurationFinished", at = @At("HEAD"))
    private void cosmiocraft_server$loginStarts(ServerboundFinishConfigurationPacket packet, CallbackInfo callback) {
        // The game calls this on a network thread first and again on the server thread, where the login is finished.
        ServerTools.loginStarts(this.gameProfile.getId());
    }
}
