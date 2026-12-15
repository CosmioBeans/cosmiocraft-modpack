package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Local;
import com.mojang.blaze3d.vertex.PoseStack;
import io.github.cosmiobeans.cosmiocraft.client.TitleSize;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only. Titles and subtitles too wide for the window (the server's stop and restart warnings, and
 * any other title) are drawn smaller instead of running past its edges: see {@link TitleSize}.
 */
@Mixin(Gui.class)
abstract class GuiTitleMixin {
    @Shadow
    protected Component title;

    @Shadow
    protected Component subtitle;

    @Shadow
    public abstract Font getFont();

    @WrapOperation(method = "renderTitle",
            at = @At(value = "INVOKE", target = "Lcom/mojang/blaze3d/vertex/PoseStack;scale(FFF)V", ordinal = 0))
    private void cosmiocraft$fitTitle(PoseStack pose, float x, float y, float z, Operation<Void> original,
            @Local(argsOnly = true) GuiGraphics graphics) {
        float scale = TitleSize.fit(x, getFont().width(title), graphics.guiWidth());
        original.call(pose, scale, scale, scale);
    }

    @WrapOperation(method = "renderTitle",
            at = @At(value = "INVOKE", target = "Lcom/mojang/blaze3d/vertex/PoseStack;scale(FFF)V", ordinal = 1))
    private void cosmiocraft$fitSubtitle(PoseStack pose, float x, float y, float z, Operation<Void> original,
            @Local(argsOnly = true) GuiGraphics graphics) {
        float scale = TitleSize.fit(x, getFont().width(subtitle), graphics.guiWidth());
        original.call(pose, scale, scale, scale);
    }
}
