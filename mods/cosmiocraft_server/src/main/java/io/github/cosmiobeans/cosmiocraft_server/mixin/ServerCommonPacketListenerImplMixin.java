package io.github.cosmiobeans.cosmiocraft_server.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import io.github.cosmiobeans.cosmiocraft_server.net.Connections;
import net.minecraft.network.DisconnectionDetails;
import net.minecraft.server.network.ServerCommonPacketListenerImpl;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import org.spongepowered.asm.mixin.Mixin;

/**
 * Every server-side disconnect in the configuration and play phases passes here. In the configuration phase the
 * mod records the refusal and, for NeoForge's own two refusals, passes on a readable text instead of NeoForge's.
 * The original method always runs; play-phase disconnects pass through untouched.
 */
@Mixin(ServerCommonPacketListenerImpl.class)
abstract class ServerCommonPacketListenerImplMixin {
    @WrapMethod(method = "disconnect(Lnet/minecraft/network/DisconnectionDetails;)V")
    private void cosmiocraft_server$onDisconnect(DisconnectionDetails details, Operation<Void> original) {
        if ((Object) this instanceof ServerConfigurationPacketListenerImpl configuration) {
            original.call(Connections.onConfigurationDisconnect(configuration, details));
        } else {
            original.call(details);
        }
    }
}
