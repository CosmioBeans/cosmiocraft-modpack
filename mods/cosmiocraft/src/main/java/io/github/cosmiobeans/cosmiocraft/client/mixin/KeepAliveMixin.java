package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.FrozenWindow;
import java.util.function.BooleanSupplier;
import net.minecraft.Util;
import net.minecraft.client.multiplayer.ClientCommonPacketListenerImpl;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * A player's game only. The server's keepalive is answered while the window is stuck, such as while a shader pack
 * builds, so the server doesn't drop the player: see {@link FrozenWindow}.
 */
@Mixin(ClientCommonPacketListenerImpl.class)
abstract class KeepAliveMixin {
    @Unique
    private final FrozenWindow cosmiocraft$window = new FrozenWindow();

    @ModifyArg(method = "handleKeepAlive", index = 1,
            at = @At(value = "INVOKE", target = "Lnet/minecraft/client/multiplayer/ClientCommonPacketListenerImpl;"
                    + "sendWhen(Lnet/minecraft/network/protocol/Packet;Ljava/util/function/BooleanSupplier;"
                    + "Ljava/time/Duration;)V"))
    private BooleanSupplier cosmiocraft$answerWhileStuck(BooleanSupplier notStuck) {
        return () -> cosmiocraft$window.answers(!notStuck.getAsBoolean(), Util.getMillis());
    }
}
