package io.github.cosmiobeans.cosmiocraft.sorting;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerContainerEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;

/**
 * Which open windows belong to the item in the player's hand, such as a filter's, an album's or a backpack's. That item
 * keeps its place in the hotbar while its window is open: the window writes into it, or closes once the hand holds
 * something else. A window is the hand's when it opens in the very tick in which the player used the item in the main
 * hand. Server thread only.
 */
public final class HeldWindows {
    /** The place in the hotbar of the item used last, and the tick of that use. */
    private record Use(int place, int tick) {
    }

    private record Held(AbstractContainerMenu window, int place) {
    }

    private static final Map<UUID, Use> USES = new HashMap<>();
    private static final Map<UUID, Held> WINDOWS = new HashMap<>();

    private HeldWindows() {
    }

    public static void register() {
        // Early, before a mod that opens its window in this event itself.
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, PlayerInteractEvent.RightClickItem.class, event -> {
            if (event.getEntity() instanceof ServerPlayer player && event.getHand() == InteractionHand.MAIN_HAND) {
                USES.put(player.getUUID(), new Use(player.getInventory().selected, player.server.getTickCount()));
            }
        });
        NeoForge.EVENT_BUS.addListener(PlayerContainerEvent.Open.class, event -> {
            if (event.getEntity() instanceof ServerPlayer player) {
                Use use = USES.remove(player.getUUID());
                if (use != null && use.tick() == player.server.getTickCount()) {
                    WINDOWS.put(player.getUUID(), new Held(event.getContainer(), use.place()));
                } else {
                    WINDOWS.remove(player.getUUID());
                }
            }
        });
        NeoForge.EVENT_BUS.addListener(PlayerEvent.PlayerLoggedOutEvent.class, event -> {
            USES.remove(event.getEntity().getUUID());
            WINDOWS.remove(event.getEntity().getUUID());
        });
    }

    /** The place in the hotbar of the item this window was opened from, or -1 for any other window. */
    static int place(ServerPlayer player, AbstractContainerMenu window) {
        Held held = WINDOWS.get(player.getUUID());
        return held != null && held.window() == window ? held.place() : -1;
    }
}
