package io.github.cosmiobeans.cosmiocraft.network;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import java.util.Optional;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The {@code cosmiocraft:pack} channel's one message: the server tells a player's game about itself as the player
 * joins. The channel is required, and its version is the server's pack fingerprint ({@code PackFingerprint}), so
 * NeoForge refuses a join when the mods both sides need differ. The message is a compound tag, so later versions can
 * add fields without changing the channel.
 */
public record PackPayload(CompoundTag data) implements CustomPacketPayload {
    public static final Type<PackPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "pack"));
    public static final StreamCodec<ByteBuf, PackPayload> CODEC = ByteBufCodecs.COMPOUND_TAG.map(PackPayload::new, PackPayload::data);

    /**
     * @param pack      the server's pack version, empty when it doesn't know
     * @param voicePort the UDP port of the server's voice chat, or -1 without Simple Voice Chat
     */
    public static PackPayload of(Optional<String> pack, String fingerprint, int voicePort) {
        CompoundTag tag = new CompoundTag();
        pack.ifPresent(p -> tag.putString("pack", p));
        tag.putString("fingerprint", fingerprint);
        tag.putInt("voice_port", voicePort);
        return new PackPayload(tag);
    }

    public Optional<String> pack() {
        return data.contains("pack") ? Optional.of(data.getString("pack")) : Optional.empty();
    }

    public String fingerprint() {
        return data.getString("fingerprint");
    }

    public int voicePort() {
        return data.contains("voice_port") ? data.getInt("voice_port") : -1;
    }

    @Override
    public Type<PackPayload> type() {
        return TYPE;
    }
}
