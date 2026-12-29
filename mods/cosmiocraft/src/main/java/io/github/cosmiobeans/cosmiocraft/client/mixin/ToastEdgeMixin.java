package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.hud.HudPlace;
import io.github.cosmiobeans.cosmiocraft.client.hud.HudPlaces;
import net.minecraft.client.gui.GuiGraphics;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * A player's game only: a note that slides in at the top right (a new recipe, a step of the tutorial, a mod's own) is
 * drawn the HUD's margin from the window's top and right edges, where the game draws it against both. Each note is
 * drawn by itself, so the notes below the first keep their places under it. An advancement's plaque is not one of
 * them: Advancement Plaques draws it in the middle, at a distance of its own setting.
 */
@Mixin(targets = "net.minecraft.client.gui.components.toasts.ToastComponent$ToastInstance")
abstract class ToastEdgeMixin {
    @Inject(method = "render", at = @At("HEAD"))
    private void cosmiocraft$fromTheEdge(int guiWidth, GuiGraphics graphics, CallbackInfoReturnable<Boolean> info) {
        HudPlace.Shift shift = HudPlace.noteShift(HudPlaces.margin());
        graphics.pose().pushPose();
        graphics.pose().translate(shift.x(), shift.y(), 0);
    }

    @Inject(method = "render", at = @At("RETURN"))
    private void cosmiocraft$fromTheEdgeDone(int guiWidth, GuiGraphics graphics, CallbackInfoReturnable<Boolean> info) {
        graphics.pose().popPose();
    }
}
