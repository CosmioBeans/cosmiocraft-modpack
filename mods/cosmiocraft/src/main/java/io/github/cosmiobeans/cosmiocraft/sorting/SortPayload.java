package io.github.cosmiobeans.cosmiocraft.sorting;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The optional {@code cosmiocraft:sort} channel, from a player's game to the server: the key Sort Inventory was
 * pressed. {@code container} is the number of the open window, and {@code slot} a slot of the inventory to sort, or
 * {@link #OWN} or {@link #HOTBAR} for the player's own. The channel's version never changes (NeoForge refuses differing
 * versions even on optional channels).
 */
public record SortPayload(int container, int slot) implements CustomPacketPayload {
    public static final Type<SortPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "sort"));
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";
    /** In place of a slot: the three rows of the player's own inventory. */
    public static final int OWN = -1;
    /** In place of a slot: the player's hotbar. A server with the mod before 0.2.32 sorts nothing for it. */
    public static final int HOTBAR = -2;
    public static final StreamCodec<ByteBuf, SortPayload> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, SortPayload::container,
            ByteBufCodecs.VAR_INT, SortPayload::slot,
            SortPayload::new);

    @Override
    public Type<SortPayload> type() {
        return TYPE;
    }
}
