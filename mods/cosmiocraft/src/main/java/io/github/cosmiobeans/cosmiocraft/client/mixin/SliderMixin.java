package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.menu.Controls;
import io.github.cosmiobeans.cosmiocraft.client.menu.Fade;
import net.minecraft.client.InputType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractSliderButton;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** A player's game only: {@link Controls} draws the game's sliders. */
@Mixin(AbstractSliderButton.class)
abstract class SliderMixin extends AbstractWidget {
    @Shadow
    protected double value;
    @Shadow
    private boolean canChangeValue;
    @Unique
    private final Fade cosmiocraft$fade = new Fade();

    private SliderMixin(int x, int y, int width, int height, Component message) {
        super(x, y, width, height, message);
    }

    @Inject(method = "renderWidget", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$draw(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, CallbackInfo info) {
        if (Controls.on()) {
            info.cancel();
            boolean held = isFocused() && canChangeValue
                    && Minecraft.getInstance().getLastInputType() != InputType.MOUSE;
            Controls.slider(graphics, this, value, held, cosmiocraft$fade.step(active && isHoveredOrFocused()), alpha);
        }
    }
}
