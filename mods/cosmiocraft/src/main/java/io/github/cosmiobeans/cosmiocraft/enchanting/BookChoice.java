package io.github.cosmiobeans.cosmiocraft.enchanting;

import net.minecraft.core.Holder;
import net.minecraft.world.item.enchantment.Enchantment;

/**
 * A grindstone's choice of the enchantments that go into the book ({@link BookTransfer}). Every grindstone menu has it
 * ({@code GrindstoneMenuMixin}). It starts with all of them each time another item is put in, and what stays on an
 * item after a book was taken stays until it is chosen.
 *
 * <p>The window changes the choice through the game's own message for a button in a menu, as an enchanting table's
 * rows do: the button's number is the enchantment's in the server's list, or {@link #ALL}.
 */
public interface BookChoice {
    /** The button that chooses every enchantment, or none when all of them are chosen. */
    int ALL = -1;

    /** Whether an enchantment of the item is chosen for the book. */
    boolean cosmiocraft$goes(Holder<Enchantment> enchantment);

    /** Which of the two items gives its enchantments to the other, a plain book: 0, 1, or -1 for neither. */
    int cosmiocraft$giver();
}
