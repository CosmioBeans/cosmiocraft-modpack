package io.github.cosmiobeans.cosmiocraft.gametest;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.links.ItemLinks;
import io.github.cosmiobeans.cosmiocraft.links.LinkPayload;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.alchemy.PotionContents;
import net.minecraft.world.item.alchemy.Potions;
import net.minecraft.world.item.component.ItemLore;
import net.minecraft.world.item.enchantment.Enchantments;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** Item links in chat, the server's side: which item a link shows, and the message with its links in place. */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class ItemLinkGameTests {
    private ItemLinkGameTests() {
    }

    private static ServerPlayer player(GameTestHelper helper, String name) {
        UUID uuid = UUID.nameUUIDFromBytes(("cosmiocraft links " + name).getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = FakePlayerFactory.get(helper.getLevel(), new GameProfile(uuid, "test_" + name));
        player.getInventory().clearContent();
        return player;
    }

    private static ItemStack usedSword(GameTestHelper helper) {
        ItemStack sword = new ItemStack(Items.DIAMOND_SWORD);
        sword.enchant(helper.getLevel().registryAccess().lookupOrThrow(Registries.ENCHANTMENT)
                .getOrThrow(Enchantments.SHARPNESS), 5);
        sword.set(DataComponents.CUSTOM_NAME, Component.literal("Biter"));
        sword.setDamageValue(7);
        return sword;
    }

    @GameTest(template = "empty")
    public static void anItemInTheInventoryIsReadThereAsItIs(GameTestHelper helper) {
        ServerPlayer player = player(helper, "inventory");
        ItemStack sword = usedSword(helper);
        player.getInventory().setItem(3, sword);
        List<ItemLinks.Link> links = ItemLinks.read(player, List.of(
                LinkPayload.Entry.inInventory("Biter", 3, sword),
                LinkPayload.Entry.inInventory("Nothing", 4, ItemStack.EMPTY),
                LinkPayload.Entry.inInventory("Nowhere", 999, ItemStack.EMPTY),
                LinkPayload.Entry.inInventory(" padded ", 3, sword)));
        helper.assertTrue(links.size() == 1, "links for an empty slot, a slot that is not there or a name no message holds: " + links.size());
        ItemStack linked = links.get(0).stack();
        helper.assertTrue(links.get(0).name().equals("Biter"), "the link has another name");
        helper.assertTrue(ItemStack.isSameItemSameComponents(linked, sword), "the linked item is not the one in the slot");
        helper.assertTrue(linked != sword, "the link holds the slot's own item, not a copy");
        player.getInventory().clearContent();
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void anItemOfTheOpenWindowIsReadByItsSlot(GameTestHelper helper) {
        ServerPlayer player = player(helper, "window");
        ItemStack bread = new ItemStack(Items.BREAD, 12);
        player.getInventory().setItem(0, bread);
        int window = player.containerMenu.containerId;
        // The first place of the hotbar is slot 36 of the player's own window.
        helper.assertTrue(ItemStack.matches(ItemLinks.held(player, window, 36), bread), "the slot's item is not read");
        helper.assertTrue(ItemLinks.held(player, window + 1, 36).isEmpty(), "a window that is not open gives an item");
        helper.assertTrue(ItemLinks.held(player, window, -1).isEmpty() && ItemLinks.held(player, window, 4000).isEmpty(),
                "a slot that is not there gives an item");
        player.getInventory().clearContent();
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void aSlotWithAnotherKindOfItemLinksThePlainItemThatWasSeen(GameTestHelper helper) {
        ServerPlayer player = player(helper, "other");
        player.getInventory().setItem(0, usedSword(helper));
        // The player's game saw bread in a slot that holds a sword on the server.
        List<ItemLinks.Link> links = ItemLinks.read(player, List.of(
                LinkPayload.Entry.inWindow("Bread", player.containerMenu.containerId, 36, new ItemStack(Items.BREAD, 7)),
                LinkPayload.Entry.inInventory("Bread", 0, new ItemStack(Items.BREAD, 7)),
                LinkPayload.Entry.inWindow("Bread", player.containerMenu.containerId, 4000, new ItemStack(Items.BREAD))));
        helper.assertTrue(links.size() == 3, "links: " + links.size());
        for (ItemLinks.Link link : links) {
            helper.assertTrue(ItemStack.matches(link.stack(), new ItemStack(Items.BREAD)),
                    "the link shows " + link.stack() + ", not one plain bread");
        }
        player.getInventory().clearContent();
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void anItemOutOfAListComesWithoutWhatUseGives(GameTestHelper helper) {
        ItemStack fresh = ItemLinks.fresh(usedSword(helper));
        helper.assertTrue(fresh.is(Items.DIAMOND_SWORD) && fresh.getCount() == 1, "another item");
        helper.assertFalse(fresh.isEnchanted(), "the enchantment stays");
        helper.assertFalse(fresh.has(DataComponents.CUSTOM_NAME), "the name stays");
        helper.assertTrue(fresh.getDamageValue() == 0, "the wear stays");
        helper.assertTrue(ItemStack.isSameItemSameComponents(fresh, new ItemStack(Items.DIAMOND_SWORD)),
                "not the item as it is made");
        // What makes an item the kind it is stays: a potion's kind.
        ItemStack potion = PotionContents.createItemStack(Items.POTION, Potions.SWIFTNESS);
        helper.assertTrue(ItemStack.isSameItemSameComponents(ItemLinks.fresh(potion.copyWithCount(3)), potion),
                "a potion loses its kind");
        helper.assertTrue(ItemLinks.fresh(ItemStack.EMPTY).isEmpty(), "nothing becomes something");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void anItemTooLargeLinksAsThePlainItem(GameTestHelper helper) {
        List<Component> lines = new ArrayList<>();
        for (int i = 0; i < 200; i++) {
            lines.add(Component.literal("x".repeat(100)));
        }
        ItemStack heavy = new ItemStack(Items.PAPER, 2);
        heavy.set(DataComponents.LORE, new ItemLore(lines));
        ItemStack sized = ItemLinks.sized(heavy, helper.getLevel().registryAccess());
        // Every item has lore, an empty one.
        helper.assertTrue(sized.is(Items.PAPER) && sized.getCount() == 2
                && sized.getOrDefault(DataComponents.LORE, ItemLore.EMPTY).lines().isEmpty(),
                "an item of more than " + ItemLinks.LARGEST + " bytes is linked whole");
        ItemStack light = new ItemStack(Items.PAPER);
        helper.assertTrue(ItemLinks.sized(light, helper.getLevel().registryAccess()) == light, "a small item is changed");
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void aMessageGetsItsLinks(GameTestHelper helper) {
        ItemStack bread = new ItemStack(Items.BREAD);
        List<ItemLinks.Link> links = List.of(new ItemLinks.Link("Bread", bread));
        Component message = ItemLinks.message("trade [Bread] for [afk] now", links);
        helper.assertTrue(message != null, "the message has no link");
        helper.assertTrue(message.getString().equals("trade [" + ItemLinks.PICTURE + "Bread] for [afk] now"),
                "the message reads: " + message.getString());
        ItemStack shown = ItemStack.EMPTY;
        String written = null;
        for (Component piece : message.getSiblings()) {
            HoverEvent hover = piece.getStyle().getHoverEvent();
            HoverEvent.ItemStackInfo info = hover == null ? null : hover.getValue(HoverEvent.Action.SHOW_ITEM);
            if (info != null) {
                shown = info.getItemStack();
                written = piece.getStyle().getInsertion();
            }
        }
        helper.assertTrue(ItemStack.matches(shown, bread), "the link does not show its item");
        helper.assertTrue("[Bread]".equals(written), "a click with Shift writes: " + written);
        helper.assertTrue(ItemLinks.message("no [afk] link", links) == null, "a message without a link is changed");
        helper.succeed();
    }
}
