package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.sugar.Local;
import io.github.cosmiobeans.cosmiocraft.enchanting.EnchantmentCaps;
import it.unimi.dsi.fastutil.objects.Object2IntMap;
import net.minecraft.core.Holder;
import net.minecraft.world.inventory.AnvilMenu;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.ItemEnchantments;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * Two changes to the anvil. The player's game works out the same result, so its window shows it with no change of its
 * own, and so does the anvil upgrade of Sophisticated Backpacks, whose anvil is the game's.
 *
 * <p>No "Too Expensive!". Every use of an item at an anvil doubles what the next one costs, and from 40 levels on the
 * game refuses the work, so a good tool can't be repaired or enchanted any more after about five uses. Here a price
 * above 39 levels, the most the game asks for, is 39 levels. Lower prices are the game's own. A price that another mod
 * sets for its own work, such as Quark's for an ancient tome, passes through {@code setMaximumCost} and is held to the
 * same. The game also uses the price of 40 to refuse enchanting several items at once; that stays.
 *
 * <p>Higher levels: two items with an enchantment of the same level make the next level, up to
 * {@link EnchantmentCaps}.
 */
@Mixin(AnvilMenu.class)
abstract class AnvilMenuMixin {
    private static final long cosmiocraft$MOST = 39;

    @ModifyExpressionValue(
            method = {"createResult", "setMaximumCost"},
            at = @At(value = "INVOKE", target = "Lnet/minecraft/util/Mth;clamp(JJJ)J"))
    private long cosmiocraft$neverTooExpensive(long price) {
        boolean several = ((AnvilMenu) (Object) this).getSlot(AnvilMenu.INPUT_SLOT).getItem().getCount() > 1;
        return several ? price : Math.min(price, cosmiocraft$MOST);
    }

    /** A level above the cap that either item already has, from another mod's table or a command, is kept. */
    @ModifyExpressionValue(
            method = "createResult",
            at = @At(value = "INVOKE",
                    target = "Lnet/minecraft/world/item/enchantment/Enchantment;getMaxLevel()I"))
    private int cosmiocraft$higherLevels(int own, @Local ItemEnchantments.Mutable left,
            @Local Object2IntMap.Entry<Holder<Enchantment>> right) {
        int had = Math.max(left.getLevel(right.getKey()), right.getIntValue());
        return Math.max(EnchantmentCaps.cap(right.getKey()), had);
    }
}
