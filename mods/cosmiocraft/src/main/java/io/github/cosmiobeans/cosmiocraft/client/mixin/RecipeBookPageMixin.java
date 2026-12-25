package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.links.ClientLinks;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.recipebook.OverlayRecipeComponent;
import net.minecraft.client.gui.screens.recipebook.RecipeBookPage;
import net.minecraft.client.gui.screens.recipebook.RecipeButton;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: the recipe book draws the description of the recipe under the mouse as plain lines, without
 * saying which item they describe, so {@link ClientLinks} is told here, for the key that links an item in chat.
 */
@Mixin(RecipeBookPage.class)
abstract class RecipeBookPageMixin {
    @Shadow
    private RecipeButton hoveredButton;
    @Shadow
    @Final
    private OverlayRecipeComponent overlay;

    @Inject(method = "renderTooltip", at = @At("HEAD"))
    private void cosmiocraft$described(GuiGraphics graphics, int x, int y, CallbackInfo info) {
        if (hoveredButton != null && !overlay.isVisible()) {
            ClientLinks.described(hoveredButton.getRecipe().value()
                    .getResultItem(hoveredButton.getCollection().registryAccess()));
        }
    }
}
