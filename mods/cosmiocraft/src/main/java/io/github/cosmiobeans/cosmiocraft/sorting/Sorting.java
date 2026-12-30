package io.github.cosmiobeans.cosmiocraft.sorting;

import io.github.cosmiobeans.cosmiocraft.integration.QuarkSorting;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import javax.annotation.Nullable;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.CraftingContainer;
import net.minecraft.world.inventory.ResultContainer;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.items.IItemHandlerModifiable;
import net.neoforged.neoforge.items.SlotItemHandler;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/**
 * The key Sort Inventory: which slots of a window it sorts, and the sorting itself, on the server. The player's side is
 * {@code client.keys.SortKey}, which asks {@link #storage} the same question for the slot under the mouse.
 *
 * <p><b>What is sorted.</b> In any window the player's own inventory: its three rows or the hotbar, each by itself, so
 * no item goes from one to the other. And a container's storage: the slots of one inventory and one kind that hold items
 * for keeping. Slots with a purpose keep
 * their items: a crafting grid, a machine's fuel and input, a filter, an album's pages. A group of slots counts as
 * storage when it is all the window has beside the player's own slots (a hopper, a dispenser), or when it has at least
 * {@link #LARGE} slots (a horse's chest beside its saddle). Slots that show an item they wouldn't take back, such as a
 * bounty board's, are no storage; {@link #NOT_STORAGE} names the other windows this would get wrong.
 *
 * <p><b>No item is lost or made.</b> The new contents are worked out first. Nothing moves unless every item is
 * accounted for and every slot takes what it is to hold; a slot whose item can't be taken out, such as the one that
 * holds the backpack that is open, is left out with its item, and so is the item in the hand while its own window is
 * open ({@link HeldWindows}). An item that doesn't stack moves itself and not a copy
 * of it, since an open window may write into the very item it was opened from. Should a slot refuse its item all the
 * same, or the window no longer hold afterwards, every slot gets back what it had.
 *
 * <p>The order is Quark's ({@link QuarkSorting}), as for its sort buttons; without Quark, items stand by kind.
 */
public final class Sorting {
    /** From this many slots of one kind on, a part of a window is storage and no machine's input. */
    static final int LARGE = 10;
    private static final int FIRST_OWN = Inventory.getSelectionSize();
    private static final int END_OWN = Inventory.INVENTORY_SIZE;
    /**
     * Windows whose slots each mean something, by the name of their class or one it extends: Create's filters, whose
     * items are pictures of items, and its toolbox, whose compartments hold one kind each; Applied Energistics 2's
     * drives, buses and patterns; the pages of Exposure's album and the discs of Etched's.
     */
    private static final Set<String> NOT_STORAGE = Set.of(
            "com.simibubi.create.foundation.gui.menu.GhostItemMenu",
            "com.simibubi.create.content.equipment.toolbox.ToolboxMenu",
            "appeng.menu.AEBaseMenu",
            "io.github.mortuusars.exposure.world.inventory.AlbumMenu",
            "gg.moonflower.etched.common.menu.AlbumCoverMenu");
    /** The exceptions among them: Applied Energistics 2's sky stone chest is a chest. */
    private static final Set<String> STORAGE = Set.of("appeng.menu.implementations.SkyChestMenu");
    /** Windows that show a part of one storage at a time: the rows out of view are sorted with the others. */
    private static final Set<String> SCROLLED = Set.of("org.violetmoon.quark.addons.oddities.inventory.CrateMenu");
    private static final Comparator<ItemStack> BY_KIND = Comparator
            .comparingInt((ItemStack stack) -> Item.getId(stack.getItem()))
            .thenComparing(stack -> stack.getComponentsPatch().toString())
            .thenComparing(Comparator.comparingInt(ItemStack::getCount).reversed());

    private Sorting() {
    }

    /** The key was pressed in a player's game. Server thread. */
    public static void received(SortPayload payload, IPayloadContext context) {
        if (context.player() instanceof ServerPlayer player) {
            sort(player, payload);
        }
    }

    /** Sorts what the player's game named, if the window is still open. Whether anything was there to sort. */
    public static boolean sort(ServerPlayer player, SortPayload payload) {
        AbstractContainerMenu menu = player.containerMenu;
        if (player.isSpectator() || menu.containerId != payload.container() || !menu.stillValid(player)) {
            return false;
        }
        boolean own = payload.slot() == SortPayload.OWN || payload.slot() == SortPayload.HOTBAR;
        List<Slot> slots;
        if (own) {
            slots = payload.slot() == SortPayload.HOTBAR ? hotbar(menu, player) : own(menu, player);
        } else if (payload.slot() >= 0 && payload.slot() < menu.slots.size()) {
            slots = storage(menu, menu.slots.get(payload.slot()), player);
        } else {
            return false;
        }
        if (payload.slot() == SortPayload.HOTBAR) {
            int held = HeldWindows.place(player, menu);
            slots.removeIf(slot -> slot.getContainerSlot() == held);
        }
        for (int place : QuarkSorting.locked(menu, own)) {
            slots.removeIf(slot -> slot.getContainerSlot() == place);
        }
        if (slots.isEmpty() || !rearrange(menu, slots, player)) {
            return false;
        }
        menu.broadcastChanges();
        return true;
    }

    /** Whether the slot is one of the player's own: the inventory's rows, the hotbar, the armor or the other hand. */
    public static boolean isOwn(Slot slot, Player player) {
        return slot.container == player.getInventory();
    }

    /** Whether the slot is one of the player's hotbar. */
    public static boolean isHotbar(Slot slot, Player player) {
        return isOwn(slot, player) && Inventory.isHotbarSlot(slot.getContainerSlot());
    }

