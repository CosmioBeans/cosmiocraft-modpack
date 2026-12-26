package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.mojang.blaze3d.vertex.VertexConsumer;
import io.github.cosmiobeans.cosmiocraft.client.sky.CubeBodies;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Northstar (0.6.6) draws the sun, the planets and the moons of a sky as flat squares: the sun first in its code, the
 * others after it. Here each square is taken on its way to the buffer and a cube goes there in its place
 * ({@link CubeBodies}).
 */
@Pseudo
@Mixin(targets = "com.lightning.northstar.planet.PlanetRenderer", remap = false)
abstract class NorthstarPlanetsMixin {
    private static final String SKY = "render(Lnet/minecraft/client/multiplayer/ClientLevel;"
            + "Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/Camera;FFZ)V";
    private static final String BODY = "Lcom/lightning/northstar/planet/data/render/PlanetSpriteRenderer;"
            + "render(Lnet/minecraft/world/level/Level;Lcom/mojang/blaze3d/vertex/PoseStack;"
            + "Lcom/mojang/blaze3d/vertex/VertexConsumer;FLorg/joml/Vector4fc;Lcom/lightning/northstar/planet/Planet;)V";

    @ModifyArg(method = SKY, index = 2, require = 0, at = @At(value = "INVOKE", target = BODY, ordinal = 0))
    private static VertexConsumer cosmiocraft$sunCube(VertexConsumer buffer) {
        return CubeBodies.sun(buffer);
    }

    @ModifyArg(method = SKY, index = 2, require = 0, at = @At(value = "INVOKE", target = BODY, ordinal = 1))
    private static VertexConsumer cosmiocraft$bodyCube(VertexConsumer buffer) {
        return CubeBodies.body(buffer);
    }

    @Inject(method = SKY, require = 0, at = @At(value = "INVOKE", target = BODY, shift = At.Shift.AFTER))
    private static void cosmiocraft$cubeMade(CallbackInfo info) {
        CubeBodies.end();
    }
}
