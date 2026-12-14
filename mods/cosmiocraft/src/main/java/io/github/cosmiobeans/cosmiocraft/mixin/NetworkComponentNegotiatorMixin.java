package io.github.cosmiobeans.cosmiocraft.mixin;

import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackFingerprint;
import java.util.Optional;
import net.neoforged.neoforge.network.negotiation.NegotiableNetworkComponent;
import net.neoforged.neoforge.network.negotiation.NetworkComponentNegotiator;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Runs where NeoForge negotiates channels: on the server (and in a game that hosts a world). NeoForge compares channel
 * versions exactly. For {@code cosmiocraft:pack} that stays so when both sides' fingerprints come from the same
 * source; when one side has the pack's release data and the other doesn't, the strings can't be compared, and the
 * join goes ahead without this check (NeoForge's own checks still run).
 */
@Mixin(NetworkComponentNegotiator.class)
abstract class NetworkComponentNegotiatorMixin {
    @Inject(method = "validateComponent", at = @At("HEAD"), cancellable = true)
    private static void cosmiocraft$acceptFingerprintsFromDifferentSources(NegotiableNetworkComponent left,
            NegotiableNetworkComponent right, String requestingSide,
            CallbackInfoReturnable<Optional<NetworkComponentNegotiator.ComponentNegotiationResult>> result) {
        if (PackPayload.TYPE.id().equals(left.id()) && PackPayload.TYPE.id().equals(right.id())
                && PackFingerprint.fromDifferentSources(left.version(), right.version())) {
            result.setReturnValue(Optional.empty());
        }
    }
}
