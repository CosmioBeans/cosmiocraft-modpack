package io.github.cosmiobeans.cosmiocraft.enchanting;

import net.minecraft.world.entity.player.Player;

/** The way from a grindstone's result slot to its menu, both of them the game's ({@code GrindstoneMenuMixin}). */
public interface BookTaken {
    /**
     * The result has been taken. Returns true when it was a book with an item's enchantments, and the item and the
     * books have been changed for it; false leaves the work to the game.
     */
    boolean cosmiocraft$bookTaken(Player player);
}
