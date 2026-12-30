package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import net.minecraft.world.inventory.AnvilMenu;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * No "Too Expensive!" at an anvil. Every use of an item at an anvil doubles what the next one costs, and from 40 levels
 * on the game refuses the work, so a good tool can't be repaired or enchanted any more after about five uses. Here a
 * price above 39 levels, the most the game asks for, is 39 levels. Lower prices are the game's own. The player's game
 * works out the same price, so its window shows it with no change of its own, and so does the anvil upgrade of
 * Sophisticated Backpacks, whose anvil is the game's.
 *
 * <p>The game also uses the price of 40 to refuse enchanting several items at once; that stays.
 */
@Mixin(AnvilMenu.class)
abstract class AnvilMenuMixin {
    private static final long cosmiocraft$MOST = 39;

    @ModifyExpressionValue(
            method = "createResult",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/util/Mth;clamp(JJJ)J"))
    private long cosmiocraft$neverTooExpensive(long price) {
        boolean several = ((AnvilMenu) (Object) this).getSlot(AnvilMenu.INPUT_SLOT).getItem().getCount() > 1;
        return several ? price : Math.min(price, cosmiocraft$MOST);
    }
}
