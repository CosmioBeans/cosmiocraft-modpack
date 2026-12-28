package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.menu.MenuBands;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: a screen that lays itself out with a head for its title and a foot for its buttons tells
 * {@link MenuBands} of that layout, which draws the pack's band behind both. Every such layout is made by the one
 * constructor here; the shorter ones call it.
 */
@Mixin(HeaderAndFooterLayout.class)
abstract class HeaderAndFooterLayoutMixin {
    @Inject(method = "<init>(Lnet/minecraft/client/gui/screens/Screen;II)V", at = @At("RETURN"))
    private void cosmiocraft$laidOut(Screen screen, int headerHeight, int footerHeight, CallbackInfo ci) {
        MenuBands.laidOut(screen, (HeaderAndFooterLayout) (Object) this);
    }
}
