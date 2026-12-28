package io.github.cosmiobeans.cosmiocraft.client.mixin;

import net.minecraft.client.gui.screens.ReceivingLevelScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * A player's game only: why the game shows "Loading terrain", a Nether portal, an End portal or anything else. The
 * pack's form of that screen leaves the two portals their own pictures.
 */
@Mixin(ReceivingLevelScreen.class)
public interface ReceivingLevelScreenAccessor {
    @Accessor("reason")
    ReceivingLevelScreen.Reason cosmiocraft$reason();
}
