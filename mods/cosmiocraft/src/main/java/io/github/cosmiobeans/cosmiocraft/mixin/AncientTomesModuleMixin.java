package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.sugar.Local;
import io.github.cosmiobeans.cosmiocraft.enchanting.EnchantmentCaps;
import net.minecraft.core.Holder;
import net.minecraft.world.item.enchantment.Enchantment;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/**
 * Quark's ancient tomes at an anvil (Quark 4.1-490). An ancient tome raises an enchantment by one level, up to one
 * level above the enchantment's own highest; here up to the cap of {@link EnchantmentCaps}, like the anvil.
 *
 * <p>Quark also does the anvil's work itself for every item with an enchantment above its own highest level: it keeps
 * the higher level of the two, never makes the next one, doesn't repair the item, and puts any enchantment of a book on
 * any item. The first two highest levels its method reads are the ones it looks for such items with. Here it finds
 * none, and the anvil does its own work. This applies only when Quark is loaded.
 */
@Pseudo
@Mixin(targets = "org.violetmoon.quark.content.tools.module.AncientTomesModule")
abstract class AncientTomesModuleMixin {
    @ModifyExpressionValue(
            method = "onAnvilUpdate",
            at = {
                @At(value = "INVOKE",
                        target = "Lnet/minecraft/world/item/enchantment/Enchantment;getMaxLevel()I", ordinal = 0),
                @At(value = "INVOKE",
                        target = "Lnet/minecraft/world/item/enchantment/Enchantment;getMaxLevel()I", ordinal = 1)},
            require = 0)
    private int cosmiocraft$anvilsOwnWork(int own) {
        return Integer.MAX_VALUE;
    }

    @ModifyExpressionValue(
            method = "onAnvilUpdate",
            at = @At(value = "FIELD", target = "Lorg/violetmoon/quark/content/tools/module/AncientTomesModule;"
                    + "maxLimitBreakLevels:I"),
            require = 0)
    private int cosmiocraft$upToTheCap(int above, @Local Holder<Enchantment> tome) {
        return Math.max(above, EnchantmentCaps.cap(tome) - tome.value().getMaxLevel());
    }
}
