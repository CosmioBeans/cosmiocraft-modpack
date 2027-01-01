package io.github.cosmiobeans.cosmiocraft.client.players;

import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Place;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Told;
import io.github.cosmiobeans.cosmiocraft.players.Players;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.UUID;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * What the server last told of everyone online, for the pause menu's list, the marks on the experience bar and the
 * colors on names, pings and the maps. A server without the pack's mod tells nothing, and nothing has a color then.
 */
public final class OtherPlayers {
    /** The server tells once a second; a place glides from the last one to the new one over that time. */
    private static final long GLIDE_NANOS = 1_000_000_000L;
    /** A player that far from the last place was moved there, by a command or a portal, and doesn't glide. */
    private static final double JUMP = 128;

    /** What was told last, when, and where the player was shown until then. */
    private record Known(Told told, Optional<Vec3> from, long atNanos) {
        Optional<Vec3> position(long now) {
            return told.place().map(place -> from.filter(old -> old.closerThan(place.position(), JUMP))
                    .map(old -> old.lerp(place.position(), Math.min(1, (now - atNanos) / (double) GLIDE_NANOS)))
                    .orElse(place.position()));
        }
    }

    /** Written by the game's main thread; a map asks for a color from others too. */
    private static volatile Map<UUID, Known> known = Map.of();

    private OtherPlayers() {
    }

    public static void register() {
        Players.setTold(OtherPlayers::color);
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingOut event) -> known = Map.of());
    }

    public static void onPlayers(PlayersPayload payload) {
        long now = System.nanoTime();
        Map<UUID, Known> before = known;
        Map<UUID, Known> after = new HashMap<>();
        payload.players().forEach((id, told) -> {
            Known old = before.get(id);
            boolean sameWorld = old != null && old.told().place().map(Place::dimension)
                    .equals(told.place().map(Place::dimension));
            after.put(id, new Known(told, sameWorld ? old.position(now) : Optional.empty(), now));
        });
        known = Map.copyOf(after);
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.level == null) {
            return;
        }
        for (AbstractClientPlayer player : minecraft.level.players()) {
            Known old = before.get(player.getUUID());
            Known told = after.get(player.getUUID());
            if (told != null && (old == null || old.told().color() != told.told().color())) {
                // The name was made before the color was known.
                player.refreshDisplayName();
            }
        }
    }

    public static Optional<Told> told(UUID player) {
        return Optional.ofNullable(known.get(player)).map(Known::told);
    }

    /** A player's color without opacity; empty while the server has told none. */
    public static OptionalInt color(UUID player) {
        Known told = known.get(player);
        return told == null ? OptionalInt.empty() : OptionalInt.of(told.told().color());
    }

    /**
     * Where a player of this world is now: as the game draws one that is near, and as the server told of any other.
     * Empty for one in another world and for one whose place isn't shown.
     */
    public static Optional<Vec3> here(UUID player, float partialTick) {
        Minecraft minecraft = Minecraft.getInstance();
        Known told = known.get(player);
        if (told == null || minecraft.level == null
                || told.told().place().filter(place -> place.dimension() == minecraft.level.dimension()).isEmpty()) {
            return Optional.empty();
        }
        Entity near = minecraft.level.getPlayerByUUID(player);
        return near != null ? Optional.of(near.getPosition(partialTick)) : told.position(System.nanoTime());
    }

    /** The place of everyone but the player of this game, in any world; those whose place isn't shown are left out. */
    public static Map<UUID, Place> places() {
        Minecraft minecraft = Minecraft.getInstance();
        long now = System.nanoTime();
        Map<UUID, Place> places = new HashMap<>();
        known.forEach((id, player) -> {
            if (minecraft.player == null || !id.equals(minecraft.player.getUUID())) {
                player.told().place().ifPresent(place -> places.put(id, new Place(place.dimension(),
                        here(id, 1).or(() -> player.position(now)).orElse(place.position()))));
            }
        });
        return places;
    }

    /** Everyone told of. */
    static Iterable<UUID> everyone() {
        return known.keySet();
    }
}
