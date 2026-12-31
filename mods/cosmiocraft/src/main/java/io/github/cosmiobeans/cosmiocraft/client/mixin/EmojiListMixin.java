package io.github.cosmiobeans.cosmiocraft.client.mixin;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Emojiful (5.2.5) fills its list of emoji on a thread of its own while the game loads, one emoji at a time as its file
 * arrives from the internet, and goes through the same list for every text the game measures. A text measured in
 * between, such as one of the loading screen's, ended the game with a {@code ConcurrentModificationException}. A list
 * that can be read while it grows takes its place: a text measured too early has the emoji there are, and Emojiful
 * drops what it kept of such texts once the list is full.
 */
@Pseudo
@Mixin(targets = "com.hrznstudio.emojiful.Constants", remap = false)
abstract class EmojiListMixin {
    @Shadow
    @Final
    @Mutable
    public static List<Object> EMOJI_LIST;

    @Inject(method = "<clinit>", at = @At("TAIL"))
    private static void cosmiocraft$readableWhileItGrows(CallbackInfo callback) {
        EMOJI_LIST = new CopyOnWriteArrayList<>(EMOJI_LIST);
    }
}
