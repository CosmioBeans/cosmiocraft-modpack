package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import net.minecraft.client.multiplayer.PlayerInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * A player's game only: Ping Wheel (1.13) draws a ping in the color of the player's scoreboard team and in white for
 * one without a team; here it is the player's own color. Its setting for team colors counts for it too.
 */
@Pseudo
@Mixin(targets = "nx.pingwheel.common.core.PingView", remap = false)
abstract class PingColorMixin {
    @Shadow
    private PlayerInfo playerInfo;

    @Inject(method = "getTeamColor", at = @At("HEAD"), cancellable = true, require = 0)
    private void cosmiocraft$playerColor(CallbackInfoReturnable<Integer> info) {
        if (playerInfo != null) {
            OtherPlayers.color(playerInfo.getProfile().getId()).ifPresent(color -> info.setReturnValue(0xFF000000 | color));
        }
    }
}
