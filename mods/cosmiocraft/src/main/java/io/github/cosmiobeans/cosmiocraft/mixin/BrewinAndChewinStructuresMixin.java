package io.github.cosmiobeans.cosmiocraft.mixin;

import com.mojang.serialization.Dynamic;
import net.minecraft.util.datafix.DataFixTypes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Brewin' and Chewin' (4.5.0) runs its own data fixer after each of the game's data upgrades, from the Brewin' and
 * Chewin' version stored in the data (0 when there is none) to its current one. Structure files from mods never store
 * that version, so the game runs that whole fixer over every structure it loads for the first time after a start:
 * a large share of the work and memory churn when new structures generate, about 15% of the time spent generating
 * Mars. Its fixes rename two of its own items and recipes from 2024, which no other mod's structure contains, so
 * structures skip it. Everything else it upgrades (worlds, players) still goes through it. It applies only when
 * Brewin' and Chewin' is loaded.
 */
@Pseudo
@Mixin(targets = "umpaz.brewinandchewin.common.utility.dfu.BnCDataFixer")
abstract class BrewinAndChewinStructuresMixin {
    @Inject(method = "updateWithFixers", at = @At("HEAD"), cancellable = true, require = 0)
    private void cosmiocraft$skipStructures(DataFixTypes type, Dynamic<?> data, CallbackInfoReturnable<Dynamic<?>> answer) {
        if (type == DataFixTypes.STRUCTURE) {
            answer.setReturnValue(data);
        }
    }
}
