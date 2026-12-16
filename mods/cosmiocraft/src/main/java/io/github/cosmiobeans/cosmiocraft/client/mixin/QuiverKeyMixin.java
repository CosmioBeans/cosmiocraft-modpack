package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.keys.Modifiers;
import net.neoforged.neoforge.client.event.InputEvent;
import org.lwjgl.glfw.GLFW;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Supplementaries' quiver key (4.1.4) doesn't look at its modifier: with the quiver on Alt+Q, dropping an item with Q
 * would open the quiver's choice too. Without the modifier, pressing the key does nothing; letting go always counts, so
 * the choice closes whichever key is let go first. Applies only with Supplementaries, and leaves a later one without
 * this method as it is.
 */
@Pseudo
@Mixin(targets = "net.mehvahdjukaar.supplementaries.common.events.platform.ClientEventsForge")
abstract class QuiverKeyMixin {
    @Inject(method = "onKeyPress(Lnet/neoforged/neoforge/client/event/InputEvent$Key;)V", at = @At("HEAD"),
            cancellable = true, require = 0)
    private static void cosmiocraft$withItsModifier(InputEvent.Key event, CallbackInfo info) {
        if (event.getAction() != GLFW.GLFW_RELEASE && !Modifiers.held("supplementaries.keybind.quiver")) {
            info.cancel();
        }
    }
}
