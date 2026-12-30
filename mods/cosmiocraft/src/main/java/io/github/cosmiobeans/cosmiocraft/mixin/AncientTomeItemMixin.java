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
 * The text of Quark's ancient tome names the highest level the tome raises its enchantment to: the cap of
 * {@link EnchantmentCaps}, by which {@link AncientTomesModuleMixin} goes.
 */
@Pseudo
@Mixin(targets = "org.violetmoon.quark.content.tools.item.AncientTomeItem")
abstract class AncientTomeItemMixin {
    @ModifyExpressionValue(
            method = "getFullTooltipText",
            at = @At(value = "FIELD", target = "Lorg/violetmoon/quark/content/tools/module/AncientTomesModule;"
                    + "maxLimitBreakLevels:I"),
            require = 0)
    private static int cosmiocraft$upToTheCap(int above, @Local(argsOnly = true) Holder<Enchantment> tome) {
        return Math.max(above, EnchantmentCaps.cap(tome) - tome.value().getMaxLevel());
    }
}
