package io.github.cosmiobeans.cosmiocraft.client.session;

import java.util.List;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.protocol.game.ServerboundClientCommandPacket;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.stats.Stats;
import net.minecraft.stats.StatsCounter;
import net.minecraft.world.level.block.Block;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * What the player did since joining, for the pause menu: the way gone, the blocks mined, the mobs defeated and the
 * deaths. The numbers are the game's own statistics, which the server keeps and sends when asked: all of them at the
 * first asking after a join, the changed ones after that. The mod asks at the join, which gives the numbers the
 * session starts from, and each time the pause menu opens; the answer comes a moment later
 * ({@code StatsArrivedMixin}), so the menu may show the numbers of its last opening for that moment.
 */
public final class SessionNumbers {
    /** The statistics that count a way gone, in centimeters. A fall is no way gone. */
    private static final List<ResourceLocation> WAYS = List.of(Stats.WALK_ONE_CM, Stats.CROUCH_ONE_CM,
            Stats.SPRINT_ONE_CM, Stats.WALK_ON_WATER_ONE_CM, Stats.WALK_UNDER_WATER_ONE_CM, Stats.SWIM_ONE_CM,
            Stats.CLIMB_ONE_CM, Stats.FLY_ONE_CM, Stats.AVIATE_ONE_CM, Stats.BOAT_ONE_CM, Stats.MINECART_ONE_CM,
            Stats.HORSE_ONE_CM, Stats.PIG_ONE_CM, Stats.STRIDER_ONE_CM);

    /** The four numbers, as totals of a player's statistics or as what a session added to them. */
    public record Totals(long centimeters, long mined, long mobs, long deaths) {
        /** What was added since {@code start}; a number that went down, which a reset of the statistics does, is 0. */
        Totals since(Totals start) {
            return new Totals(Math.max(0, centimeters - start.centimeters), Math.max(0, mined - start.mined),
                    Math.max(0, mobs - start.mobs), Math.max(0, deaths - start.deaths));
        }

        /** The way gone in whole meters. */
        public long meters() {
            return centimeters / 100;
        }
    }

    private static Totals start;
    private static Totals now;

    private SessionNumbers() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingIn event) -> {
            start = null;
            now = null;
            event.getPlayer().connection.send(request());
        });
    }

    /** Asks the server for the statistics, where the player is in a world. */
    public static void ask() {
        LocalPlayer player = Minecraft.getInstance().player;
        if (player != null) {
            player.connection.send(request());
        }
    }

    private static ServerboundClientCommandPacket request() {
        return new ServerboundClientCommandPacket(ServerboundClientCommandPacket.Action.REQUEST_STATS);
    }

    /** The server's statistics have come and the game has taken them in. */
    public static void arrived() {
        LocalPlayer player = Minecraft.getInstance().player;
        if (player == null) {
            return;
        }
        now = read(player.getStats());
        if (start == null) {
            start = now;
        }
    }

    /** What the session added so far; empty until the server has answered once. */
    public static Optional<Totals> session() {
        return start == null || now == null ? Optional.empty() : Optional.of(now.since(start));
    }

    private static Totals read(StatsCounter stats) {
        long centimeters = 0;
        for (ResourceLocation way : WAYS) {
            centimeters += stats.getValue(Stats.CUSTOM.get(way));
        }
        long mined = 0;
        for (Block block : BuiltInRegistries.BLOCK) {
            mined += stats.getValue(Stats.BLOCK_MINED, block);
        }
        return new Totals(centimeters, mined, stats.getValue(Stats.CUSTOM.get(Stats.MOB_KILLS)),
                stats.getValue(Stats.CUSTOM.get(Stats.DEATHS)));
    }
}
