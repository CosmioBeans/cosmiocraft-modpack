package io.github.cosmiobeans.cosmiocraft.client.found;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.ItemStackLinkedSet;

/**
 * The items a player has picked up and not looked at yet, by kind: the item with everything it carries, whatever its
 * count. A kind keeps its mark while it moves from slot to slot, so sorting the inventory moves the mark along.
 *
 * <p>Only a kind that the inventory did not hold counts as new. More of the cobblestone that is already there is not.
 */
final class NewItems {
    /**
     * How many ticks a picked up item has to show up in the inventory. One that does not went elsewhere, into a
     * backpack that picks items up, for example.
     */
    static final int WAIT = 40;

    private final List<Coming> coming = new ArrayList<>();
    private final Set<ItemStack> marked = ItemStackLinkedSet.createTypeAndComponentsSet();

    /** The player has picked this up, and the inventory does not have it yet. */
    void pickedUp(ItemStack stack, Iterable<ItemStack> inventory) {
        if (stack.isEmpty() || holds(inventory, stack)) {
            return;
        }
        for (Coming other : coming) {
            if (ItemStack.isSameItemSameComponents(other.stack, stack)) {
                return;
            }
        }
        coming.add(new Coming(stack.copyWithCount(1)));
    }

    /** Once a tick: what was picked up has arrived, and what is gone from the inventory loses its mark. */
    void tick(Iterable<ItemStack> inventory) {
        marked.removeIf(stack -> !holds(inventory, stack));
        for (Iterator<Coming> all = coming.iterator(); all.hasNext();) {
            Coming next = all.next();
            if (holds(inventory, next.stack)) {
                marked.add(next.stack);
                all.remove();
            } else if (--next.ticks <= 0) {
                all.remove();
            }
        }
    }

    boolean isNew(ItemStack stack) {
        return !marked.isEmpty() && !stack.isEmpty() && marked.contains(stack);
    }

    boolean any() {
        return !marked.isEmpty();
    }

    /** The player has looked at this one. */
    void seen(ItemStack stack) {
        if (!marked.isEmpty() && !stack.isEmpty()) {
            marked.remove(stack);
        }
    }

    /** The player has looked at all of them. */
    void allSeen() {
        marked.clear();
    }

    /** Another world, or none. */
    void forget() {
        marked.clear();
        coming.clear();
    }

    private static boolean holds(Iterable<ItemStack> inventory, ItemStack stack) {
        for (ItemStack held : inventory) {
            if (ItemStack.isSameItemSameComponents(held, stack)) {
                return true;
            }
        }
        return false;
    }

    private static final class Coming {
        private final ItemStack stack;
        private int ticks = WAIT;

        private Coming(ItemStack stack) {
            this.stack = stack;
        }
    }
}
