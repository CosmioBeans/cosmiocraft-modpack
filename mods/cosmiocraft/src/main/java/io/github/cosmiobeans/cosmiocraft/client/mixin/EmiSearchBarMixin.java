package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.emi.SearchBar;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * EMI (1.1.24) places its search bar in the middle of the screen's foot each time a screen opens or changes size,
 * also where a tall menu reaches down to it. After EMI has placed it, the bar moves off the menu
 * ({@link SearchBar}). Applies only with EMI, and leaves a later one without this method as it is.
 */
@Pseudo
@Mixin(targets = "dev.emi.emi.screen.EmiScreenManager")
abstract class EmiSearchBarMixin {
    @Inject(method = "addWidgets(Lnet/minecraft/client/gui/screens/Screen;)V", at = @At("TAIL"), require = 0)
    private static void cosmiocraft$offTheMenu(Screen screen, CallbackInfo info) {
        SearchBar.keepClear(screen);
    }
}
