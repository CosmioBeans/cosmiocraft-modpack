package io.github.cosmiobeans.cosmiocraft.gametest;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.enchanting.EnchantmentCaps;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.core.Holder;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestGenerator;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.gametest.framework.TestFunction;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.inventory.AnvilMenu;
import net.minecraft.world.item.EnchantedBookItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.item.enchantment.EnchantmentInstance;
import net.minecraft.world.item.enchantment.Enchantments;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * An anvil's price, never more than 39 levels and the game's own below that, and the levels it makes, up to the caps of
 * {@link EnchantmentCaps}.
 */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class AnvilGameTests {
    private AnvilGameTests() {
    }

    private static ServerPlayer player(GameTestHelper helper, String name) {
        UUID uuid = UUID.nameUUIDFromBytes(("cosmiocraft anvil " + name).getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = FakePlayerFactory.get(helper.getLevel(), new GameProfile(uuid, "anvil_" + name));
        player.getInventory().clearContent();
        player.getAbilities().instabuild = false;
        return player;
    }

    private static EnchantmentInstance enchantment(GameTestHelper helper, ResourceKey<Enchantment> key, int level) {
        return new EnchantmentInstance(helper.getLevel().registryAccess().lookupOrThrow(Registries.ENCHANTMENT)
                .getOrThrow(key), level);
    }

    private static ItemStack pickaxe(GameTestHelper helper, int efficiency, int unbreaking, int usedBefore, int damage) {
        ItemStack pickaxe = new ItemStack(Items.DIAMOND_PICKAXE);
        pickaxe.enchant(enchantment(helper, Enchantments.EFFICIENCY, efficiency).enchantment, efficiency);
        pickaxe.enchant(enchantment(helper, Enchantments.UNBREAKING, unbreaking).enchantment, unbreaking);
        pickaxe.set(DataComponents.REPAIR_COST, usedBefore);
        pickaxe.setDamageValue(damage);
        return pickaxe;
    }

    private static AnvilMenu anvil(ServerPlayer player, ItemStack left, ItemStack right) {
        AnvilMenu anvil = new AnvilMenu(5, player.getInventory());
        anvil.getSlot(AnvilMenu.INPUT_SLOT).set(left);
        anvil.getSlot(AnvilMenu.ADDITIONAL_SLOT).set(right);
        return anvil;
    }

    @GameTest(template = "empty")
    public static void aToolUsedOftenAtAnAnvilCostsTheMostAndNoMore(GameTestHelper helper) {
        ServerPlayer player = player(helper, "often");
        for (int usedBefore : new int[] {31, 63, Integer.MAX_VALUE}) {
            AnvilMenu anvil = anvil(player, pickaxe(helper, 3, 3, usedBefore, 1315), pickaxe(helper, 2, 2, 0, 0));
            ItemStack result = anvil.getSlot(AnvilMenu.RESULT_SLOT).getItem();
            helper.assertTrue(result.is(Items.DIAMOND_PICKAXE) && result.getDamageValue() == 0,
                    "used " + usedBefore + ": the anvil gives " + result);
            helper.assertTrue(anvil.getCost() == 39, "used " + usedBefore + ": the price is " + anvil.getCost());
            player.experienceLevel = 38;
            helper.assertTrue(!anvil.getSlot(AnvilMenu.RESULT_SLOT).mayPickup(player), "38 levels are enough");
            player.experienceLevel = 39;
            helper.assertTrue(anvil.getSlot(AnvilMenu.RESULT_SLOT).mayPickup(player), "39 levels are not enough");
        }
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void aLowerPriceIsTheGamesOwn(GameTestHelper helper) {
        AnvilMenu anvil = anvil(player(helper, "lower"), pickaxe(helper, 3, 3, 3, 1315), pickaxe(helper, 2, 2, 0, 0));
        // 3 for earlier work, 2 for the repair, 6 for Unbreaking III and 3 for Efficiency III.
        helper.assertTrue(anvil.getCost() == 14, "the price is " + anvil.getCost());
        helper.succeed();
    }

    /** The game refuses to enchant more than one item at a time with a price of 40. */
    @GameTest(template = "empty")
    public static void severalItemsAreStillRefused(GameTestHelper helper) {
        ItemStack several = pickaxe(helper, 1, 1, 0, 0);
        several.set(DataComponents.MAX_DAMAGE, null);
        several.set(DataComponents.DAMAGE, null);
        several.set(DataComponents.MAX_STACK_SIZE, 16);
        several.setCount(4);
        ItemStack book = EnchantedBookItem.createForEnchantment(enchantment(helper, Enchantments.EFFICIENCY, 4));
        AnvilMenu anvil = anvil(player(helper, "several"), several, book);
        helper.assertTrue(anvil.getSlot(AnvilMenu.RESULT_SLOT).getItem().isEmpty(), "four items are enchanted for one book");
        helper.succeed();
    }

    /** Quark sets a price of its own for an ancient tome, above 39 levels from the second level past the game's. */
    @GameTest(template = "empty")
    public static void aPriceAnotherModSetsIsHeldToo(GameTestHelper helper) {
        AnvilMenu anvil = anvil(player(helper, "set"), pickaxe(helper, 3, 3, 0, 0), ItemStack.EMPTY);
        anvil.setMaximumCost(110);
        helper.assertTrue(anvil.getCost() == 39, "a price of 110 is " + anvil.getCost());
        anvil.setMaximumCost(30);
        helper.assertTrue(anvil.getCost() == 30, "a price of 30 is " + anvil.getCost());
        helper.succeed();
    }

    /** The level an anvil makes of two books, which hold any enchantment. */
    private static int combined(GameTestHelper helper, ResourceKey<Enchantment> key, int left, int right) {
        ItemStack result = anvil(player(helper, "books"),
                EnchantedBookItem.createForEnchantment(enchantment(helper, key, left)),
                EnchantedBookItem.createForEnchantment(enchantment(helper, key, right)))
                .getSlot(AnvilMenu.RESULT_SLOT).getItem();
        return EnchantmentHelper.getEnchantmentsForCrafting(result)
                .getLevel(enchantment(helper, key, 1).enchantment);
    }

    @GameTest(template = "empty")
    public static void twoOfOneLevelMakeTheNextUpToTen(GameTestHelper helper) {
        for (ResourceKey<Enchantment> key : List.of(Enchantments.EFFICIENCY, Enchantments.FORTUNE,
                Enchantments.LOOTING, Enchantments.UNBREAKING, Enchantments.PROTECTION, Enchantments.FIRE_ASPECT)) {
            for (int level = 1; level <= 10; level++) {
                int made = combined(helper, key, level, level);
                helper.assertTrue(made == Math.min(level + 1, 10),
                        "two of " + key.location() + " " + level + " make " + made);
            }
            helper.assertTrue(combined(helper, key, 7, 4) == 7, key.location() + " 7 and 4 don't make 7");
        }
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void aToolTakesTheHigherLevelAndTheRepair(GameTestHelper helper) {
        ServerPlayer player = player(helper, "tools");
        AnvilMenu anvil = anvil(player, pickaxe(helper, 7, 3, 0, 1315), pickaxe(helper, 7, 3, 0, 0));
        ItemStack result = anvil.getSlot(AnvilMenu.RESULT_SLOT).getItem();
        int efficiency = result.getEnchantmentLevel(enchantment(helper, Enchantments.EFFICIENCY, 1).enchantment);
        int unbreaking = result.getEnchantmentLevel(enchantment(helper, Enchantments.UNBREAKING, 1).enchantment);
        helper.assertTrue(efficiency == 8 && unbreaking == 4,
                "Efficiency " + efficiency + ", Unbreaking " + unbreaking);
        helper.assertTrue(result.getDamageValue() == 0, "the tool is not repaired");
        // An enchantment of another tool's kind stays off it, at any level.
        ItemStack looting = EnchantedBookItem.createForEnchantment(enchantment(helper, Enchantments.LOOTING, 6));
        helper.assertTrue(anvil(player, pickaxe(helper, 7, 3, 0, 0), looting).getSlot(AnvilMenu.RESULT_SLOT).getItem()
                .isEmpty(), "a pickaxe takes Looting");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void enchantmentsThatEndSoonerDo(GameTestHelper helper) {
        Map<ResourceKey<Enchantment>, Integer> caps = Map.of(Enchantments.SILK_TOUCH, 1, Enchantments.MENDING, 1,
                Enchantments.INFINITY, 1, Enchantments.DEPTH_STRIDER, 3, Enchantments.SWIFT_SNEAK, 5,
                Enchantments.QUICK_CHARGE, 5, Enchantments.LURE, 5, Enchantments.THORNS, 7, Enchantments.BREACH, 7);
        caps.forEach((key, cap) -> {
            int made = combined(helper, key, cap, cap);
            helper.assertTrue(made == cap, "two of " + key.location() + " " + cap + " make " + made);
            if (cap > 1) {
                made = combined(helper, key, cap - 1, cap - 1);
                helper.assertTrue(made == cap, "two of " + key.location() + " " + (cap - 1) + " make " + made);
            }
        });
        // The enchantments of other mods, which this server doesn't have.
        helper.assertTrue(EnchantmentCaps.cap(ResourceLocation.parse("the_bumblezone:neurotoxins"), 2) == 2
                && EnchantmentCaps.cap(ResourceLocation.parse("twilightforest:destruction"), 3) == 3
                && EnchantmentCaps.cap(ResourceLocation.parse("create:potato_recovery"), 3) == 7
                && EnchantmentCaps.cap(ResourceLocation.parse("create:capacity"), 3) == 10
                && EnchantmentCaps.cap(ResourceLocation.parse("some_mod:enchantment"), 12) == 12,
                "the caps of other mods' enchantments");
        helper.succeed();
    }

    /** The game's own anvil lowers a level above its cap when both items have the enchantment. */
    @GameTest(template = "empty")
    public static void aLevelAboveTheCapIsKept(GameTestHelper helper) {
        helper.assertTrue(combined(helper, Enchantments.DEPTH_STRIDER, 4, 3) == 4, "the left one's level is lowered");
        helper.assertTrue(combined(helper, Enchantments.DEPTH_STRIDER, 3, 4) == 4, "the right one's level is lowered");
        helper.assertTrue(combined(helper, Enchantments.DEPTH_STRIDER, 4, 4) == 4, "two above the cap make the next");
        helper.assertTrue(combined(helper, Enchantments.EFFICIENCY, 12, 12) == 12, "two of 12 don't stay 12");
        helper.succeed();
    }

    /** With Quark in the run's mods folder, every test above runs with Quark at the anvil too, and so does this one. */
    @GameTestGenerator
    public static List<TestFunction> testsWithQuark() {
        List<TestFunction> tests = new ArrayList<>();
        if (ModList.get().isLoaded("quark")) {
            tests.add(new TestFunction("cosmiocraftanvil", "anvilgametests.ancienttomesgotothecap",
                    CosmioCraft.MOD_ID + ":empty", 400, 0L, true, AnvilGameTests::ancientTomesGoToTheCap));
        }
        return tests;
    }

    private static Object quarksTome(String method, Holder<Enchantment> enchantment) {
        try {
            return Class.forName("org.violetmoon.quark.content.tools.item.AncientTomeItem")
                    .getMethod(method, Holder.class).invoke(null, enchantment);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void ancientTomesGoToTheCap(GameTestHelper helper) {
        ServerPlayer player = player(helper, "tomes");
        Map<ResourceKey<Enchantment>, Integer> caps = Map.of(Enchantments.EFFICIENCY, 10, Enchantments.FORTUNE, 10,
                Enchantments.LURE, 5);
        caps.forEach((key, cap) -> {
            Holder<Enchantment> enchantment = enchantment(helper, key, 1).enchantment;
            for (int level = 1; level <= cap; level++) {
                AnvilMenu anvil = anvil(player,
                        EnchantedBookItem.createForEnchantment(new EnchantmentInstance(enchantment, level)),
                        (ItemStack) quarksTome("getEnchantedItemStack", enchantment));
                int made = EnchantmentHelper.getEnchantmentsForCrafting(anvil.getSlot(AnvilMenu.RESULT_SLOT).getItem())
                        .getLevel(enchantment);
                helper.assertTrue(made == (level < cap ? level + 1 : 0),
                        "a tome makes " + key.location() + " " + made + " of " + level);
                helper.assertTrue(anvil.getCost() <= 39, "a tome on level " + level + " costs " + anvil.getCost());
            }
            Component text = (Component) quarksTome("getFullTooltipText", enchantment);
            Object highest = ((TranslatableContents) text.getContents()).getArgs()[1];
            helper.assertTrue(highest.equals(Component.translatable("enchantment.level." + cap)),
                    "the tome of " + key.location() + " names " + highest);
        });
        helper.succeed();
    }
}
