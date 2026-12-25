package io.github.cosmiobeans.cosmiocraft.client.links;

import dev.emi.emi.api.EmiApi;
import dev.emi.emi.api.stack.EmiIngredient;
import dev.emi.emi.api.stack.EmiStack;
import java.util.List;
import net.minecraft.world.item.ItemStack;

/**
 * Item links and EMI, the pack's recipe viewer: the item under the mouse in its lists and its recipes, for when no
 * description is showing, and its recipes for an item clicked in chat. Nothing may name this class unless EMI is in
 * the game: it is the only one that names EMI's.
 */
final class EmiLinks {
    private EmiLinks() {
    }

    /** The item under the mouse in EMI's item list, its favorites or one of its recipes. Empty for a fluid or a tag. */
    static ItemStack underMouse() {
        EmiIngredient hovered = EmiApi.getHoveredStack(true).getStack();
        if (hovered == null || hovered.isEmpty()) {
            return ItemStack.EMPTY;
        }
        List<EmiStack> stacks = hovered.getEmiStacks();
        // A tag's slot shows its items in turn: a link names one item, so only a slot of one item counts.
        if (stacks.size() != 1) {
            return ItemStack.EMPTY;
        }
        ItemStack stack = stacks.get(0).getItemStack();
        return stack == null ? ItemStack.EMPTY : stack;
    }

    /** Opens the item's recipes, or what it is used in. */
    static boolean show(ItemStack stack, boolean uses) {
        if (stack.isEmpty()) {
            return false;
        }
        EmiStack item = EmiStack.of(stack);
        if (uses) {
            EmiApi.displayUses(item);
        } else {
            EmiApi.displayRecipes(item);
        }
        return true;
    }
}
