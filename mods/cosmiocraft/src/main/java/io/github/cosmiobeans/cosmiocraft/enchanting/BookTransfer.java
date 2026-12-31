package io.github.cosmiobeans.cosmiocraft.enchanting;

import java.util.Set;
import net.minecraft.core.Holder;
import net.minecraft.core.component.DataComponents;
import net.minecraft.tags.EnchantmentTags;
import net.minecraft.world.inventory.AnvilMenu;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.item.enchantment.ItemEnchantments;

/**
 * What a grindstone makes of an enchanted item and a plain book: an enchanted book with the enchantments chosen, each
 * at the level it had, and the item without them. The game itself takes no book there and only burns enchantments off
 * for experience. Nothing is lost here, so no experience is paid out. Curses stay on the item, as they do at the
 * game's grindstone. An enchanted book beside a plain one is split the same way, and is a plain book once it is empty.
 *
 * <p>The class only works on stacks. The menu that uses it is the game's ({@code GrindstoneMenuMixin}), on the server
 * and in the player's game alike, so the window shows a result before the server has answered.
 */
public final class BookTransfer {
    private BookTransfer() {
    }

    /** Whether a stack is the plain book, or a pile of them, that enchantments go into. */
    public static boolean isPlainBook(ItemStack stack) {
        return stack.is(Items.BOOK) && !EnchantmentHelper.hasAnyEnchantments(stack);
    }

    /** Whether a stack is a single item with an enchantment that can leave it. */
    public static boolean canGive(ItemStack stack) {
        return stack.getCount() == 1
                && EnchantmentHelper.getEnchantmentsForCrafting(stack).keySet().stream().anyMatch(BookTransfer::moves);
    }

    /** Whether an enchantment can leave its item: every one but a curse. */
    public static boolean moves(Holder<Enchantment> enchantment) {
        return !enchantment.is(EnchantmentTags.CURSE);
    }

    /** Whether an item is enchanted, and nothing on it can leave it. */
    public static boolean hasOnlyCurses(ItemStack stack) {
        Set<Holder<Enchantment>> enchantments = EnchantmentHelper.getEnchantmentsForCrafting(stack).keySet();
        return !enchantments.isEmpty() && enchantments.stream().noneMatch(BookTransfer::moves);
    }

    /** Which of a grindstone's two items gives its enchantments to the other, a plain book: 0, 1, or -1 for neither. */
    public static int giver(ItemStack first, ItemStack second) {
        if (isPlainBook(second) && canGive(first)) {
            return 0;
        }
        return isPlainBook(first) && canGive(second) ? 1 : -1;
    }

    /**
     * The enchanted book, or nothing when no enchantment is chosen.
     *
     * @param books the plain book or books; one is used, and a name it has goes over to the enchanted one
     * @param staying the enchantments not chosen
     */
    public static ItemStack book(ItemStack giver, ItemStack books, Set<Holder<Enchantment>> staying) {
        ItemEnchantments.Mutable moved = new ItemEnchantments.Mutable(EnchantmentHelper.getEnchantmentsForCrafting(giver));
        moved.removeIf(enchantment -> !moves(enchantment) || staying.contains(enchantment));
        ItemEnchantments stored = moved.toImmutable();
        if (stored.isEmpty()) {
            return ItemStack.EMPTY;
        }
        ItemStack book = books.transmuteCopy(Items.ENCHANTED_BOOK, 1);
        book.set(DataComponents.STORED_ENCHANTMENTS, stored);
        return book;
    }

    /**
     * The item once the chosen enchantments have left it. What an anvil asks for its earlier work goes down to what
     * the game's grindstone leaves on an item with as many enchantments, and never up.
     */
    public static ItemStack remains(ItemStack giver, Set<Holder<Enchantment>> staying) {
        ItemStack item = giver.copy();
        ItemEnchantments left = EnchantmentHelper.updateEnchantments(item,
                enchantments -> enchantments.removeIf(enchantment -> moves(enchantment) && !staying.contains(enchantment)));
        if (item.is(Items.ENCHANTED_BOOK) && left.isEmpty()) {
            item = item.transmuteCopy(Items.BOOK);
        }
        int cost = 0;
        for (int i = 0; i < left.size(); i++) {
            cost = AnvilMenu.calculateIncreasedRepairCost(cost);
        }
        item.set(DataComponents.REPAIR_COST, Math.min(cost, giver.getOrDefault(DataComponents.REPAIR_COST, 0)));
        return item;
    }
}
