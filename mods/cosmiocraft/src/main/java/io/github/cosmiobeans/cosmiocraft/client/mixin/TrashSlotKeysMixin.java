package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * TrashSlot's keys (21.1.11) act before the screen gets them, and it doesn't ask whether text is being written: in the
 * inventory, Delete in JEI's search would delete the item under the mouse instead of a letter. While text is being written,
 * they stay out. Applies only with TrashSlot, and leaves a later one without this method as it is.
 */
@Pseudo
@Mixin(targets = "net.blay09.mods.trashslot.client.TrashSlotGuiHandler")
abstract class TrashSlotKeysMixin {
    @Inject(method = "runKeyBindings(Lnet/minecraft/client/gui/screens/Screen;"
            + "Lcom/mojang/blaze3d/platform/InputConstants$Type;III)Z", at = @At("HEAD"), cancellable = true, require = 0)
    private static void cosmiocraft$notWhileTyping(Screen screen, InputConstants.Type type, int key, int scanCode,
            int modifiers, CallbackInfoReturnable<Boolean> handled) {
        if (type != InputConstants.Type.MOUSE && Typing.now()) {
            handled.setReturnValue(false);
        }
    }
}
