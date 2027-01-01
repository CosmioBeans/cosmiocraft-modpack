package io.github.cosmiobeans.cosmiocraft.players;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import java.util.UUID;
import net.minecraft.core.UUIDUtil;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;

/**
 * The optional {@code cosmiocraft:player_action} channel, from a player's game to the server: a button of the pause
 * menu's list of players was pressed, {@link #PING} for the player {@code target} or {@link #COLOR} for one's own
 * color. The channel's version never changes (NeoForge refuses differing versions even on optional channels); a server
 * does nothing for an action it doesn't know.
 */
public record PlayerActionPayload(int action, UUID target) implements CustomPacketPayload {
    public static final Type<PlayerActionPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "player_action"));
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";
    /** The target hears a sound and reads who pinged. */
    public static final int PING = 0;
    /** The sender's own color becomes the next one. */
    public static final int COLOR = 1;
    public static final StreamCodec<ByteBuf, PlayerActionPayload> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, PlayerActionPayload::action,
            UUIDUtil.STREAM_CODEC, PlayerActionPayload::target,
            PlayerActionPayload::new);

    @Override
    public Type<PlayerActionPayload> type() {
        return TYPE;
    }
}
