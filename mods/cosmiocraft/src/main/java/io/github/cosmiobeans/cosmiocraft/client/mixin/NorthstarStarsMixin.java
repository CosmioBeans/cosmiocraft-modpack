package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.mojang.blaze3d.vertex.VertexBuffer;
import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import io.github.cosmiobeans.cosmiocraft.client.sky.SpaceSky;
import net.minecraft.client.renderer.ShaderInstance;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Northstar (0.6.6) draws its stars as three layers of white squares. The sky of the world in view draws in their
 * place ({@link Skies}): on the worlds without air the pack's star map, with colored stars and the Milky Way
 * ({@link SpaceSky}).
 */
@Pseudo
@Mixin(targets = "com.lightning.northstar.client.renderer.effect.SpaceEffects", remap = false)
abstract class NorthstarStarsMixin {
    @Inject(method = "renderStars", require = 0, at = @At("HEAD"))
    private static void cosmiocraft$beforeStars(CallbackInfo info) {
        Skies.beforeStars();
    }

    @Redirect(method = "renderStars", require = 0, at = @At(value = "INVOKE",
            target = "Lcom/mojang/blaze3d/vertex/VertexBuffer;drawWithShader(Lorg/joml/Matrix4f;Lorg/joml/Matrix4f;"
                    + "Lnet/minecraft/client/renderer/ShaderInstance;)V"))
    private static void cosmiocraft$starMap(VertexBuffer stars, Matrix4f pose, Matrix4f projection,
            ShaderInstance shader) {
        if (!Skies.stars(pose, projection)) {
            stars.drawWithShader(pose, projection, shader);
        }
    }
}
