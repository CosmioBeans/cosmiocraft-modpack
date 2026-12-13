package io.github.cosmiobeans.cosmiocraft.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.Constant;
import org.spongepowered.asm.mixin.injection.ModifyConstant;

/**
 * Northstar's Mars worm nests (Northstar Redux 0.6.6). Each nest feature adds 2 to 7 nests up to 20 blocks from its
 * origin in x and z. A feature may change blocks only up to one chunk beyond its own, so a nest that lands further out
 * is cut at a chunk border and every block the game refuses is logged as an error ("Detected setBlock in a far
 * chunk"): about 350 lines for every 441 chunks of Mars. This keeps those nests within 12 blocks of the origin, where
 * a nest (centered, at most 7 blocks wide) always fits. It applies only when Northstar is loaded, and leaves a later
 * Northstar without these numbers as it is.
 */
@Pseudo
@Mixin(targets = "com.lightning.northstar.world.gen.feature.WormNestFeature")
abstract class NorthstarWormNestMixin {
    @ModifyConstant(method = "place", constant = @Constant(intValue = -20), require = 0)
    private int cosmiocraft$nearerLow(int original) {
        return -12;
    }

    @ModifyConstant(method = "place", constant = @Constant(intValue = 20), require = 0)
    private int cosmiocraft$nearerHigh(int original) {
        return 12;
    }
}
