package io.github.cosmiobeans.cosmiocraft.client.mixin;

import javax.annotation.Nullable;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.MusicManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * A player's game only: the song the game's music player holds and how long it waits for its next one, which the
 * music buttons of the pause menu read and set.
 */
@Mixin(MusicManager.class)
public interface MusicManagerAccessor {
    @Accessor("currentMusic")
    @Nullable
    SoundInstance cosmiocraft$currentMusic();

    @Accessor("currentMusic")
    void cosmiocraft$setCurrentMusic(@Nullable SoundInstance music);

    @Accessor("nextSongDelay")
    void cosmiocraft$setNextSongDelay(int ticks);
}
