package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.mojang.serialization.Codec;
import io.github.cosmiobeans.cosmiocraft.status.StatusExtras;
import net.minecraft.network.FriendlyByteBuf;
import net.minecraft.network.protocol.status.ClientboundStatusResponsePacket;
import net.minecraft.network.protocol.status.ServerStatus;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only. The game reads a server's status answer into fixed fields and drops the rest, including the
 * {@code "cosmiocraft"} object the CosmioCraft server tools add. This reads the same text a second time, after the
 * game has, and keeps that object for the title screen's server line. The game's own reading is unchanged.
 */
@Mixin(ClientboundStatusResponsePacket.class)
abstract class ClientboundStatusResponsePacketMixin {
    @WrapOperation(
            method = "<init>(Lnet/minecraft/network/FriendlyByteBuf;)V",
            at = @At(value = "INVOKE",
                    target = "Lnet/minecraft/network/FriendlyByteBuf;readJsonWithCodec(Lcom/mojang/serialization/Codec;)Ljava/lang/Object;"))
    private static Object cosmiocraft$keepCosmioCraftObject(FriendlyByteBuf buffer, Codec<?> codec, Operation<Object> original) {
        int start = buffer.readerIndex();
        Object status = original.call(buffer, codec);
        if (status instanceof ServerStatus serverStatus) {
            int end = buffer.readerIndex();
            try {
                buffer.readerIndex(start);
                StatusExtras.capture(serverStatus, buffer.readUtf());
            } catch (RuntimeException e) {
                // The game read it already; a second reading that fails changes nothing.
            } finally {
                buffer.readerIndex(end);
            }
        }
        return status;
    }
}
