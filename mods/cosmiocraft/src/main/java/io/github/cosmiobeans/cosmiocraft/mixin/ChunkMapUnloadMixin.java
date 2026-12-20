package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Share;
import com.llamalad7.mixinextras.sugar.ref.LocalIntRef;
import java.util.Queue;
import net.minecraft.server.level.ChunkMap;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A world that never finishes closing ("Saving world", or a server that doesn't stop). The game works through its
 * queue of chunks to unload for as long as the tick has time left. A chunk still being generated goes straight back
 * into that queue, and while a world closes a tick has no time limit, so the game takes the same chunk out again
 * without end. The chunk can't finish either: its last step runs on the server thread, after the tick.
 *
 * <p>This ends the round after as many entries as the queue held at its start. What goes back waits for the next tick,
 * and the server finishes the chunks in between. In normal play, the rest of a tick is no longer spent on it.
 */
@Mixin(ChunkMap.class)
abstract class ChunkMapUnloadMixin {
    @ModifyExpressionValue(method = "processUnloads", at = @At(value = "INVOKE", target = "Ljava/util/Queue;size()I"))
    private int cosmiocraft$countRound(int size, @Share("left") LocalIntRef left) {
        left.set(size);
        return size;
    }

    @WrapOperation(method = "processUnloads", at = @At(value = "INVOKE", target = "Ljava/util/Queue;poll()Ljava/lang/Object;"))
    private Object cosmiocraft$oneRound(Queue<?> queue, Operation<Object> poll, @Share("left") LocalIntRef left) {
        int remaining = left.get();
        if (remaining <= 0) {
            return null;
        }
        left.set(remaining - 1);
        return poll.call(queue);
    }
}
