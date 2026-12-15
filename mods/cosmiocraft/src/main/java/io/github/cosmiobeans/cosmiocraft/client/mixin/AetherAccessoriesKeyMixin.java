package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * The Aether's accessories key (1.5.10) closes any open container, also when the key was a letter written into one of
 * its text fields. While text is being written, it stays out. Applies only with the Aether, and leaves a later one
 * without this method as it is.
 */
@Pseudo
@Mixin(targets = "com.aetherteam.aether.client.event.hooks.GuiHooks")
abstract class AetherAccessoriesKeyMixin {
    @Inject(method = "closeContainerMenu(II)V", at = @At("HEAD"), cancellable = true, require = 0)
    private static void cosmiocraft$notWhileTyping(CallbackInfo info) {
        if (Typing.now()) {
            info.cancel();
        }
    }
}
