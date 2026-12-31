package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import io.github.cosmiobeans.cosmiocraft.enchanting.EnchantmentCaps;
import net.minecraft.core.Holder;
import net.minecraft.world.item.enchantment.Enchantment;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/**
 * The Blaze Forger of Create: Enchantment Industry (2.5.5), Create's anvil, goes by the pack's highest levels
 * ({@link EnchantmentCaps}) as the anvil does. On its own it stops at the enchantment's own highest level: it would
 * put an Efficiency VIII book on a tool as Efficiency V, and take Efficiency VIII off a tool as Efficiency V, with the
 * three levels lost.
 *
 * <p>This applies only when that mod is loaded.
 */
@Pseudo
@Mixin(targets = "plus.dragons.createenchantmentindustry.common.processing.forger.BlazeForgerInventory")
abstract class BlazeForgerMixin {
    @WrapOperation(
            method = "applyEnchantments",
            at = @At(value = "INVOKE", target = "Lplus/dragons/createenchantmentindustry/common/processing/enchanter/"
                    + "CEIEnchantmentHelper;maxLevel(Lnet/minecraft/core/Holder;)I"),
            require = 0)
    private int cosmiocraft$upToTheCap(Holder<Enchantment> enchantment, Operation<Integer> own) {
        return Math.max(own.call(enchantment), EnchantmentCaps.cap(enchantment));
    }

    /** Taking an enchantment off never makes it weaker. */
    @WrapOperation(
            method = "getExtractLevel",
            at = @At(value = "INVOKE", target = "Lplus/dragons/createenchantmentindustry/common/processing/enchanter/"
                    + "CEIEnchantmentHelper;maxLevel(Lnet/minecraft/core/Holder;)I"),
            require = 0)
    private int cosmiocraft$allOfIt(Holder<Enchantment> enchantment, Operation<Integer> own) {
        return Enchantment.MAX_LEVEL;
    }
}
