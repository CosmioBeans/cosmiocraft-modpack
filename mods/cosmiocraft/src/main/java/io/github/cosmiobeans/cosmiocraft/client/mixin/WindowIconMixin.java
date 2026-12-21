package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.mojang.blaze3d.platform.IconSet;
import com.mojang.blaze3d.platform.Window;
import io.github.cosmiobeans.cosmiocraft.client.menu.WindowIcon;
import net.minecraft.server.packs.PackResources;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The game window gets the pack's icon ({@link WindowIcon}) where the game would set its own grass block. */
@Mixin(Window.class)
abstract class WindowIconMixin {
    @Shadow
    @Final
    private long window;

    @Inject(method = "setIcon", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$packIcon(PackResources packResources, IconSet iconSet, CallbackInfo info) {
        if (WindowIcon.apply(window)) {
            info.cancel();
        }
    }
}
