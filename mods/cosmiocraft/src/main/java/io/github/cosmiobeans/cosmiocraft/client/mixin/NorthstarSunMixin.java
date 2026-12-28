package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * Northstar (0.6.6) leaves the sun and the Moon out of the sky it draws, because the Overworld's sky has them already,
 * but does so in its own worlds too: the Moon and Mars have no sun. Here both are drawn in Northstar's worlds, except
 * where a world's sky hides the sun ({@link Skies#sunHidden}), which is under the clouds of Venus.
 */
@Pseudo
@Mixin(targets = "com.lightning.northstar.client.renderer.effect.SpaceEffects", remap = false)
abstract class NorthstarSunMixin {
    @ModifyArg(method = "renderPlanetsAndStars", index = 5, require = 0, at = @At(value = "INVOKE",
            target = "Lcom/lightning/northstar/planet/PlanetRenderer;render(Lnet/minecraft/client/multiplayer/ClientLevel;"
                    + "Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/Camera;FFZ)V"))
    private static boolean cosmiocraft$sunInSpace(boolean withoutSunAndMoon) {
        ClientLevel level = Minecraft.getInstance().level;
        if (level == null) {
            return withoutSunAndMoon;
        }
        boolean northstars = "northstar".equals(level.dimension().location().getNamespace());
        return withoutSunAndMoon && (!northstars || Skies.sunHidden(level));
    }
}
