package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import io.github.cosmiobeans.cosmiocraft.client.map.MapFaces;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.multiplayer.PlayerInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * A player's game only: Xaero's World Map (1.47) draws a player as the mod does ({@link MapFaces}). What the map does
 * with the mark stays its own: where it stands, and the menu of a right click on it.
 */
@Pseudo
@Mixin(targets = "xaero.map.radar.tracker.PlayerTrackerMapElementRenderer", remap = false)
abstract class WorldMapPlayerMixin {
    @Inject(method = "renderElement", require = 0, cancellable = true, at = @At(value = "INVOKE", ordinal = 0,
            target = "Lcom/mojang/blaze3d/vertex/PoseStack;pushPose()V"))
    private void cosmiocraft$face(CallbackInfoReturnable<Boolean> result, @Local(argsOnly = true) GuiGraphics graphics,
            @Local(argsOnly = true) boolean hovered, @Local PlayerInfo info) {
        MapFaces.draw(graphics, info, hovered);
        result.setReturnValue(false);
    }
}
