package io.github.cosmiobeans.cosmiocraft.network;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import java.util.OptionalLong;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The optional {@code cosmiocraft:server_tick} channel: every 5 s the server sends each player whose game has the
 * channel its tick times over the last 100 ticks, so the session file can tell server lag from the computer's. The
 * channel's version never changes (NeoForge refuses differing versions even on optional channels); new fields go
 * into the compound tag. From 0.2.28 it carries the seconds until the server's planned restart and until its next
 * scheduled backup as well, each where the server knows one ({@link Schedule}), for the pause menu.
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

    public static ServerTickPayload of(double averageMs, double worstMs, OptionalLong restartIn, OptionalLong backupIn) {
        ServerTickPayload payload = of(averageMs, worstMs);
        restartIn.ifPresent(seconds -> payload.data.putLong("restart_in_s", seconds));
        backupIn.ifPresent(seconds -> payload.data.putLong("backup_in_s", seconds));
        return payload;
    }

    /** The average milliseconds per tick over the last 100 ticks. */
    public double averageMs() {
        return data.getFloat("average_ms");
    }

    /** The longest of the last 100 ticks, in milliseconds. */
    public double worstMs() {
        return data.getFloat("worst_ms");
    }

    /** The seconds until the server's planned restart, where it has one. */
    public OptionalLong restartInSeconds() {
        return data.contains("restart_in_s") ? OptionalLong.of(data.getLong("restart_in_s")) : OptionalLong.empty();
    }

    /** The seconds until the server's next scheduled backup, where it knows of one. */
    public OptionalLong backupInSeconds() {
        return data.contains("backup_in_s") ? OptionalLong.of(data.getLong("backup_in_s")) : OptionalLong.empty();
    }

    @Override
    public Type<ServerTickPayload> type() {
        return TYPE;
    }
}
