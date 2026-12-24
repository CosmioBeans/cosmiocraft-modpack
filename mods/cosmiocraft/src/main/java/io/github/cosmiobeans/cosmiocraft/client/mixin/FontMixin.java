package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import net.minecraft.client.gui.Font;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * A player's game only: the color of every text drawn passes {@link Look}, which turns the dark text of a window
 * light. Both ways the game draws text end in one of the two methods here; the color is the first whole number each
 * is given.
 */
@Mixin(Font.class)
abstract class FontMixin {
    @ModifyVariable(method = {
            "drawInternal(Ljava/lang/String;FFIZLorg/joml/Matrix4f;Lnet/minecraft/client/renderer/MultiBufferSource;"
                    + "Lnet/minecraft/client/gui/Font$DisplayMode;IIZ)I",
            "drawInternal(Lnet/minecraft/util/FormattedCharSequence;FFIZLorg/joml/Matrix4f;"
                    + "Lnet/minecraft/client/renderer/MultiBufferSource;"
                    + "Lnet/minecraft/client/gui/Font$DisplayMode;II)I"},
            at = @At("HEAD"), argsOnly = true, ordinal = 0)
    private int cosmiocraft$windowText(int color) {
        return Look.text(color);
    }
}
