package io.github.cosmiobeans.cosmiocraft.gametest;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.sorting.SortPayload;
import io.github.cosmiobeans.cosmiocraft.sorting.Sorting;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Predicate;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.Container;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.inventory.CraftingMenu;
import net.minecraft.world.inventory.DispenserMenu;
import net.minecraft.world.inventory.FurnaceMenu;
import net.minecraft.world.inventory.HopperMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.event.entity.player.PlayerContainerEvent;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;
import net.neoforged.neoforge.items.ItemStackHandler;
import net.neoforged.neoforge.items.SlotItemHandler;

/** The key Sort Inventory, the server's side: what it sorts, what it leaves alone, and that no item is lost. */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class SortingGameTests {
    private static final int WINDOW = 7;

    private SortingGameTests() {
    }

    /** A window with slots of the test's choosing before the player's own. */
    private static final class Window extends AbstractContainerMenu {
        private Predicate<Player> valid = player -> true;

        Window(Inventory inventory, List<Slot> slots) {
            super(null, WINDOW);
            slots.forEach(this::addSlot);
            for (int place = 9; place < 36; place++) {
                addSlot(new Slot(inventory, place, 0, 0));
            }
            for (int place = 0; place < 9; place++) {
                addSlot(new Slot(inventory, place, 0, 0));
            }
        }

        @Override
        public ItemStack quickMoveStack(Player player, int slot) {
            return ItemStack.EMPTY;
        }

        @Override
        public boolean stillValid(Player player) {
            return valid.test(player);
        }
    }

    private static ServerPlayer player(GameTestHelper helper, String name) {
        UUID uuid = UUID.nameUUIDFromBytes(("cosmiocraft sorting " + name).getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = FakePlayerFactory.get(helper.getLevel(), new GameProfile(uuid, "sort_" + name));
        player.getInventory().clearContent();
        player.containerMenu = player.inventoryMenu;
        return player;
    }

    private static void done(GameTestHelper helper, ServerPlayer player) {
        player.containerMenu = player.inventoryMenu;
        player.getInventory().clearContent();
        helper.succeed();
    }

    private static void scatter(Container container, int first) {
        container.setItem(first + 2, new ItemStack(Items.BREAD, 40));
        container.setItem(first + 5, new ItemStack(Items.COBBLESTONE, 10));
        container.setItem(first + 9, new ItemStack(Items.BREAD, 40));
        container.setItem(first + 17, new ItemStack(Items.COBBLESTONE, 54));
        container.setItem(first + 20, new ItemStack(Items.ENDER_PEARL, 16));
        container.setItem(first + 26, new ItemStack(Items.ENDER_PEARL, 3));
    }

    /** Cobblestone 64, bread 64 and 16, ender pearls 16 and 3, without a gap; the order of kinds is not the test's. */
    private static void assertSorted(GameTestHelper helper, Container container, int first) {
        List<String> found = new ArrayList<>();
        for (int place = first; place < first + 27; place++) {
            ItemStack stack = container.getItem(place);
            helper.assertTrue(stack.isEmpty() == place - first >= 5, "a gap, or too many stacks, at place " + place);
            if (!stack.isEmpty()) {
                found.add(stack.getCount() + " " + stack.getItem());
            }
        }
        List<String> expected = new ArrayList<>(List.of("64 minecraft:cobblestone", "64 minecraft:bread",
                "16 minecraft:bread", "16 minecraft:ender_pearl", "3 minecraft:ender_pearl"));
        helper.assertTrue(found.size() == expected.size() && found.containsAll(expected), "sorted to " + found);
        helper.assertTrue(found.indexOf("16 minecraft:bread") == found.indexOf("64 minecraft:bread") + 1,
                "stacks of one kind are apart: " + found);
    }

    @GameTest(template = "empty")
    public static void aChestIsSortedAndThePlayersItemsStay(GameTestHelper helper) {
        ServerPlayer player = player(helper, "chest");
        SimpleContainer chest = new SimpleContainer(27);
        scatter(chest, 0);
        player.getInventory().setItem(20, new ItemStack(Items.APPLE, 3));
        player.containerMenu = ChestMenu.threeRows(WINDOW, player.getInventory(), chest);
        helper.assertTrue(Sorting.sort(player, new SortPayload(WINDOW, 13)), "an empty slot of the chest sorts nothing");
        assertSorted(helper, chest, 0);
        helper.assertTrue(player.getInventory().getItem(20).getCount() == 3, "the player's inventory was touched");
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void theInventoryIsSortedInAnyWindowAndTheHotbarStays(GameTestHelper helper) {
        ServerPlayer player = player(helper, "own");
        Inventory inventory = player.getInventory();
        SimpleContainer furnace = new SimpleContainer(3);
        furnace.setItem(1, new ItemStack(Items.COAL, 5));
        List<AbstractContainerMenu> windows = List.of(player.inventoryMenu,
                new FurnaceMenu(WINDOW, inventory, furnace, new net.minecraft.world.inventory.SimpleContainerData(4)),
                new CraftingMenu(WINDOW, inventory), new Window(inventory, List.of()));
        for (AbstractContainerMenu window : windows) {
            inventory.clearContent();
            scatter(inventory, 9);
            inventory.setItem(4, new ItemStack(Items.BREAD, 7));
            inventory.offhand.set(0, new ItemStack(Items.BREAD, 9));
            player.containerMenu = window;
            helper.assertTrue(Sorting.sort(player, new SortPayload(window.containerId, SortPayload.OWN)), "nothing sorted in " + window);
            assertSorted(helper, inventory, 9);
            helper.assertTrue(inventory.getItem(4).getCount() == 7 && inventory.offhand.get(0).getCount() == 9,
                    "the hotbar or the other hand was touched");
        }
        helper.assertTrue(furnace.getItem(1).getCount() == 5, "the furnace's fuel was touched");
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void theHotbarIsSortedByItselfInAnyWindow(GameTestHelper helper) {
        ServerPlayer player = player(helper, "hotbar");
        Inventory inventory = player.getInventory();
        SimpleContainer chest = new SimpleContainer(27);
        List<AbstractContainerMenu> windows = List.of(player.inventoryMenu,
                ChestMenu.threeRows(WINDOW, inventory, chest), new CraftingMenu(WINDOW, inventory),
                new Window(inventory, List.of()));
        for (AbstractContainerMenu window : windows) {
            inventory.clearContent();
            chest.setItem(5, new ItemStack(Items.BREAD, 11));
            ItemStack pickaxe = new ItemStack(Items.IRON_PICKAXE);
            inventory.setItem(3, new ItemStack(Items.BREAD, 40));
            inventory.setItem(5, pickaxe);
            inventory.setItem(8, new ItemStack(Items.BREAD, 30));
            inventory.setItem(20, new ItemStack(Items.BREAD, 7));
            inventory.offhand.set(0, new ItemStack(Items.BREAD, 9));
            player.containerMenu = window;
            helper.assertTrue(Sorting.sort(player, new SortPayload(window.containerId, SortPayload.HOTBAR)),
                    "nothing sorted in " + window);
            List<ItemStack> first = List.of(inventory.getItem(0), inventory.getItem(1), inventory.getItem(2));
            helper.assertTrue(first.contains(pickaxe), "the pickaxe is not among the first three, or is a copy: " + first);
            helper.assertTrue(first.stream().filter(stack -> stack.is(Items.BREAD)).mapToInt(ItemStack::getCount).sum() == 70
                    && first.stream().anyMatch(stack -> stack.is(Items.BREAD) && stack.getCount() == 64),
                    "the bread is not together: " + first);
            for (int place = 3; place < 9; place++) {
                helper.assertTrue(inventory.getItem(place).isEmpty(), "an item is left at place " + place);
            }
            helper.assertTrue(inventory.getItem(20).getCount() == 7 && inventory.offhand.get(0).getCount() == 9
                    && chest.getItem(5).getCount() == 11, "the rows, the other hand or the chest was touched");
        }
        done(helper, player);
    }

    /** A filter's window, or an album's, writes into the item in the hand: that item stays, the others are sorted. */
    @GameTest(template = "empty")
    public static void theItemWhoseWindowIsOpenStaysInTheHotbar(GameTestHelper helper) {
        ServerPlayer player = player(helper, "held");
        Inventory inventory = player.getInventory();
        for (boolean fromTheHand : new boolean[] {true, false}) {
            inventory.clearContent();
            inventory.selected = 4;
            ItemStack held = new ItemStack(Items.PAPER, 2);
            inventory.setItem(4, held);
            inventory.setItem(6, new ItemStack(Items.BREAD, 40));
            inventory.setItem(8, new ItemStack(Items.BREAD, 30));
            Window window = new Window(inventory, List.of());
            if (fromTheHand) {
                NeoForge.EVENT_BUS.post(new PlayerInteractEvent.RightClickItem(player, InteractionHand.MAIN_HAND));
            }
            player.containerMenu = window;
            NeoForge.EVENT_BUS.post(new PlayerContainerEvent.Open(player, window));
            helper.assertTrue(Sorting.sort(player, new SortPayload(WINDOW, SortPayload.HOTBAR)), "nothing sorted");
            helper.assertTrue((inventory.getItem(4) == held) == fromTheHand, "opened from the hand: " + fromTheHand
                    + ", and the item in the hand is " + inventory.getItem(4));
            int bread = 0;
            for (int place = 0; place < 3; place++) {
                bread += inventory.getItem(place).is(Items.BREAD) ? inventory.getItem(place).getCount() : 0;
            }
            helper.assertTrue(bread == 70 && inventory.getItem(6).isEmpty() && inventory.getItem(8).isEmpty(),
                    "the bread is not at the front");
        }
        inventory.selected = 0;
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void slotsWithAPurposeAreNoStorage(GameTestHelper helper) {
        ServerPlayer player = player(helper, "purpose");
        Inventory inventory = player.getInventory();
        for (AbstractContainerMenu window : List.of(player.inventoryMenu, new CraftingMenu(WINDOW, inventory),
                new FurnaceMenu(WINDOW, inventory))) {
            for (Slot slot : window.slots) {
                helper.assertTrue(Sorting.storage(window, slot, player).isEmpty(),
                        "slot " + slot.index + " of " + window.getClass().getSimpleName() + " counts as storage");
            }
        }
        helper.assertTrue(storage(new HopperMenu(WINDOW, inventory), player) == 5, "a hopper is not sorted");
        helper.assertTrue(storage(new DispenserMenu(WINDOW, inventory), player) == 9, "a dispenser is not sorted");
        helper.assertTrue(storage(ChestMenu.sixRows(WINDOW, inventory), player) == 54, "a large chest is not sorted");
        done(helper, player);
    }

    private static int storage(AbstractContainerMenu window, Player player) {
        return Sorting.storage(window, window.slots.get(0), player).size();
    }

    @GameTest(template = "empty")
    public static void aModsHandlerIsSortedAndALockedSlotStays(GameTestHelper helper) {
        ServerPlayer player = player(helper, "handler");
        ItemStackHandler handler = new ItemStackHandler(27);
        List<Slot> slots = new ArrayList<>();
        for (int place = 0; place < 27; place++) {
            slots.add(new SlotItemHandler(handler, place, 0, 0) {
                @Override
                public boolean mayPickup(Player who) {
                    return getSlotIndex() != 1;
                }
            });
        }
        handler.setStackInSlot(1, new ItemStack(Items.BREAD, 5));
        handler.setStackInSlot(8, new ItemStack(Items.BREAD, 30));
        handler.setStackInSlot(19, new ItemStack(Items.BREAD, 20));
        player.containerMenu = new Window(player.getInventory(), slots);
        helper.assertTrue(Sorting.sort(player, new SortPayload(WINDOW, 8)), "a mod's handler is not sorted");
        helper.assertTrue(handler.getStackInSlot(0).getCount() == 50, "the bread is not together in the first slot");
        helper.assertTrue(handler.getStackInSlot(1).getCount() == 5, "a slot that gives nothing was changed");
        helper.assertTrue(handler.getStackInSlot(8).isEmpty() && handler.getStackInSlot(19).isEmpty(), "bread was made");
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void nothingMovesWhenASlotRefusesItsItem(GameTestHelper helper) {
        ServerPlayer player = player(helper, "refusal");
        SimpleContainer container = new SimpleContainer(12);
        List<Slot> slots = new ArrayList<>();
        for (int place = 0; place < 12; place++) {
            slots.add(new Slot(container, place, 0, 0) {
                @Override
                public boolean mayPlace(ItemStack stack) {
                    return getContainerSlot() != 0;
                }
            });
        }
        container.setItem(4, new ItemStack(Items.BREAD, 3));
        container.setItem(7, new ItemStack(Items.BREAD, 4));
        player.containerMenu = new Window(player.getInventory(), slots);
        helper.assertTrue(!Sorting.sort(player, new SortPayload(WINDOW, 4)), "sorted into a slot that takes nothing");
        helper.assertTrue(container.getItem(4).getCount() == 3 && container.getItem(7).getCount() == 4, "an item moved");
        done(helper, player);
    }

    /** A bounty board's slots, or the results a cooking table shows: items to look at or take, never to put back. */
    @GameTest(template = "empty")
    public static void slotsThatOnlyShowItemsAreNoStorage(GameTestHelper helper) {
        ServerPlayer player = player(helper, "shown");
        SimpleContainer shown = new SimpleContainer(21);
        List<Slot> slots = new ArrayList<>();
        for (int place = 0; place < 21; place++) {
            slots.add(new Slot(shown, place, 0, 0) {
                @Override
                public boolean mayPlace(ItemStack stack) {
                    return false;
                }
            });
        }
        shown.setItem(6, new ItemStack(Items.PAPER));
        Window window = new Window(player.getInventory(), slots);
        player.containerMenu = window;
        helper.assertTrue(Sorting.storage(window, slots.get(2), player).isEmpty(), "shown items count as storage");
        helper.assertTrue(!Sorting.sort(player, new SortPayload(WINDOW, 6)) && shown.getItem(6).getCount() == 1, "a shown item moved");
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void anItemThatDoesNotStackMovesItself(GameTestHelper helper) {
        ServerPlayer player = player(helper, "itself");
        ItemStack box = new ItemStack(Items.SHULKER_BOX);
        player.getInventory().setItem(30, box);
        helper.assertTrue(Sorting.sort(player, new SortPayload(player.containerMenu.containerId, SortPayload.OWN)), "nothing sorted");
        helper.assertTrue(player.getInventory().getItem(9) == box, "the first slot holds a copy of the item, or none");
        helper.assertTrue(player.getInventory().getItem(30).isEmpty(), "the item is there twice");
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void aWindowThatNoLongerHoldsGetsItsItemsBack(GameTestHelper helper) {
        ServerPlayer player = player(helper, "bound");
        Inventory inventory = player.getInventory();
        ItemStack bag = new ItemStack(Items.BUNDLE);
        inventory.setItem(30, bag);
        inventory.setItem(12, new ItemStack(Items.BREAD, 2));
        Window window = new Window(inventory, List.of());
        window.valid = who -> who.getInventory().getItem(30) == bag;
        player.containerMenu = window;
        helper.assertTrue(!Sorting.sort(player, new SortPayload(WINDOW, SortPayload.OWN)), "the open bag was moved");
        helper.assertTrue(inventory.getItem(30) == bag && inventory.getItem(12).getCount() == 2 && inventory.getItem(9).isEmpty(),
                "the items are not where they were");
        done(helper, player);
    }

    @GameTest(template = "empty")
    public static void aRequestForAnotherWindowOrSlotDoesNothing(GameTestHelper helper) {
        ServerPlayer player = player(helper, "stray");
        SimpleContainer chest = new SimpleContainer(27);
        chest.setItem(20, new ItemStack(Items.BREAD));
        player.containerMenu = ChestMenu.threeRows(WINDOW, player.getInventory(), chest);
        for (SortPayload stray : List.of(new SortPayload(WINDOW + 1, 3), new SortPayload(WINDOW, 4000),
                new SortPayload(WINDOW, -3), new SortPayload(WINDOW, 30))) {
            helper.assertTrue(!Sorting.sort(player, stray), "sorted for " + stray);
        }
        helper.assertTrue(chest.getItem(20).getCount() == 1, "the chest was touched");
        done(helper, player);
    }
}
