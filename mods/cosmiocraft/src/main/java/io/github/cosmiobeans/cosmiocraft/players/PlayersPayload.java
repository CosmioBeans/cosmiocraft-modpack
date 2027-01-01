package io.github.cosmiobeans.cosmiocraft.players;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.netty.buffer.ByteBuf;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/**
 * The optional {@code cosmiocraft:players} channel: once a second the server tells each player whose game has the
 * channel of everyone online: the color, the health and, where it may be shown ({@link Players#shown}), the place. The
 * channel's version never changes (NeoForge refuses differing versions even on optional channels); new fields go into
 * the compound tags.
 */
public record PlayersPayload(CompoundTag data) implements CustomPacketPayload {
    public static final Type<PlayersPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "players"));
    public static final StreamCodec<ByteBuf, PlayersPayload> CODEC = ByteBufCodecs.COMPOUND_TAG.map(PlayersPayload::new, PlayersPayload::data);
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";

    /** Where a player is. */
    public record Place(ResourceKey<Level> dimension, Vec3 position) {
    }

    /** What the server tells of a player; the place is empty where it isn't shown. */
    public record Told(int color, float health, float mostHealth, Optional<Place> place) {
    }

    public static PlayersPayload of(Map<UUID, Told> players) {
        ListTag list = new ListTag();
        players.forEach((id, told) -> {
            CompoundTag tag = new CompoundTag();
            tag.putUUID("id", id);
            tag.putInt("color", told.color());
            tag.putFloat("health", told.health());
            tag.putFloat("most_health", told.mostHealth());
            told.place().ifPresent(place -> {
                tag.putString("dimension", place.dimension().location().toString());
                tag.putDouble("x", place.position().x);
                tag.putDouble("y", place.position().y);
                tag.putDouble("z", place.position().z);
            });
            list.add(tag);
        });
        CompoundTag data = new CompoundTag();
        data.put("players", list);
        return new PlayersPayload(data);
    }

    /** Everyone the message tells of. An entry that can't be read is left out. */
    public Map<UUID, Told> players() {
        Map<UUID, Told> players = new HashMap<>();
        for (Tag entry : data.getList("players", Tag.TAG_COMPOUND)) {
            CompoundTag tag = (CompoundTag) entry;
            if (!tag.hasUUID("id")) {
                continue;
            }
            ResourceLocation dimension = tag.contains("dimension") ? ResourceLocation.tryParse(tag.getString("dimension")) : null;
            Optional<Place> place = dimension == null ? Optional.empty()
                    : Optional.of(new Place(ResourceKey.create(Registries.DIMENSION, dimension),
                            new Vec3(tag.getDouble("x"), tag.getDouble("y"), tag.getDouble("z"))));
            players.put(tag.getUUID("id"), new Told(tag.getInt("color") & 0xFFFFFF, tag.getFloat("health"),
                    tag.getFloat("most_health"), place));
        }
        return players;
    }

    @Override
    public Type<PlayersPayload> type() {
        return TYPE;
    }
}
