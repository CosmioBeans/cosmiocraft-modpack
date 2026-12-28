package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import io.github.cosmiobeans.cosmiocraft.client.sky.MarsSky;
import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import io.github.cosmiobeans.cosmiocraft.client.sky.VenusSky;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Northstar (0.6.6) draws no sky on its planets with air, only its stars and the bodies over the fog's color. The
 * sky of the world in view draws before them ({@link Skies}): on Mars the sky's colors and the glow of a low sun
 * ({@link MarsSky}), and on Venus the underside of its cloud deck ({@link VenusSky}).
 */
@Pseudo
@Mixin(targets = "com.lightning.northstar.client.renderer.effect.SpaceEffects", remap = false)
abstract class NorthstarAirMixin {
    @Inject(method = "renderPlanetsAndStars", require = 0, at = @At("HEAD"))
    private static void cosmiocraft$airSky(ClientLevel level, float partialTick, PoseStack pose, Camera camera,
            Matrix4f projection, Runnable fog, CallbackInfo info) {
        Skies.beforeBodies(level, partialTick, pose, camera, projection, fog);
    }
}
