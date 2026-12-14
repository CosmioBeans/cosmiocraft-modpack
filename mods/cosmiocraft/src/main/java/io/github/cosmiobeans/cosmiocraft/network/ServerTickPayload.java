package io.github.cosmiobeans.cosmiocraft.network;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The optional {@code cosmiocraft:server_tick} channel: every 5 s the server sends each player whose game has the
 * channel its tick times over the last 100 ticks, so the session file can tell server lag from the computer's. The
 * channel's version never changes (NeoForge refuses differing versions even on optional channels); new fields go
 * into the compound tag.
 */
public record ServerTickPayload(CompoundTag data) implements CustomPacketPayload {
    public static final Type<ServerTickPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "server_tick"));
    public static final StreamCodec<ByteBuf, ServerTickPayload> CODEC = ByteBufCodecs.COMPOUND_TAG.map(ServerTickPayload::new, ServerTickPayload::data);
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";

    public static ServerTickPayload of(double averageMs, double worstMs) {
        CompoundTag tag = new CompoundTag();
        tag.putFloat("average_ms", (float) averageMs);
        tag.putFloat("worst_ms", (float) worstMs);
        return new ServerTickPayload(tag);
    }

    /** The average milliseconds per tick over the last 100 ticks. */
    public double averageMs() {
        return data.getFloat("average_ms");
    }

    /** The longest of the last 100 ticks, in milliseconds. */
    public double worstMs() {
        return data.getFloat("worst_ms");
    }

    @Override
    public Type<ServerTickPayload> type() {
        return TYPE;
    }
}
