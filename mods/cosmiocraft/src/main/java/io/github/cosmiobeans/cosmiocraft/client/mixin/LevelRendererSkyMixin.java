package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.EndSky;
import io.github.cosmiobeans.cosmiocraft.client.sky.NorthstarSky;
import io.github.cosmiobeans.cosmiocraft.client.sky.StarSky;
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
 * A player's game only: tells {@link StarSky} that a frame's sky begins and lets {@link NorthstarSky} and
 * {@link EndSky} draw after it.
 */
@Mixin(LevelRenderer.class)
abstract class LevelRendererSkyMixin {
    private static final String SKY = "Lnet/minecraft/client/renderer/LevelRenderer;renderSky(Lorg/joml/Matrix4f;"
            + "Lorg/joml/Matrix4f;FLnet/minecraft/client/Camera;ZLjava/lang/Runnable;)V";

    @Shadow
    private ClientLevel level;

    @Inject(method = "renderLevel", at = @At(value = "INVOKE", target = SKY))
    private void cosmiocraft$newSky(CallbackInfo info) {
        StarSky.newSky();
    }

    @Inject(method = "renderLevel", at = @At(value = "INVOKE", shift = At.Shift.AFTER, target = SKY))
    private void cosmiocraft$planets(DeltaTracker delta, boolean blockOutline, Camera camera, GameRenderer renderer,
            LightTexture lightTexture, Matrix4f view, Matrix4f projection, CallbackInfo info) {
        NorthstarSky.afterSky(level, delta.getGameTimeDeltaPartialTick(false), camera, view, projection);
        EndSky.after(level, delta.getGameTimeDeltaPartialTick(false), camera, view, projection);
    }
}
