package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.EditBox;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** A player's game only: tells {@link Typing} of every text field drawn, the game's and the mods'. */
@Mixin(EditBox.class)
abstract class EditBoxMixin {
    @Inject(method = "renderWidget", at = @At("HEAD"))
    private void cosmiocraft$drawn(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, CallbackInfo info) {
        Typing.drawn((EditBox) (Object) this);
    }
}
