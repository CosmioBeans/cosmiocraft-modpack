package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.OwnSkies;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * The colors and distances ATMOSPHERICS (2.6.5) puts in place of the game's: in a world with a sky of its own
 * ({@link OwnSkies}) the original comes back unchanged. Applies only with ATMOSPHERICS.
 */
@Pseudo
@Mixin(targets = "com.beash.atmospherics.util.AtmosphericEnvironmentVisuals", remap = false)
abstract class AtmosphericsColorsMixin {
    @Inject(method = {"getSkyColor", "getFogColor", "getSunriseSunsetColor"}, at = @At("HEAD"), cancellable = true,
            require = 0)
    private static void cosmiocraft$ownColors(ClientLevel level, Vec3 position, int original,
            CallbackInfoReturnable<Integer> info) {
        if (OwnSkies.has(level)) {
            info.setReturnValue(original);
        }
    }

    @Inject(method = {"getFogStart", "getFogEnd"}, at = @At("HEAD"), cancellable = true, require = 0)
    private static void cosmiocraft$ownDistances(ClientLevel level, Vec3 position, float original,
            CallbackInfoReturnable<Float> info) {
        if (OwnSkies.has(level)) {
            info.setReturnValue(original);
        }
    }
}
