package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.DistantHorizonsFog;
import net.minecraft.client.Camera;
import net.minecraft.client.renderer.FogRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only. Runs at the end of the game's fog setup, after the other mods' injections there (priority
 * 1500, above the default 1000), and lets {@link DistantHorizonsFog} have the last word on the fog distances.
 */
@Mixin(value = FogRenderer.class, priority = 1500)
abstract class FogRendererMixin {
    @Inject(method = "setupFog", at = @At("RETURN"))
    private static void cosmiocraft$distantHorizonsFog(Camera camera, FogRenderer.FogMode fogMode, float farPlaneDistance,
            boolean shouldCreateFog, float partialTick, CallbackInfo info) {
        DistantHorizonsFog.afterFogSetup(camera, fogMode);
    }
}
