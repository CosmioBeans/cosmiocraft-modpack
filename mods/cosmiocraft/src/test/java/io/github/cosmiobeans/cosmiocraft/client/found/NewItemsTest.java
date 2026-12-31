package io.github.cosmiobeans.cosmiocraft.client.found;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import org.junit.jupiter.api.Test;

/** Which items in the inventory are new: picked up, not carried before, and not looked at yet. */
class NewItemsTest {
    private final NewItems items = new NewItems();
    private final List<ItemStack> inventory = new ArrayList<>(Collections.nCopies(36, ItemStack.EMPTY));

    private void pickUp(int slot, ItemStack stack) {
        items.pickedUp(stack.copy(), inventory);
        inventory.set(slot, stack);
        items.tick(inventory);
    }

    @Test
    void aPickedUpItemIsNew() {
        pickUp(9, new ItemStack(Items.DIAMOND, 3));
        assertTrue(items.isNew(new ItemStack(Items.DIAMOND)));
        assertFalse(items.isNew(new ItemStack(Items.APPLE)));
        assertFalse(items.isNew(ItemStack.EMPTY));
    }

    @Test
    void moreOfACarriedItemIsNot() {
        inventory.set(0, new ItemStack(Items.COBBLESTONE, 10));
        items.pickedUp(new ItemStack(Items.COBBLESTONE, 5), inventory);
        inventory.set(0, new ItemStack(Items.COBBLESTONE, 15));
        items.tick(inventory);
        assertFalse(items.any());
    }

    @Test
    void theMarkFollowsTheItemWhenTheInventoryIsSorted() {
        pickUp(30, new ItemStack(Items.DIAMOND));
        Collections.swap(inventory, 30, 9);
        items.tick(inventory);
        assertTrue(items.isNew(inventory.get(9)));
        assertFalse(items.isNew(inventory.get(30)));
    }

    @Test
    void twoOfAKindWithDifferentNamesAreTwoItems() {
        inventory.set(0, new ItemStack(Items.IRON_SWORD));
        ItemStack named = new ItemStack(Items.IRON_SWORD);
        named.set(DataComponents.CUSTOM_NAME, Component.literal("Named"));
        pickUp(1, named);
        assertTrue(items.isNew(named));
        assertFalse(items.isNew(inventory.get(0)));
    }

    @Test
    void whatWasLookedAtIsNoLongerNew() {
        pickUp(9, new ItemStack(Items.DIAMOND));
        pickUp(10, new ItemStack(Items.APPLE));
        items.seen(new ItemStack(Items.DIAMOND, 64));
        assertFalse(items.isNew(new ItemStack(Items.DIAMOND)));
        assertTrue(items.isNew(new ItemStack(Items.APPLE)));
        items.allSeen();
        assertFalse(items.any());
    }

    @Test
    void whatLeavesTheInventoryLosesItsMark() {
        pickUp(9, new ItemStack(Items.DIAMOND));
        inventory.set(9, ItemStack.EMPTY);
        items.tick(inventory);
        inventory.set(9, new ItemStack(Items.DIAMOND));
        items.tick(inventory);
        assertFalse(items.any());
    }

    @Test
    void whatWentIntoABackpackIsForgotten() {
        items.pickedUp(new ItemStack(Items.DIAMOND), inventory);
        for (int tick = 0; tick < NewItems.WAIT; tick++) {
            items.tick(inventory);
        }
        inventory.set(9, new ItemStack(Items.DIAMOND));
        items.tick(inventory);
        assertFalse(items.any());
    }
}
