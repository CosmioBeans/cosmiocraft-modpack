package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.menu.Controls;
import io.github.cosmiobeans.cosmiocraft.client.menu.Fade;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** A player's game only: {@link Controls} draws the game's buttons. One whose words a mod colored keeps that color. */
@Mixin(AbstractButton.class)
abstract class AbstractButtonMixin extends AbstractWidget {
    @Unique
    private final Fade cosmiocraft$fade = new Fade();

    private AbstractButtonMixin(int x, int y, int width, int height, Component message) {
        super(x, y, width, height, message);
    }

    @Shadow
    public abstract void renderString(GuiGraphics graphics, Font font, int color);

    @Inject(method = "renderWidget", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$draw(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, CallbackInfo info) {
        if (!Controls.on()) {
            return;
        }
        info.cancel();
        int color = Controls.button(graphics, (AbstractButton) (Object) this,
                cosmiocraft$fade.step(active && isHoveredOrFocused()), alpha);
        if (color != 0) {
            renderString(graphics, Minecraft.getInstance().font,
                    packedFGColor == UNSET_FG_COLOR ? color : color & 0xFF000000 | packedFGColor & 0xFFFFFF);
        }
    }
}
