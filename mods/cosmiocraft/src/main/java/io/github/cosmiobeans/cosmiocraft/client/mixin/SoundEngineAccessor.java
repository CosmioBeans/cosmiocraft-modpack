package io.github.cosmiobeans.cosmiocraft.client.mixin;

import java.util.Map;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;
import net.minecraft.client.sounds.SoundEngine;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * A player's game only: the sounds that play now, each with the channel it plays on. The pause menu's music buttons
 * find the music among them, and take the music's channels out of the pause the game puts every sound in. A sound mod
 * may change the map on a thread of its own, so it is read with the map itself as the lock.
 */
@Mixin(SoundEngine.class)
public interface SoundEngineAccessor {
    @Accessor("instanceToChannel")
    Map<SoundInstance, ChannelAccess.ChannelHandle> cosmiocraft$channels();

    /** Whether the sound engine runs. */
    @Accessor("loaded")
    boolean cosmiocraft$loaded();
}
