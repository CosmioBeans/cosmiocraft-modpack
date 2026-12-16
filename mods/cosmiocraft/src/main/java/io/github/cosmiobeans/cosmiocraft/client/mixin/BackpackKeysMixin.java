package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Sophisticated Backpacks' open key (3.26.25) acts before the screen gets it: a "b" written into a name or a search
 * would open the backpack under the mouse. While text is being written, it stays out. Applies only with Sophisticated
 * Backpacks, and leaves a later one without this method as it is.
 */
@Pseudo
@Mixin(targets = "net.p3pp3rf1y.sophisticatedbackpacks.client.KeybindHandler")
abstract class BackpackKeysMixin {
    @Inject(method = "handleGuiKeyPress(Lnet/neoforged/neoforge/client/event/ScreenEvent$KeyPressed$Pre;)V",
            at = @At("HEAD"), cancellable = true, require = 0)
    private static void cosmiocraft$notWhileTyping(CallbackInfo info) {
        if (Typing.now()) {
            info.cancel();
        }
    }
}
