package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: the text of the notes that slide in at the top of the window passes {@link Look} while the
 * game draws them, as a window's text does. Their pictures are dark in the pack's dark look, and the game writes on
 * two of them, a new recipe and a step of its tutorial, in black and a dark purple; Advancement Plaques, whose
 * plaques are drawn by the same call, writes a plaque's first line in a dark brown.
 */
@Mixin(GameRenderer.class)
abstract class ToastTextMixin {
    private static final String TOASTS =
            "Lnet/minecraft/client/gui/components/toasts/ToastComponent;render(Lnet/minecraft/client/gui/GuiGraphics;)V";

    @Inject(method = "render", at = @At(value = "INVOKE", target = TOASTS))
    private void cosmiocraft$toastsBegin(DeltaTracker deltaTracker, boolean renderLevel, CallbackInfo ci) {
        Look.toasts(true);
    }

    @Inject(method = "render", at = @At(value = "INVOKE", target = TOASTS, shift = At.Shift.AFTER))
    private void cosmiocraft$toastsEnd(DeltaTracker deltaTracker, boolean renderLevel, CallbackInfo ci) {
        Look.toasts(false);
    }
}
