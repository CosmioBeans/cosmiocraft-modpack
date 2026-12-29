package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.emi.EmiKeys;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * EMI (1.1.24) takes the keys pressed in a window before the window does. While a text field has the keyboard, any
 * field of the game or of a mod, EMI is not asked, so a letter written into a search opens no recipe
 * ({@link EmiKeys}). Applies only with EMI, and leaves a later one without this method as it is.
 */
@Pseudo
@Mixin(targets = "dev.emi.emi.screen.EmiScreenManager")
abstract class EmiKeysMixin {
    @Inject(method = "keyPressed(III)Z", at = @At("HEAD"), cancellable = true, require = 0)
    private static void cosmiocraft$leftToATextField(int keyCode, int scanCode, int modifiers,
            CallbackInfoReturnable<Boolean> info) {
        if (EmiKeys.forATextField()) {
            info.setReturnValue(false);
        }
    }
}
