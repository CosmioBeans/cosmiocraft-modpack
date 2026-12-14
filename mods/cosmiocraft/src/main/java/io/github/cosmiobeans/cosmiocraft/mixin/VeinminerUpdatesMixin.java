package io.github.cosmiobeans.cosmiocraft.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Coerce;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Veinminer's update checker (Veinminer 2.14.1). The mod starts it at every start, on players' games and on the server,
 * whatever its settings say: it asks api.modrinth.com for the newest version and then downloads that version's jars
 * into config/Veinminer/update/, even when the installed version is the newest. The pack pins every mod's file, so the
 * check answers that the installed version is current, without asking Modrinth, and nothing is downloaded. It applies
 * only when Veinminer is loaded, and leaves a later Veinminer without these methods as it is. The targets carry their
 * whole signatures: a later Veinminer that changes one is left as it is too, where a match by name alone would fail
 * the handler's check and stop the game at start.
 */
@Pseudo
@Mixin(targets = "de.miraculixx.veinminer.UpdateManager")
abstract class VeinminerUpdatesMixin {
    private static final String VERSION_INFO = "de.miraculixx.veinminer.UpdateManager$VersionInfo";
    private static final String MODULE = "de.miraculixx.veinminer.UpdateManager$Module";

    /**
     * The answer Veinminer gives when it can't reach Modrinth, with the installed version as the newest. Veinminer also
     * checks its client module, which the pack doesn't have; that one's version is null, and "unknown" stands in for
     * it, as in Veinminer's own fallback.
     */
    @Inject(method = "checkForUpdates(Lde/miraculixx/veinminer/UpdateManager$Module;Ljava/lang/String;"
            + "Ljava/lang/String;Ljava/lang/String;)Lde/miraculixx/veinminer/UpdateManager$VersionInfo;",
            at = @At("HEAD"), cancellable = true, require = 0)
    private void cosmiocraft$current(@Coerce Object module, String platform, String serverVersion, String installed,
            CallbackInfoReturnable<Object> answer) {
        String version = installed != null ? installed : "unknown";
        try {
            ClassLoader loader = getClass().getClassLoader();
            Class<?> info = Class.forName(VERSION_INFO, false, loader);
            Class<?> moduleType = Class.forName(MODULE, false, loader);
            answer.setReturnValue(info.getConstructor(boolean.class, String.class, String.class, moduleType)
                    .newInstance(false, version, version, module));
        } catch (ReflectiveOperationException | RuntimeException e) {
            // A Veinminer whose record differs: its check runs, and the download below stays off.
        }
    }

    @Inject(method = "update(Lde/miraculixx/veinminer/UpdateManager$Module;"
            + "Lde/miraculixx/veinminer/data/ModrinthFile;Ljava/lang/String;)V",
            at = @At("HEAD"), cancellable = true, require = 0)
    private void cosmiocraft$noDownload(CallbackInfo call) {
        call.cancel();
    }
}
