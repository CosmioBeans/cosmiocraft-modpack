package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.util.List;
import javax.annotation.Nullable;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.item.ItemStack;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * What the key Sort Inventory takes from Quark, so that it and Quark's sort buttons agree: the order of items, and the
 * slots a window tells Quark to leave alone, such as the one with the shulker box that is open in it. It goes through
 * method handles, so Quark stays off the build and the mod works without it.
 */
public final class QuarkSorting {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int[] NONE = {};
    @Nullable
    private static final MethodHandle ORDER = find("org.violetmoon.quark.base.handler.SortingHandler", "sortStackList",
            MethodType.methodType(void.class, List.class), true);
    @Nullable
    private static final MethodHandle LOCKED = find("org.violetmoon.quark.api.ISortingLockedSlots", "getSortingLockedSlots",
            MethodType.methodType(int[].class, boolean.class), false);

    private QuarkSorting() {
    }

    /** Puts the list in Quark's order. Whether it did; the list's order means nothing otherwise. */
    public static boolean order(List<ItemStack> stacks) {
        if (ORDER == null) {
            return false;
        }
        try {
            ORDER.invokeExact(stacks);
            return true;
        } catch (Throwable e) {
            LOGGER.debug("Quark's order failed for these items", e);
            return false;
        }
    }

    /** The places this window locks for sorting, in the player's own inventory or in the container. */
    public static int[] locked(AbstractContainerMenu menu, boolean own) {
        if (LOCKED == null || !LOCKED.type().parameterType(0).isInstance(menu)) {
            return NONE;
        }
        try {
            int[] locked = (int[]) LOCKED.invoke(menu, own);
            return locked == null ? NONE : locked;
        } catch (Throwable e) {
            LOGGER.debug("The window's locked slots can't be read", e);
            return NONE;
        }
    }

    @Nullable
    private static MethodHandle find(String type, String name, MethodType signature, boolean isStatic) {
        if (!ModList.get().isLoaded(QuarkRecipes.MOD_ID)) {
            return null;
        }
        try {
            MethodHandles.Lookup lookup = MethodHandles.publicLookup();
            Class<?> owner = Class.forName(type);
            return isStatic ? lookup.findStatic(owner, name, signature) : lookup.findVirtual(owner, name, signature);
        } catch (ReflectiveOperationException | LinkageError e) {
            LOGGER.warn("Quark's {} is not where it was; the key Sort Inventory does without it: {}", name, e.toString());
            return null;
        }
    }
}
