package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.Constant;
import org.spongepowered.asm.mixin.injection.ModifyConstant;

/**
 * The list of pieces in the window of Quark's enchanting table (4.1-490) has a ground of plain dark gray, filled in
 * by its code and not taken from a picture, so the pack's dark look cannot repaint it: this gives it the look's
 * color. Applies only with Quark, and leaves a later one that draws the list another way as it is.
 */
@Pseudo
@Mixin(targets = "org.violetmoon.quark.addons.oddities.client.screen.MatrixEnchantingPieceList")
abstract class QuarkPieceListMixin {
    @ModifyConstant(method = "renderWidget", constant = @Constant(intValue = 0xFF2B2B2B), require = 0)
    private int cosmiocraft$nightGround(int color) {
        return Look.listGround(color);
    }
}
