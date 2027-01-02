package io.github.cosmiobeans.cosmiocraft.guide;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The optional {@code cosmiocraft:homes} channel: where each mob of the world lives ({@link MobHomes}), once for every
 * {@link AskHomesPayload}. The channel's version never changes (NeoForge refuses differing versions even on optional
 * channels); new fields go into the compound tag.
 */
public record HomesPayload(CompoundTag data) implements CustomPacketPayload {
    public static final Type<HomesPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "homes"));
    public static final StreamCodec<ByteBuf, HomesPayload> CODEC = ByteBufCodecs.COMPOUND_TAG.map(HomesPayload::new, HomesPayload::data);
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";

    @Override
    public Type<HomesPayload> type() {
        return TYPE;
    }
}
