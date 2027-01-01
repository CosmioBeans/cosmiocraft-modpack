package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.map.MapFrames;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/** A player's game only: the white ground under a face on Xaero's World Map (1.47) is its frame ({@link MapFrames}). */
@Pseudo
@Mixin(targets = "xaero.map.radar.tracker.TrackedPlayerIconPrerenderer", remap = false)
abstract class WorldMapFrameMixin {
    @ModifyArg(method = "prerender", index = 4, require = 0,
            at = @At(value = "INVOKE", target = "Lnet/minecraft/client/gui/GuiGraphics;fill(IIIII)V"))
    private int cosmiocraft$frame(int white) {
        return MapFrames.frame();
    }
}
