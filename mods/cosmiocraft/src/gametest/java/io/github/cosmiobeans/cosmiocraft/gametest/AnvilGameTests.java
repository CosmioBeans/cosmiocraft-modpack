package io.github.cosmiobeans.cosmiocraft.gametest;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.inventory.AnvilMenu;
import net.minecraft.world.item.EnchantedBookItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentInstance;
import net.minecraft.world.item.enchantment.Enchantments;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** An anvil's price: never more than 39 levels, and the game's own below that. */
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
}
