package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import org.slf4j.Logger;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/**
 * Northstar Structures' search for places to spawn its Luna Warms (Northstar Structures 1.1.0). It logs a line every
 * 10 seconds for as long as the world runs, "Luna Warm anchor scan skipped" while the Moon is empty and the search's
 * figures while a player is there: more than 8,000 lines a day, with no setting for it. This leaves both lines out;
 * the search itself is untouched. It applies only when the mod is loaded, and leaves a later version without this
 * method or these lines as it is.
 */
@Pseudo
@Mixin(targets = "com.northstar_structures.NorthstarStructures")
abstract class NorthstarStructuresLogMixin {
    @WrapOperation(method = "spawnLunaWarmAtNearbyAnchors", require = 0,
            at = @At(value = "INVOKE",
                    target = "Lorg/slf4j/Logger;info(Ljava/lang/String;Ljava/lang/Object;Ljava/lang/Object;)V"))
    private static void cosmiocraft$quietSkipped(Logger logger, String text, Object dimension, Object time,
            Operation<Void> original) {
    }

    @WrapOperation(method = "spawnLunaWarmAtNearbyAnchors", require = 0,
            at = @At(value = "INVOKE",
                    target = "Lorg/slf4j/Logger;info(Ljava/lang/String;[Ljava/lang/Object;)V"))
    private static void cosmiocraft$quietSearch(Logger logger, String text, Object[] figures,
            Operation<Void> original) {
    }
}
