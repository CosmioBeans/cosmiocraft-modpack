package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import io.github.cosmiobeans.cosmiocraft.client.menu.Controls;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractSelectionList;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** A player's game only: the chosen row of a list is a lighter cell, not a white line around black. */
@Mixin(AbstractSelectionList.class)
abstract class SelectionMixin {
    @WrapOperation(method = "renderItem", at = @At(value = "INVOKE",
            target = "Lnet/minecraft/client/gui/components/AbstractSelectionList;renderSelection(Lnet/minecraft/client/gui/GuiGraphics;IIIII)V"))
    private void cosmiocraft$chosen(AbstractSelectionList<?> list, GuiGraphics graphics, int top, int width, int height,
            int line, int ground, Operation<Void> original) {
        if (Controls.on()) {
            original.call(list, graphics, top, width, height, Controls.rowLine(line == -1), Controls.rowGround());
        } else {
            original.call(list, graphics, top, width, height, line, ground);
        }
    }
}
