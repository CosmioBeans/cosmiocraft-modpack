package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.music.MusicPlayer;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: in a world of one's own the game pauses every sound as the pause menu opens. Right after,
 * {@link MusicPlayer} lets the music go on, so that it plays under the pause menu as it does on a server and the
 * menu's music buttons are heard.
 */
@Mixin(Minecraft.class)
abstract class PauseMusicMixin {
    @Inject(method = "pauseGame",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/client/sounds/SoundManager;pause()V", shift = At.Shift.AFTER))
    private void cosmiocraft$musicGoesOn(boolean pauseOnly, CallbackInfo info) {
        MusicPlayer.pausedForMenu();
    }
}
