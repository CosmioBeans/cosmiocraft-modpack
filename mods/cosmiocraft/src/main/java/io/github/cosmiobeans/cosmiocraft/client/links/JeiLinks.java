package io.github.cosmiobeans.cosmiocraft.client.links;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import mezz.jei.api.IModPlugin;
import mezz.jei.api.JeiPlugin;
import mezz.jei.api.constants.VanillaTypes;
import mezz.jei.api.recipe.IFocus;
import mezz.jei.api.recipe.RecipeIngredientRole;
import mezz.jei.api.runtime.IJeiRuntime;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;

/**
 * Item links and Just Enough Items: the item under the mouse in its list, its bookmarks and its recipes, for when
 * no description is showing, and its recipes for an item clicked in chat. Just Enough Items finds this class by its
 * mark and makes it; nothing else may name the class unless that mod is in the game.
 */
@JeiPlugin
public final class JeiLinks implements IModPlugin {
    private static final ResourceLocation ID = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "links");
    private static volatile IJeiRuntime runtime;

    @Override
    public ResourceLocation getPluginUid() {
        return ID;
    }

    @Override
    public void onRuntimeAvailable(IJeiRuntime jeiRuntime) {
        runtime = jeiRuntime;
    }

    @Override
    public void onRuntimeUnavailable() {
        runtime = null;
    }

    static ItemStack underMouse() {
        IJeiRuntime jei = runtime;
        if (jei == null) {
            return ItemStack.EMPTY;
        }
        ItemStack stack = jei.getIngredientListOverlay().getIngredientUnderMouse(VanillaTypes.ITEM_STACK);
        if (stack == null || stack.isEmpty()) {
            stack = jei.getBookmarkOverlay().getIngredientUnderMouse(VanillaTypes.ITEM_STACK);
        }
        if (stack == null || stack.isEmpty()) {
            stack = jei.getRecipesGui().getIngredientUnderMouse(VanillaTypes.ITEM_STACK).orElse(ItemStack.EMPTY);
        }
        return stack == null ? ItemStack.EMPTY : stack;
    }

    /** Opens the item's recipes, or what it is used in. False without Just Enough Items' lists in the game. */
    static boolean show(ItemStack stack, boolean uses) {
        IJeiRuntime jei = runtime;
        if (jei == null || stack.isEmpty()) {
            return false;
        }
        IFocus<ItemStack> focus = jei.getJeiHelpers().getFocusFactory().createFocus(
                uses ? RecipeIngredientRole.INPUT : RecipeIngredientRole.OUTPUT, VanillaTypes.ITEM_STACK, stack);
        jei.getRecipesGui().show(focus);
        return true;
    }
}
