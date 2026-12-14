package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import net.neoforged.neoforge.common.CommonHooks;
import net.neoforged.neoforge.common.ModConfigSpec;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only. Leaving a world unloads the server settings while the game still draws a few frames of it.
 * NeoForge's ladder check reads the server setting {@code fullBoundingBoxLadders}, and a mod that asks whether a
 * player is climbing during those frames (LR Tactical's idle animations ask for every player, every frame) stops the
 * game with "Cannot get config value before config is loaded". While the server settings are unloaded, this answers
 * with the setting's default. Once they are loaded, the setting's own value is read as before.
 */
@Mixin(CommonHooks.class)
abstract class CommonHooksMixin {
    @WrapOperation(
            method = "isLivingOnLadder",
            at = @At(value = "INVOKE",
                    target = "Lnet/neoforged/neoforge/common/ModConfigSpec$BooleanValue;get()Ljava/lang/Object;"))
    private static Object cosmiocraft$defaultWhileUnloaded(ModConfigSpec.BooleanValue value, Operation<Object> original) {
        try {
            return original.call(value);
        } catch (IllegalStateException e) {
            // The only state check in a setting's get() is that its file is loaded.
            return value.getDefault();
        }
    }
}
