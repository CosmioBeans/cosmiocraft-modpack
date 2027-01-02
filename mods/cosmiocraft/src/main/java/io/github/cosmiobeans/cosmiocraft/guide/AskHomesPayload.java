package io.github.cosmiobeans.cosmiocraft.guide;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The optional {@code cosmiocraft:ask_homes} channel: a player's game asks where the mobs of this world live, when its
 * player first opens the Guide. The server answers with a {@link HomesPayload}.
 */
public record AskHomesPayload() implements CustomPacketPayload {
    public static final Type<AskHomesPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "ask_homes"));
    public static final StreamCodec<ByteBuf, AskHomesPayload> CODEC = StreamCodec.unit(new AskHomesPayload());
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";

    @Override
    public Type<AskHomesPayload> type() {
        return TYPE;
    }
}
