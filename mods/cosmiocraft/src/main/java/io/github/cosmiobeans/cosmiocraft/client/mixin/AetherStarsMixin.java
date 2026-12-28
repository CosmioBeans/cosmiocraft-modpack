package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import com.mojang.blaze3d.vertex.VertexBuffer;
import io.github.cosmiobeans.cosmiocraft.client.sky.AetherSky;
import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.ShaderInstance;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

/**
 * The Aether (1.5.10) draws its own sky: its colors, the sun and the moon, and the game's white stars for the night.
 * The pack's night is drawn in place of those stars ({@link AetherSky}); the rest of its sky stays. The sky's first
 * drawing of this kind is its dome and the second is the stars. The method's values are taken by their types. With
 * the Aether's switch off ({@link Skies}) its own stars are drawn.
 */
@Pseudo
@Mixin(targets = "com.aetherteam.aether.client.renderer.level.AetherSkyRenderEffects", remap = false)
abstract class AetherStarsMixin {
    @Redirect(method = "renderSky", require = 0, at = @At(value = "INVOKE", ordinal = 1,
            target = "Lcom/mojang/blaze3d/vertex/VertexBuffer;drawWithShader(Lorg/joml/Matrix4f;Lorg/joml/Matrix4f;"
                    + "Lnet/minecraft/client/renderer/ShaderInstance;)V"))
    private void cosmiocraft$night(VertexBuffer stars, Matrix4f turned, Matrix4f projection, ShaderInstance shader,
            @Local(argsOnly = true) ClientLevel level, @Local(argsOnly = true) float partialTick,
            @Local(argsOnly = true, ordinal = 0) Matrix4f still) {
        if (!Skies.aetherStars(turned, still, projection, level, partialTick)) {
            stars.drawWithShader(turned, projection, shader);
        }
    }
}
