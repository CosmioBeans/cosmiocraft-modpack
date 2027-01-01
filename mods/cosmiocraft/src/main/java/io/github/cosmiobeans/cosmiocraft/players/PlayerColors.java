package io.github.cosmiobeans.cosmiocraft.players;

import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.Tag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.util.datafix.DataFixTypes;
import net.minecraft.world.level.saveddata.SavedData;

/**
 * The color that stands for each player: of the name over the head, in the chat and in the player list, and of the
 * player's pings, dot on the map and mark on the experience bar. The world keeps them, in
 * {@code data/cosmiocraft_player_colors.dat}: a player gets one at the first join, the one of {@link #COLORS} that the
 * fewest have, and keeps it until the player picks the next ({@link #next}).
 */
public final class PlayerColors extends SavedData {
    static final String FILE = "cosmiocraft_player_colors";
    /**
     * In the order they are given out. Every one is light enough to read on the menus' dark ground, and none is the
     * map's color of another kind (client/map/MapColors): the red of monsters, the green of animals, the light purple
     * of pets, the aqua of items, and white, which was every player's.
     */
    private static final int[] COLORS = {
        0x4FA8FF, // blue
        0xFF9F2E, // orange
        0xFF6FC1, // pink
        0xFFE14D, // yellow
        0xA58BFF, // violet
        0xB9EB3A, // lime
        0x35D6B5, // turquoise
        0xFF8A73, // coral
        0xDDA96B, // tan
        0xB3D4FF, // pale blue
        0xA8A032, // olive
        0xA9C48F, // sage
    };

    private final Map<UUID, Integer> given = new HashMap<>();

    PlayerColors() {
    }

    /** The colors of a server's world. */
    public static PlayerColors of(MinecraftServer server) {
        return server.overworld().getDataStorage()
                .computeIfAbsent(new Factory<>(PlayerColors::new, PlayerColors::load, DataFixTypes.LEVEL), FILE);
    }

    static PlayerColors load(CompoundTag tag, HolderLookup.Provider registries) {
        PlayerColors colors = new PlayerColors();
        CompoundTag players = tag.getCompound("players");
        for (String id : players.getAllKeys()) {
            if (players.contains(id, Tag.TAG_ANY_NUMERIC)) {
                try {
                    colors.given.put(UUID.fromString(id), players.getInt(id) & 0xFFFFFF);
                } catch (IllegalArgumentException e) {
                    // Not a player's id: an edited file. That player gets a color anew.
                }
            }
        }
        return colors;
    }

    @Override
    public CompoundTag save(CompoundTag tag, HolderLookup.Provider registries) {
        CompoundTag players = new CompoundTag();
        given.forEach((id, color) -> players.putInt(id.toString(), color));
        tag.put("players", players);
        return tag;
    }

    /** A player's color, given now to one without. */
    public int color(UUID player) {
        Integer color = given.get(player);
        if (color == null) {
            color = pick(given.values(), 0);
            given.put(player, color);
            setDirty();
        }
        return color;
    }

    /**
     * Gives a player the next color of the list that the fewest others have, and returns it. While the world knows few
     * players, everyone counts, so that nobody takes the color of a friend who is away. With more than half the list
     * given out only those {@code online} count: the color of someone who is long gone is free to take.
     */
    public int next(UUID player, Collection<UUID> online) {
        int old = color(player);
        Collection<UUID> others = given.size() <= COLORS.length / 2 ? given.keySet() : online;
        List<Integer> taken = others.stream().filter(other -> !other.equals(player)).map(given::get)
                .filter(Objects::nonNull).toList();
        int at = 0;
        while (at < COLORS.length && COLORS[at] != old) {
            at++;
        }
        int color = pick(taken, at + 1);
        // The only color that the fewest have may be the old one: then the next in the list.
        if (color == old) {
            color = COLORS[(at + 1) % COLORS.length];
        }
        given.put(player, color);
        setDirty();
        return color;
    }

    /** The color that the fewest have, the first such from {@code start} on, around the list. */
    static int pick(Collection<Integer> taken, int start) {
        int best = COLORS[Math.floorMod(start, COLORS.length)];
        long fewest = Long.MAX_VALUE;
        for (int step = 0; step < COLORS.length; step++) {
            int color = COLORS[Math.floorMod(start + step, COLORS.length)];
            long count = taken.stream().filter(other -> other == color).count();
            if (count < fewest) {
                best = color;
                fewest = count;
            }
        }
        return best;
    }

    /** A copy of the list, for the tests. */
    static int[] colors() {
        return Arrays.copyOf(COLORS, COLORS.length);
    }
}
