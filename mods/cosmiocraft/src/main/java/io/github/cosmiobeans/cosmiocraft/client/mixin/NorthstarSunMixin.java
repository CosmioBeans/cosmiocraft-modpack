package io.github.cosmiobeans.cosmiocraft.client.mixin;

import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.resources.ResourceLocation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * Northstar (0.6.6) leaves the sun and the Moon out of the sky it draws, because the Overworld's sky has them already,
 * but does so in its own worlds too: the Moon and Mars have no sun. Here both are drawn in Northstar's worlds, except
 * on Venus, where the clouds hide the sky.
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
        ResourceLocation world = level.dimension().location();
        return withoutSunAndMoon && (!"northstar".equals(world.getNamespace()) || "venus".equals(world.getPath()));
    }
}
