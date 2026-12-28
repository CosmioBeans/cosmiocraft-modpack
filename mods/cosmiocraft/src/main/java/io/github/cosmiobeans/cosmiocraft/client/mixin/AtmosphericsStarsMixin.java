package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import com.mojang.blaze3d.vertex.PoseStack;
import io.github.cosmiobeans.cosmiocraft.client.sky.OverworldSky;
import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * ATMOSPHERICS (2.6.5) draws the Overworld's sky in the game's place, with a method of its own in this class for its
 * layers of white stars. The pack's star map is drawn in their place ({@link OverworldSky}); its comets and the rest of
 * its sky stay. The method's values are taken by their types, since one of them is a class of that mod.
 */
@Mixin(LevelRenderer.class)
abstract class AtmosphericsStarsMixin {
    @Inject(method = "atmospherics$renderStars", remap = false, require = 0, cancellable = true, at = @At("HEAD"))
    private void cosmiocraft$starMap(CallbackInfo info, @Local(argsOnly = true) PoseStack pose,
            @Local(argsOnly = true) Matrix4f projection, @Local(argsOnly = true) ClientLevel level,
            @Local(argsOnly = true, ordinal = 0) float partialTick, @Local(argsOnly = true, ordinal = 1) float clear,
            @Local(argsOnly = true) Runnable fog) {
        if (Skies.atmosphericsStars(pose.last().pose(), projection, level, partialTick, clear)) {
            fog.run();
            info.cancel();
        }
    }
}
