package io.github.cosmiobeans.cosmiocraft.mixin;

import io.github.cosmiobeans.cosmiocraft.refusal.RefusalFacts;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.neoforged.neoforge.network.payload.ModdedNetworkSetupFailedPayload;
import net.neoforged.neoforge.network.registration.NetworkRegistry;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * When the server refuses a join because channels don't match, NeoForge sends the player's game the list of failed
 * channels before it disconnects it. This adds one entry, {@code cosmiocraft:server_pack}, with the server's pack
 * version and fingerprint, so the refusal screen can name both versions whatever failed. Every entry NeoForge made
 * stays as it was.
 */
@Mixin(NetworkRegistry.class)
abstract class NetworkRegistryMixin {
    @ModifyArg(
            method = "initializeNeoForgeConnection(Lnet/minecraft/network/protocol/configuration/ServerConfigurationPacketListener;Ljava/util/Map;)V",
            at = @At(value = "INVOKE",
                    target = "Lnet/minecraft/network/protocol/configuration/ServerConfigurationPacketListener;send(Lnet/minecraft/network/protocol/common/custom/CustomPacketPayload;)V"))
    private static CustomPacketPayload cosmiocraft$addServerPack(CustomPacketPayload payload) {
        if (payload instanceof ModdedNetworkSetupFailedPayload failed) {
            return new ModdedNetworkSetupFailedPayload(RefusalFacts.withServerPack(failed.failureReasons()));
        }
        return payload;
    }
}
