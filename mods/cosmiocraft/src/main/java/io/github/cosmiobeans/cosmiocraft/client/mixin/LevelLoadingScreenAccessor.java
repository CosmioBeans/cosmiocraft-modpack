package io.github.cosmiobeans.cosmiocraft.client.mixin;

import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.server.level.progress.StoringChunkProgressListener;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * A player's game only: what tells the screen of a world that loads how far the world got, which the pack's form of
 * that screen reads for its bar.
 */
@Mixin(LevelLoadingScreen.class)
public interface LevelLoadingScreenAccessor {
    @Accessor("progressListener")
    StoringChunkProgressListener cosmiocraft$progressListener();
}
