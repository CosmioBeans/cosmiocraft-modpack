package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.keys.VoiceKeys;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Simple Voice Chat's held keys (2.6.22), read by its microphone thread: they count only as {@link VoiceKeys} says.
 * Applies only with Simple Voice Chat, and leaves a later one without these methods as it is.
 */
@Pseudo
@Mixin(targets = "de.maxhenkel.voicechat.voice.client.PTTKeyHandler")
abstract class PushToTalkMixin {
    @Inject(method = "isPTTDown()Z", at = @At("RETURN"), cancellable = true, require = 0)
    private void cosmiocraft$talk(CallbackInfoReturnable<Boolean> down) {
        if (down.getReturnValueZ() && !VoiceKeys.talkCounts()) {
            down.setReturnValue(false);
        }
    }

    @Inject(method = "isWhisperDown()Z", at = @At("RETURN"), cancellable = true, require = 0)
    private void cosmiocraft$whisper(CallbackInfoReturnable<Boolean> down) {
        if (down.getReturnValueZ() && !VoiceKeys.whisperCounts()) {
            down.setReturnValue(false);
        }
    }

    @Inject(method = "isAnyDown()Z", at = @At("RETURN"), cancellable = true, require = 0)
    private void cosmiocraft$any(CallbackInfoReturnable<Boolean> down) {
        if (down.getReturnValueZ() && !VoiceKeys.talkCounts() && !VoiceKeys.whisperCounts()) {
            down.setReturnValue(false);
        }
    }
}
