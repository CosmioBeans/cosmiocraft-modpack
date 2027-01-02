package io.github.cosmiobeans.cosmiocraft.client.guide;

import dev.emi.emi.api.EmiApi;
import dev.emi.emi.api.recipe.EmiRecipe;
import dev.emi.emi.api.recipe.VanillaEmiRecipeCategories;
import dev.emi.emi.api.stack.EmiIngredient;
import dev.emi.emi.api.stack.EmiStack;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

/**
 * Recipes in the Guide, from EMI, the pack's recipe viewer. Nothing may name this class unless EMI is in the game.
 * Render thread only.
 */
final class GuideRecipes {
    private GuideRecipes() {
    }

    /** EMI's recipes: another object once it has sorted them by item, some time after a world was joined. */
    static Object all() {
        return EmiApi.getRecipeManager();
    }

    /** The items in EMI's list of all items; empty while EMI is still reading the recipes. */
    static Set<Item> listed() {
        Set<Item> items = new HashSet<>();
        for (EmiStack stack : EmiApi.getIndexStacks()) {
            if (stack.getKey() instanceof Item item) {
                items.add(item);
            }
        }
        return items;
    }

    /**
     * What an item is made from, each ingredient once with its amount: by the crafting recipe named like the item, which
     * is the usual way to make it, else by another crafting recipe, else by any.
     */
    static List<ItemStack> madeFrom(ItemStack result) {
        ResourceLocation name = BuiltInRegistries.ITEM.getKey(result.getItem());
        EmiRecipe best = null;
        boolean crafted = false;
        for (EmiRecipe recipe : EmiApi.getRecipeManager().getRecipesByOutput(EmiStack.of(result))) {
            if (recipe.getInputs().isEmpty() || recipe.getBackingRecipe() == null) {
                continue;
            }
            boolean crafting = recipe.getCategory() == VanillaEmiRecipeCategories.CRAFTING;
            if (crafting && name.equals(recipe.getId())) {
                best = recipe;
                break;
            }
            if (best == null || crafting && !crafted) {
                best = recipe;
                crafted = crafting;
            }
        }
        List<ItemStack> from = new ArrayList<>();
        if (best != null) {
            for (EmiIngredient input : best.getInputs()) {
                if (!input.isEmpty()) {
                    add(from, input.getEmiStacks().get(0).getItemStack(), (int) Math.max(1, input.getAmount()));
                }
            }
        }
        return from;
    }

    private static void add(List<ItemStack> from, ItemStack stack, int amount) {
        if (stack.isEmpty()) {
            return;
        }
        for (ItemStack other : from) {
            if (ItemStack.isSameItemSameComponents(other, stack)) {
                other.grow(amount);
                return;
            }
        }
        from.add(stack.copyWithCount(amount));
    }

    static boolean hasRecipes(ItemStack stack) {
        return !EmiApi.getRecipeManager().getRecipesByOutput(EmiStack.of(stack)).isEmpty();
    }

    static boolean hasUses(ItemStack stack) {
        return !EmiApi.getRecipeManager().getRecipesByInput(EmiStack.of(stack)).isEmpty();
    }

    static void show(ItemStack stack, boolean uses) {
        if (uses) {
            EmiApi.displayUses(EmiStack.of(stack));
        } else {
            EmiApi.displayRecipes(EmiStack.of(stack));
        }
    }
}
