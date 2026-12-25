package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.menu.LoadingParts;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import net.minecraft.client.resources.language.LanguageManager;
import net.minecraft.server.packs.resources.PreparableReloadListener;
import net.minecraft.server.packs.resources.SimpleReloadInstance;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A reload of the game's resources tells how far each of its parts is, for the loading screen's list
 * ({@link LoadingParts}). The game itself reports one number for the whole reload. Nothing about the reload changes:
 * its parts and the result it makes for each are kept beside it as it is built, and read when the screen is drawn.
 * A reload whose parts include the game's languages is one of the game's resources, not of a world's data, and is
 * handed to the list once it is built. No hook is required, so a game whose reload is built differently loads all
 * the same, with no parts in the list.
 */
@Mixin(SimpleReloadInstance.class)
abstract class SimpleReloadInstanceMixin implements LoadingParts.Watched {
    @Shadow
    @Final
    Set<PreparableReloadListener> preparingListeners;
    @Unique
    private List<PreparableReloadListener> cosmiocraft$listeners;
    @Unique
    private List<CompletableFuture<?>> cosmiocraft$results;

    /** The reload's parts in the game's order, read where the reload fills its own set of the parts still reading. */
    @ModifyArg(method = "<init>", require = 0, at = @At(value = "INVOKE",
            target = "Lcom/google/common/collect/Sets;newHashSet(Ljava/lang/Iterable;)Ljava/util/HashSet;"))
    private Iterable<?> cosmiocraft$kept(Iterable<?> listeners) {
        List<PreparableReloadListener> kept = new ArrayList<>();
        for (Object listener : listeners) {
            if (listener instanceof PreparableReloadListener part) {
                kept.add(part);
            }
        }
        cosmiocraft$listeners = kept;
        return listeners;
    }

    /** The result the reload makes for each part, in the same order. A part is done when its result is. */
    @ModifyArg(method = "<init>", require = 0,
            at = @At(value = "INVOKE", target = "Ljava/util/List;add(Ljava/lang/Object;)Z"))
    private Object cosmiocraft$result(Object result) {
        if (result instanceof CompletableFuture<?> future) {
            if (cosmiocraft$results == null) {
                cosmiocraft$results = new ArrayList<>();
            }
            cosmiocraft$results.add(future);
        }
        return result;
    }

    @Inject(method = "<init>", at = @At("TAIL"), require = 0)
    private void cosmiocraft$built(CallbackInfo info) {
        List<PreparableReloadListener> listeners = cosmiocraft$listeners;
        if (listeners != null && listeners.stream().anyMatch(LanguageManager.class::isInstance)) {
            LoadingParts.watch(this);
        }
    }

    @Override
    public List<LoadingParts.Part> cosmiocraft$parts() {
        List<PreparableReloadListener> listeners = cosmiocraft$listeners;
        List<CompletableFuture<?>> results = cosmiocraft$results;
        if (listeners == null || results == null || listeners.size() != results.size()) {
            return List.of();
        }
        List<LoadingParts.Part> parts = new ArrayList<>(listeners.size());
        for (int i = 0; i < listeners.size(); i++) {
            PreparableReloadListener listener = listeners.get(i);
            parts.add(new LoadingParts.Part(listener.getClass(), preparingListeners.contains(listener),
                    results.get(i).isDone()));
        }
        return parts;
    }
}
