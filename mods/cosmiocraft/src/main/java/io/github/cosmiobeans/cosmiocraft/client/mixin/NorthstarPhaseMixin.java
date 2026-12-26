package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.CubeBodies;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * Northstar (0.6.6) picks one of eight pictures of the Moon by the day, each with its shadow painted on. A cube
 * ({@link CubeBodies}) is lit by the sun where it stands, so it takes the first picture, the whole face.
 */
@Pseudo
@Mixin(targets = "com.lightning.northstar.planet.data.render.PhasedPlanetRenderer", remap = false)
abstract class NorthstarPhaseMixin {
    @ModifyVariable(method = "render", ordinal = 0, require = 0, at = @At("STORE"))
    private int cosmiocraft$wholeFace(int phase) {
        return CubeBodies.making() ? 0 : phase;
    }
}
