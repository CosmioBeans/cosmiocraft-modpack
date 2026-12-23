package io.github.cosmiobeans.cosmiocraft.mixin;

import io.github.cosmiobeans.cosmiocraft.advancement.RecipeAdvancements;
import net.minecraft.server.PlayerAdvancements;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * A player's advancement file, between the game parsing its text and reading its entries: the entries of
 * advancements that are not loaded are taken out here ({@link RecipeAdvancements}). Reading the entries is the slow
 * step, and without this the game would read each of them once more and log a warning for every one.
 */
@Mixin(PlayerAdvancements.class)
abstract class PlayerAdvancementsMixin {
    @ModifyArg(method = "load", index = 1, at = @At(value = "INVOKE",
            target = "Lcom/mojang/serialization/Codec;parse(Lcom/mojang/serialization/DynamicOps;Ljava/lang/Object;)Lcom/mojang/serialization/DataResult;"))
    private Object cosmiocraft$withoutLeftOut(Object file) {
        return RecipeAdvancements.trimmed(file);
    }
}
