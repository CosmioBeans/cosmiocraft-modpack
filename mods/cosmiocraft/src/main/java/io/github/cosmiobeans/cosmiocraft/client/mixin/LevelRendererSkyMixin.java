package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.LightTexture;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: tells {@link Skies} that a frame's sky begins and lets the sky of the world in view draw after
 * it, as the End's does.
 */
@Mixin(LevelRenderer.class)
abstract class LevelRendererSkyMixin {
    private static final String SKY = "Lnet/minecraft/client/renderer/LevelRenderer;renderSky(Lorg/joml/Matrix4f;"
            + "Lorg/joml/Matrix4f;FLnet/minecraft/client/Camera;ZLjava/lang/Runnable;)V";

    @Shadow
    private ClientLevel level;

    @Inject(method = "renderLevel", at = @At(value = "INVOKE", target = SKY))
    private void cosmiocraft$newSky(DeltaTracker delta, boolean blockOutline, Camera camera, GameRenderer renderer,
            LightTexture lightTexture, Matrix4f view, Matrix4f projection, CallbackInfo info) {
        Skies.newSky(view);
    }

    @Inject(method = "renderLevel", at = @At(value = "INVOKE", shift = At.Shift.AFTER, target = SKY))
    private void cosmiocraft$afterSky(DeltaTracker delta, boolean blockOutline, Camera camera, GameRenderer renderer,
            LightTexture lightTexture, Matrix4f view, Matrix4f projection, CallbackInfo info) {
        Skies.after(level, delta.getGameTimeDeltaPartialTick(false), camera, view, projection);
    }
}
