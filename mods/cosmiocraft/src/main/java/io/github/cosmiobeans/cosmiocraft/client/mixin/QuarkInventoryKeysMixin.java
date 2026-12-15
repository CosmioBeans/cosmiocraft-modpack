package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Quark's inventory keys (4.1-489: sort, insert, extract), which have no key in the pack's layout but can be given
 * one, act before the screen gets them. While text is being written, they stay out. Applies only with Quark, and
 * leaves a later one without this method as it is.
 */
@Pseudo
@Mixin(targets = "org.violetmoon.quark.base.client.handler.InventoryButtonHandler")
abstract class QuarkInventoryKeysMixin {
    @Inject(method = "keyboardInputEvent(Lorg/violetmoon/zeta/client/event/play/ZScreen$KeyPressed$Pre;)V",
            at = @At("HEAD"), cancellable = true, require = 0)
    private static void cosmiocraft$notWhileTyping(CallbackInfo info) {
        if (Typing.now()) {
            info.cancel();
        }
    }
}
