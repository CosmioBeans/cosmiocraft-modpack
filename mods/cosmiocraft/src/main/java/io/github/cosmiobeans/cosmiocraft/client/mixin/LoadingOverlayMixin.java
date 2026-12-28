package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.menu.LoadingLook;
import java.util.Optional;
import java.util.function.Consumer;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.LoadingOverlay;
import net.minecraft.server.packs.resources.ReloadInstance;
import net.minecraft.util.Mth;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * The game's loading screen, shown when it reloads its resources, is the pack's ({@link LoadingLook}). It keeps the
 * game's timing: it fades in over the screen below, follows the reload, and fades out onto the next screen.
 */
@Mixin(LoadingOverlay.class)
abstract class LoadingOverlayMixin {
    @Shadow
    @Final
    private Minecraft minecraft;
    @Shadow
    @Final
    private ReloadInstance reload;
    @Shadow
    @Final
    private Consumer<Optional<Throwable>> onFinish;
    @Shadow
    @Final
    private boolean fadeIn;
    @Shadow
    private float currentProgress;
    @Shadow
    private long fadeOutStart;
    @Shadow
    private long fadeInStart;

    @Inject(method = "render", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, CallbackInfo info) {
        if (!LoadingLook.on()) {
            return;
        }
        info.cancel();
        long now = Util.getMillis();
        if (fadeIn && fadeInStart == -1L) {
            fadeInStart = now;
        }
        float out = fadeOutStart > -1L ? (now - fadeOutStart) / 1000.0F : -1.0F;
        float in = fadeInStart > -1L ? (now - fadeInStart) / 500.0F : -1.0F;
        float ground;
        float content;
        if (out >= 1.0F) {
            if (minecraft.screen != null) {
                minecraft.screen.render(graphics, 0, 0, partialTick);
            }
            ground = 1.0F - Mth.clamp(out - 1.0F, 0.0F, 1.0F);
            content = ground;
        } else if (fadeIn) {
            if (minecraft.screen != null && in < 1.0F) {
                minecraft.screen.render(graphics, mouseX, mouseY, partialTick);
            }
            ground = Mth.clamp(in, 0.15F, 1.0F);
            content = Mth.clamp(in, 0.0F, 1.0F);
        } else {
            ground = 1.0F;
            content = 1.0F;
        }
        currentProgress = Mth.clamp(currentProgress * 0.95F + reload.getActualProgress() * 0.050000012F, 0.0F, 1.0F);
        LoadingLook.draw(graphics, ground, content, currentProgress, !fadeIn);
        if (out >= 2.0F) {
            minecraft.setOverlay(null);
        }
        if (fadeOutStart == -1L && reload.isDone() && (!fadeIn || in >= 2.0F)) {
            fadeOutStart = Util.getMillis();
            try {
                reload.checkExceptions();
                onFinish.accept(Optional.empty());
            } catch (Throwable throwable) {
                onFinish.accept(Optional.of(throwable));
            }
            if (minecraft.screen != null) {
                minecraft.screen.init(minecraft, graphics.guiWidth(), graphics.guiHeight());
            }
        }
    }
}
