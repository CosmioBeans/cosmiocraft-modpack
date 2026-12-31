package io.github.cosmiobeans.cosmiocraft.gametest;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookChoice;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookTransfer;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.inventory.ClickType;
import net.minecraft.world.inventory.ContainerLevelAccess;
import net.minecraft.world.inventory.GrindstoneMenu;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.item.enchantment.Enchantments;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** A grindstone that moves an item's enchantments into a book ({@link BookTransfer}), and the game's own work beside it. */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class GrindstoneGameTests {
    private static final int ITEM = GrindstoneMenu.INPUT_SLOT;
    private static final int BOOKS = GrindstoneMenu.ADDITIONAL_SLOT;
    private static final int RESULT = GrindstoneMenu.RESULT_SLOT;

    private GrindstoneGameTests() {
    }

    private static ServerPlayer player(GameTestHelper helper, String name) {
        UUID uuid = UUID.nameUUIDFromBytes(("cosmiocraft grindstone " + name).getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = FakePlayerFactory.get(helper.getLevel(), new GameProfile(uuid, "grind_" + name));
        player.getInventory().clearContent();
        player.getAbilities().instabuild = false;
        return player;
    }

    private static Holder<Enchantment> enchantment(GameTestHelper helper, ResourceKey<Enchantment> key) {
        return helper.getLevel().registryAccess().lookupOrThrow(Registries.ENCHANTMENT).getOrThrow(key);
    }

    private static int button(GameTestHelper helper, ResourceKey<Enchantment> key) {
        return helper.getLevel().registryAccess().registryOrThrow(Registries.ENCHANTMENT)
                .getId(enchantment(helper, key).value());
    }

    private static ItemStack with(GameTestHelper helper, ItemStack item, Map<ResourceKey<Enchantment>, Integer> levels) {
        EnchantmentHelper.updateEnchantments(item,
                enchantments -> levels.forEach((key, level) -> enchantments.set(enchantment(helper, key), level)));
        return item;
    }

    private static GrindstoneMenu grindstone(GameTestHelper helper, ServerPlayer player, ItemStack first, ItemStack second) {
        GrindstoneMenu grindstone = new GrindstoneMenu(5, player.getInventory(),
                ContainerLevelAccess.create(helper.getLevel(), helper.absolutePos(new BlockPos(1, 2, 1))));
        grindstone.getSlot(ITEM).set(first);
        grindstone.getSlot(BOOKS).set(second);
        return grindstone;
    }

    private static ItemStack in(GrindstoneMenu grindstone, int slot) {
        return grindstone.getSlot(slot).getItem();
    }

    /** The enchantments of a stack by name, "efficiency 3, unbreaking 2", in the order of the alphabet. */
    private static String levels(ItemStack stack) {
        return EnchantmentHelper.getEnchantmentsForCrafting(stack).entrySet().stream()
                .map(entry -> entry.getKey().unwrapKey().orElseThrow().location().getPath() + " " + entry.getIntValue())
                .sorted().collect(Collectors.joining(", "));
    }

    private static void check(GameTestHelper helper, Object expected, Object found, String what) {
        helper.assertTrue(expected.equals(found), what + ": expected <" + expected + ">, found <" + found + ">");
    }

    @GameTest(template = "empty")
    public static void everyEnchantmentGoesIntoOneBook(GameTestHelper helper) {
        ServerPlayer player = player(helper, "all");
        ItemStack pickaxe = with(helper, new ItemStack(Items.DIAMOND_PICKAXE),
                Map.of(Enchantments.EFFICIENCY, 8, Enchantments.UNBREAKING, 3, Enchantments.MENDING, 1));
        pickaxe.setDamageValue(700);
        pickaxe.set(DataComponents.CUSTOM_NAME, Component.literal("Digger"));
        pickaxe.set(DataComponents.REPAIR_COST, 31);
        GrindstoneMenu grindstone = grindstone(helper, player, pickaxe, new ItemStack(Items.BOOK, 5));
        helper.assertTrue(in(grindstone, RESULT).is(Items.ENCHANTED_BOOK), "the result is " + in(grindstone, RESULT));
        check(helper, "efficiency 8, mending 1, unbreaking 3", levels(in(grindstone, RESULT)), "the book");
        grindstone.clicked(RESULT, 0, ClickType.PICKUP, player);
        check(helper, "efficiency 8, mending 1, unbreaking 3", levels(grindstone.getCarried()), "the book in hand");
        ItemStack left = in(grindstone, ITEM);
        helper.assertTrue(left.is(Items.DIAMOND_PICKAXE), "the pickaxe is " + left);
        check(helper, "", levels(left), "the pickaxe");
        check(helper, 700, left.getDamageValue(), "its damage");
        check(helper, "Digger", left.getHoverName().getString(), "its name");
        check(helper, 0, left.getOrDefault(DataComponents.REPAIR_COST, 0), "its earlier work");
        check(helper, 4, in(grindstone, BOOKS).getCount(), "books left");
        helper.assertTrue(in(grindstone, RESULT).isEmpty(), "a second result: " + in(grindstone, RESULT));
        helper.assertEntityNotPresent(EntityType.EXPERIENCE_ORB);
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void onlyTheChosenOnesGo(GameTestHelper helper) {
        ServerPlayer player = player(helper, "chosen");
        GrindstoneMenu grindstone = grindstone(helper, player, with(helper, new ItemStack(Items.DIAMOND_PICKAXE),
                Map.of(Enchantments.EFFICIENCY, 5, Enchantments.UNBREAKING, 3)), new ItemStack(Items.BOOK, 2));
        helper.assertTrue(grindstone.clickMenuButton(player, button(helper, Enchantments.EFFICIENCY)), "not a button");
        check(helper, "unbreaking 3", levels(in(grindstone, RESULT)), "without Efficiency");
        // Shift takes a result again and again for as long as there is one: what was not chosen has to stay.
        grindstone.clicked(RESULT, 0, ClickType.QUICK_MOVE, player);
        check(helper, "efficiency 5", levels(in(grindstone, ITEM)), "the pickaxe");
        check(helper, 1, in(grindstone, BOOKS).getCount(), "books left");
        helper.assertTrue(in(grindstone, RESULT).isEmpty(), "a second result: " + in(grindstone, RESULT));
        check(helper, 1, player.getInventory().countItem(Items.ENCHANTED_BOOK), "enchanted books");
        helper.assertTrue(grindstone.clickMenuButton(player, button(helper, Enchantments.EFFICIENCY)), "not a button");
        check(helper, "efficiency 5", levels(in(grindstone, RESULT)), "the second book");
        grindstone.clicked(RESULT, 0, ClickType.QUICK_MOVE, player);
        check(helper, "", levels(in(grindstone, ITEM)), "the pickaxe at the end");
        helper.assertTrue(in(grindstone, BOOKS).isEmpty(), "a book is left");
        check(helper, 2, player.getInventory().countItem(Items.ENCHANTED_BOOK), "enchanted books at the end");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void allAndNone(GameTestHelper helper) {
        ServerPlayer player = player(helper, "none");
        GrindstoneMenu grindstone = grindstone(helper, player, with(helper, new ItemStack(Items.DIAMOND_PICKAXE),
                Map.of(Enchantments.EFFICIENCY, 5, Enchantments.UNBREAKING, 3)), new ItemStack(Items.BOOK));
        grindstone.clickMenuButton(player, BookChoice.ALL);
        helper.assertTrue(in(grindstone, RESULT).isEmpty(), "none is chosen: " + in(grindstone, RESULT));
        grindstone.clickMenuButton(player, button(helper, Enchantments.UNBREAKING));
        check(helper, "unbreaking 3", levels(in(grindstone, RESULT)), "one is chosen");
        grindstone.clickMenuButton(player, BookChoice.ALL);
        check(helper, "efficiency 5, unbreaking 3", levels(in(grindstone, RESULT)), "all are chosen");
        helper.succeed();
    }

    /** The choice is for one item: with the book gone for a moment it stays, and the next item starts with all. */
    @GameTest(template = "empty")
    public static void theChoiceIsForOneItem(GameTestHelper helper) {
        ServerPlayer player = player(helper, "one_item");
        ItemStack sword = with(helper, new ItemStack(Items.IRON_SWORD),
                Map.of(Enchantments.SHARPNESS, 2, Enchantments.UNBREAKING, 1));
        GrindstoneMenu grindstone = grindstone(helper, player, sword.copy(), new ItemStack(Items.BOOK));
        grindstone.clickMenuButton(player, button(helper, Enchantments.SHARPNESS));
        grindstone.getSlot(BOOKS).set(ItemStack.EMPTY);
        grindstone.getSlot(BOOKS).set(new ItemStack(Items.BOOK));
        check(helper, "unbreaking 1", levels(in(grindstone, RESULT)), "with another book");
        grindstone.getSlot(ITEM).set(ItemStack.EMPTY);
        grindstone.getSlot(ITEM).set(sword.copy());
        check(helper, "sharpness 2, unbreaking 1", levels(in(grindstone, RESULT)), "with the item put in again");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void aCurseStays(GameTestHelper helper) {
        ServerPlayer player = player(helper, "curse");
        GrindstoneMenu grindstone = grindstone(helper, player, with(helper, new ItemStack(Items.DIAMOND_HELMET),
                Map.of(Enchantments.PROTECTION, 4, Enchantments.BINDING_CURSE, 1)), new ItemStack(Items.BOOK));
        check(helper, "protection 4", levels(in(grindstone, RESULT)), "the book");
        helper.assertTrue(!grindstone.clickMenuButton(player, button(helper, Enchantments.BINDING_CURSE)),
                "a curse can be chosen");
        helper.assertTrue(!grindstone.clickMenuButton(player, 100_000), "a number of no enchantment is a button");
        helper.assertTrue(!grindstone.clickMenuButton(player, button(helper, Enchantments.SHARPNESS)),
                "an enchantment the item lacks is a button");
        grindstone.clicked(RESULT, 0, ClickType.PICKUP, player);
        check(helper, "binding_curse 1", levels(in(grindstone, ITEM)), "the helmet");
        GrindstoneMenu cursed = grindstone(helper, player, with(helper, new ItemStack(Items.DIAMOND_HELMET),
                Map.of(Enchantments.BINDING_CURSE, 1)), new ItemStack(Items.BOOK));
        helper.assertTrue(in(cursed, RESULT).isEmpty(), "a curse alone gives " + in(cursed, RESULT));
        helper.assertTrue(!cursed.clickMenuButton(player, BookChoice.ALL), "a curse alone has a button");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void anEnchantedBookIsSplit(GameTestHelper helper) {
        ServerPlayer player = player(helper, "split");
        ItemStack full = with(helper, new ItemStack(Items.ENCHANTED_BOOK),
                Map.of(Enchantments.FORTUNE, 3, Enchantments.LOOTING, 3));
        GrindstoneMenu grindstone = grindstone(helper, player, new ItemStack(Items.BOOK, 3), full);
        grindstone.clickMenuButton(player, button(helper, Enchantments.LOOTING));
        grindstone.clicked(RESULT, 0, ClickType.QUICK_MOVE, player);
        check(helper, "looting 3", levels(in(grindstone, BOOKS)), "the first book");
        check(helper, 2, in(grindstone, ITEM).getCount(), "plain books");
        grindstone.clickMenuButton(player, button(helper, Enchantments.LOOTING));
        grindstone.clicked(RESULT, 0, ClickType.QUICK_MOVE, player);
        helper.assertTrue(BookTransfer.isPlainBook(in(grindstone, BOOKS)), "the empty book is " + in(grindstone, BOOKS));
        check(helper, 2, player.getInventory().countItem(Items.ENCHANTED_BOOK), "enchanted books");
        helper.succeed();
    }

    /** What the slots take, and that a click with shift puts an item and books into them in either order. */
    @GameTest(template = "empty")
    public static void theSlotsTakeBooks(GameTestHelper helper) {
        ServerPlayer player = player(helper, "slots");
        for (boolean bookFirst : new boolean[] {true, false}) {
            player.getInventory().clearContent();
            player.getInventory().setItem(0, new ItemStack(Items.BOOK, 7));
            player.getInventory().setItem(1, with(helper, new ItemStack(Items.IRON_SWORD), Map.of(Enchantments.SHARPNESS, 1)));
            player.getInventory().setItem(2, new ItemStack(Items.PAPER));
            GrindstoneMenu grindstone = grindstone(helper, player, ItemStack.EMPTY, ItemStack.EMPTY);
            int hotbar = 30;
            grindstone.clicked(hotbar + 2, 0, ClickType.QUICK_MOVE, player);
            helper.assertTrue(in(grindstone, ITEM).isEmpty(), "paper went in");
            grindstone.clicked(hotbar + (bookFirst ? 0 : 1), 0, ClickType.QUICK_MOVE, player);
            grindstone.clicked(hotbar + (bookFirst ? 1 : 0), 0, ClickType.QUICK_MOVE, player);
            check(helper, 7, in(grindstone, bookFirst ? ITEM : BOOKS).getCount(), "books in the grindstone");
            check(helper, "sharpness 1", levels(in(grindstone, RESULT)), "the result, book first " + bookFirst);
            helper.assertTrue(!grindstone.getSlot(bookFirst ? BOOKS : ITEM).mayPlace(new ItemStack(Items.BOOK)),
                    "books fit beside books");
        }
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void theGamesOwnWorkStays(GameTestHelper helper) {
        ServerPlayer player = player(helper, "own");
        ItemStack sword = with(helper, new ItemStack(Items.IRON_SWORD), Map.of(Enchantments.SHARPNESS, 3));
        GrindstoneMenu alone = grindstone(helper, player, sword.copy(), ItemStack.EMPTY);
        helper.assertTrue(in(alone, RESULT).is(Items.IRON_SWORD), "alone: " + in(alone, RESULT));
        check(helper, "", levels(in(alone, RESULT)), "alone");
        alone.clicked(RESULT, 0, ClickType.PICKUP, player);
        helper.assertTrue(in(alone, ITEM).isEmpty(), "the sword is still there");
        ItemStack worn = sword.copy();
        worn.setDamageValue(200);
        GrindstoneMenu two = grindstone(helper, player, worn.copy(), worn.copy());
        helper.assertTrue(in(two, RESULT).is(Items.IRON_SWORD) && in(two, RESULT).getDamageValue() < 200,
                "two swords: " + in(two, RESULT));
        GrindstoneMenu plain = grindstone(helper, player, new ItemStack(Items.IRON_SWORD), new ItemStack(Items.BOOK));
        helper.assertTrue(in(plain, RESULT).isEmpty(), "a plain sword: " + in(plain, RESULT));
        helper.succeed();
    }
}
