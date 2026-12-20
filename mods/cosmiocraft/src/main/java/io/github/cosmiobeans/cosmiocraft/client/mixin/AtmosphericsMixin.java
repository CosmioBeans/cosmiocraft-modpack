package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.OwnSkies;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * ATMOSPHERICS (2.6.5) leaves the sky and the fog alone while No Man's Land draws them, and asks these two methods.
 * They say yes in every world with a sky of its own ({@link OwnSkies}), so the mod of that world draws it. Applies only
 * with ATMOSPHERICS, and leaves a later one without these methods as it is.
 */
@Pseudo
@Mixin(targets = "com.beash.atmospherics.Atmospherics", remap = false)
abstract class AtmosphericsMixin {
    @Inject(method = {"isNoMansLandLoaded()Z", "isFriendMoonActive()Z"}, at = @At("HEAD"), cancellable = true,
            require = 0)
    private static void cosmiocraft$ownSkies(CallbackInfoReturnable<Boolean> info) {
        if (OwnSkies.here()) {
            info.setReturnValue(true);
        }
    }
}
