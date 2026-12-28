package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.menu.LoadingLook;
import java.util.Optional;
import java.util.function.Consumer;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.server.packs.resources.ReloadInstance;
import net.minecraft.util.Mth;
import net.neoforged.fml.earlydisplay.DisplayWindow;
import net.neoforged.fml.loading.progress.ProgressMeter;
import net.neoforged.neoforge.client.loading.NeoForgeLoadingOverlay;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * NeoForge's loading screen, shown while the game loads its mods after the first window, is the pack's
 * ({@link LoadingLook}) in place of the early window's picture. It keeps NeoForge's timing and closes the early window
 * at the end, as NeoForge's own does.
 */
@Mixin(NeoForgeLoadingOverlay.class)
abstract class NeoForgeLoadingOverlayMixin {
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
    private DisplayWindow displayWindow;
    @Shadow
    @Final
    private ProgressMeter progressMeter;
    @Shadow
    private float currentProgress;
    @Shadow
    private long fadeOutStart;

    @Inject(method = "render", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, CallbackInfo info) {
        if (!LoadingLook.on()) {
            return;
        }
        info.cancel();
        float out = fadeOutStart > -1L ? (Util.getMillis() - fadeOutStart) / 1000.0F : -1.0F;
        currentProgress = Mth.clamp(currentProgress * 0.95F + reload.getActualProgress() * 0.05F, 0.0F, 1.0F);
        progressMeter.setAbsolute(Mth.ceil(currentProgress * 1000));
        float fade = 1.0F - Mth.clamp(out - 1.0F, 0.0F, 1.0F);
        if (out >= 1.0F && minecraft.screen != null) {
            minecraft.screen.render(graphics, 0, 0, partialTick);
        }
        LoadingLook.draw(graphics, fade, fade, currentProgress, true);
        if (out >= 2.0F) {
            progressMeter.complete();
            minecraft.setOverlay(null);
            displayWindow.close();
        }
        if (fadeOutStart == -1L && reload.isDone()) {
            fadeOutStart = Util.getMillis();
            try {
                reload.checkExceptions();
                onFinish.accept(Optional.empty());
            } catch (Throwable throwable) {
                onFinish.accept(Optional.of(throwable));
            }
            if (minecraft.screen != null) {
                minecraft.screen.init(minecraft, minecraft.getWindow().getGuiScaledWidth(),
                        minecraft.getWindow().getGuiScaledHeight());
            }
        }
    }
}
