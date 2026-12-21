package io.github.cosmiobeans.cosmiocraft.mixin;

import io.github.cosmiobeans.cosmiocraft.pack.ServerIcon;
import java.util.Optional;
import net.minecraft.network.protocol.status.ServerStatus;
import net.minecraft.server.MinecraftServer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** A server without an icon of its own shows the pack's in the server list ({@link ServerIcon}). */
@Mixin(MinecraftServer.class)
abstract class ServerIconMixin {
    @Inject(method = "loadStatusIcon", at = @At("RETURN"), cancellable = true)
    private void cosmiocraft$packIcon(CallbackInfoReturnable<Optional<ServerStatus.Favicon>> info) {
        if (info.getReturnValue().isEmpty()) {
            info.setReturnValue(ServerIcon.pack());
        }
    }
}
