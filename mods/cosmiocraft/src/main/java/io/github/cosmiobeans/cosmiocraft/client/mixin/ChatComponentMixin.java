package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import io.github.cosmiobeans.cosmiocraft.client.links.ChatPictures;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.util.FormattedCharSequence;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only: after the game has drawn a line of chat, {@link ChatPictures} draws the items of the line's
 * links. The line's own drawing is wrapped, not replaced, so other mods that wrap it still do.
 */
@Mixin(ChatComponent.class)
abstract class ChatComponentMixin {
    @WrapOperation(method = "render", at = @At(value = "INVOKE",
            target = "Lnet/minecraft/client/gui/GuiGraphics;drawString(Lnet/minecraft/client/gui/Font;Lnet/minecraft/util/FormattedCharSequence;III)I"))
    private int cosmiocraft$pictures(GuiGraphics graphics, Font font, FormattedCharSequence line, int x, int y, int color,
            Operation<Integer> original) {
        int end = original.call(graphics, font, line, x, y, color);
        ChatPictures.draw(graphics, font, line, x, y, color);
        return end;
    }
}
