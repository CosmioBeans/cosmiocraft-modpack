package io.github.cosmiobeans.cosmiocraft.client.mixin;

import net.minecraft.client.sounds.SoundEngine;
import net.minecraft.client.sounds.SoundManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** A player's game only: the part of the game that plays sounds, for {@link SoundEngineAccessor}. */
@Mixin(SoundManager.class)
public interface SoundManagerAccessor {
    @Accessor("soundEngine")
    SoundEngine cosmiocraft$soundEngine();
}
