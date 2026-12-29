package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.session.SessionNumbers;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.network.protocol.game.ClientboundAwardStatsPacket;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: tells {@link SessionNumbers} when the server's statistics have come, which the game tells
 * only its own Statistics screen. The method's end is reached on the game's own thread alone, after the numbers are
 * taken in: the call from the network's thread leaves it at its start.
 */
@Mixin(ClientPacketListener.class)
abstract class StatsArrivedMixin {
    @Inject(method = "handleAwardStats", at = @At("TAIL"))
    private void cosmiocraft$statsArrived(ClientboundAwardStatsPacket packet, CallbackInfo info) {
        SessionNumbers.arrived();
    }
}
