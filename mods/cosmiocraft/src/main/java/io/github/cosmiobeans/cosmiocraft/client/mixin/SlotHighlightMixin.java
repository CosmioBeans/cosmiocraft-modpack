package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.Constant;
import org.spongepowered.asm.mixin.injection.ModifyConstant;

/**
 * A player's game only: the light under the mouse on a slot that a mod draws itself. NeoForge gives the game's
 * window with slots a method that lays the game's half white over such a slot, which no window's own color
 * reaches: the blocks to choose from in Chipped's workbench are drawn with it. The pack's dark look gives it the
 * starlight of every other slot ({@link Look}).
 */
@Mixin(AbstractContainerScreen.class)
abstract class SlotHighlightMixin {
    @ModifyConstant(method = "renderSlotHighlight(Lnet/minecraft/client/gui/GuiGraphics;III)V", remap = false,
            constant = @Constant(intValue = 0x80FFFFFF))
    private static int cosmiocraft$starlight(int color) {
        return Look.slotLight(color);
    }
}