    /** The slots of the player's three rows that this window shows. */
    public static List<Slot> own(AbstractContainerMenu menu, Player player) {
        List<Slot> slots = new ArrayList<>();
        for (Slot slot : menu.slots) {
            if (isOwn(slot, player) && slot.getContainerSlot() >= FIRST_OWN && slot.getContainerSlot() < END_OWN) {
                slots.add(slot);
            }
        }
        return slots;
    }

    /** The slots of the player's hotbar that this window shows. */
    public static List<Slot> hotbar(AbstractContainerMenu menu, Player player) {
        List<Slot> slots = new ArrayList<>();
        for (Slot slot : menu.slots) {
            if (isHotbar(slot, player)) {
                slots.add(slot);
            }
        }
        return slots;
    }

    /** The storage this slot is part of, or an empty list for one of the player's own slots or a slot with a purpose. */
    public static List<Slot> storage(AbstractContainerMenu menu, Slot slot, Player player) {
        if (isOwn(slot, player) || !settable(slot) || !holdsStorage(menu.getClass())) {
            return new ArrayList<>();
        }
        List<Slot> slots = new ArrayList<>();
        boolean others = false;
        for (Slot other : menu.slots) {
            if (other.getClass() == slot.getClass() && other.isSameInventory(slot)) {
                if (other.hasItem() && !other.mayPlace(other.getItem())) {
                    return new ArrayList<>();
                }
                slots.add(other);
            } else if (!isOwn(other, player)) {
                others = true;
            }
        }
        return slots.size() >= LARGE || !others && slots.size() > 1 ? slots : new ArrayList<>();
    }

    private static boolean settable(Slot slot) {
        if (slot instanceof SlotItemHandler handled) {
            return handled.getItemHandler() instanceof IItemHandlerModifiable;
        }
        return !(slot.container instanceof CraftingContainer) && !(slot.container instanceof ResultContainer);
    }

    private static boolean holdsStorage(Class<?> menu) {
        for (Class<?> type = menu; type != null; type = type.getSuperclass()) {
            if (STORAGE.contains(type.getName())) {
                return true;
            }
            if (NOT_STORAGE.contains(type.getName())) {
                return false;
            }
        }
        return true;
    }

    /** Puts the slots' items in order. Whether it could; if not, every slot has what it had. */
    private static boolean rearrange(AbstractContainerMenu menu, List<Slot> all, Player player) {
        boolean scrolled = SCROLLED.contains(menu.getClass().getName());
        List<Slot> slots = new ArrayList<>();
        List<ItemStack> before = new ArrayList<>();
        for (Slot slot : all) {
            if ((scrolled || slot.isActive()) && slot.mayPickup(player)) {
                slots.add(slot);
                before.add(slot.getItem());
            }
        }
        List<ItemStack> after = arranged(slots, before);
        if (after == null) {
            return false;
        }
        // A slot may cut the very stack it is given down to its size, so what is right is kept apart.
        List<ItemStack> right = after.stream().map(ItemStack::copy).toList();
        for (int i = 0; i < slots.size(); i++) {
            if (!ItemStack.matches(before.get(i), right.get(i))) {
                slots.get(i).set(after.get(i));
            }
        }
        boolean done = menu.stillValid(player);
        for (int i = 0; done && i < slots.size(); i++) {
            done = ItemStack.matches(slots.get(i).getItem(), right.get(i));
        }
        for (int i = 0; !done && i < slots.size(); i++) {
            slots.get(i).set(before.get(i));
        }
        return done;
    }

    /** What each slot is to hold, or null when the items can't be arranged in these slots. */
    @Nullable
    private static List<ItemStack> arranged(List<Slot> slots, List<ItemStack> before) {
        List<ItemStack> merged = new ArrayList<>();
        for (ItemStack stack : before) {
            if (stack.isEmpty()) {
                continue;
            }
            if (stack.getMaxStackSize() == 1) {
                merged.add(stack);
                continue;
            }
            int most = slots.stream().mapToInt(slot -> slot.getMaxStackSize(stack)).min().orElse(0);
            if (stack.getCount() > most) {
                return null;
            }
            ItemStack rest = stack.copy();
            for (ItemStack other : merged) {
                if (rest.isEmpty()) {
                    break;
                }
                if (other.getCount() < most && ItemStack.isSameItemSameComponents(other, rest)) {
                    int moved = Math.min(rest.getCount(), most - other.getCount());
                    other.grow(moved);
                    rest.shrink(moved);
                }
            }
            if (!rest.isEmpty()) {
                merged.add(rest);
            }
        }
        List<ItemStack> after = new ArrayList<>(merged);
        if (!QuarkSorting.order(after)) {
            after = merged;
            after.sort(BY_KIND);
        }
        if (after.size() > slots.size() || !sameItems(before, after)) {
            return null;
        }
        for (int i = 0; i < slots.size(); i++) {
            if (i >= after.size()) {
                after.add(ItemStack.EMPTY);
            } else if (!ItemStack.matches(before.get(i), after.get(i)) && !slots.get(i).mayPlace(after.get(i))) {
                return null;
            }
        }
        return after;
    }

    /** Whether both lists hold the same number of each item. */
    private static boolean sameItems(List<ItemStack> one, List<ItemStack> two) {
        int total = 0;
        for (ItemStack stack : one) {
            total += stack.getCount();
            if (!stack.isEmpty() && count(one, stack) != count(two, stack)) {
                return false;
            }
        }
        return total == two.stream().mapToInt(ItemStack::getCount).sum();
    }

    private static int count(List<ItemStack> stacks, ItemStack kind) {
        int count = 0;
        for (ItemStack stack : stacks) {
            if (ItemStack.isSameItemSameComponents(stack, kind)) {
                count += stack.getCount();
            }
        }
        return count;
    }
}
