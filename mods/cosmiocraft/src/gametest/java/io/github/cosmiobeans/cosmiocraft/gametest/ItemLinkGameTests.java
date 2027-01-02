package io.github.cosmiobeans.cosmiocraft.gametest;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.links.ItemLinks;
import io.github.cosmiobeans.cosmiocraft.links.LinkPayload;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.alchemy.PotionContents;
import net.minecraft.world.item.alchemy.Potions;
import net.minecraft.world.item.component.ItemLore;
import net.minecraft.world.item.enchantment.Enchantments;
import net.minecraft.world.level.GameRules;
import net.neoforged.neoforge.common.CommonHooks;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * Links in chat, the server's side: which item a link shows, the web addresses that become links, and the message
 * with its links in place.
 */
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
        Component message = ItemLinks.message("trade [Bread] for [afk] now", links, true, name -> null);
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
        helper.assertTrue(ItemLinks.message("no [afk] link", links, true, name -> null) == null, "a message without a link is changed");
        helper.succeed();
    }

    /** The pages a message's web links open, in their order; each link is checked to show and to write its address. */
    private static List<String> pages(GameTestHelper helper, Component message) {
        List<String> pages = new ArrayList<>();
        for (Component piece : message.getSiblings()) {
            ClickEvent click = piece.getStyle().getClickEvent();
            if (click == null) {
                continue;
            }
            helper.assertTrue(click.getAction() == ClickEvent.Action.OPEN_URL, "a click on a link does: " + click.getAction());
            HoverEvent hover = piece.getStyle().getHoverEvent();
            Component shown = hover == null ? null : hover.getValue(HoverEvent.Action.SHOW_TEXT);
            helper.assertTrue(shown != null && shown.getString().equals(click.getValue()),
                    "the mouse over a link does not show the address it opens");
            helper.assertTrue(piece.getString().equals(piece.getStyle().getInsertion()),
                    "a click with Shift writes: " + piece.getStyle().getInsertion());
            helper.assertTrue(piece.getStyle().isUnderlined() && piece.getStyle().getColor() != null
                    && piece.getStyle().getColor().getValue() == WebLinks.COLOR, "a link does not look like one");
            pages.add(click.getValue());
        }
        return pages;
    }

    @GameTest(template = "empty")
    public static void aWebAddressInAMessageIsALink(GameTestHelper helper) {
        List<ItemLinks.Link> links = List.of(new ItemLinks.Link("Bread", new ItemStack(Items.BREAD)));
        String raw = "[Bread] is on www.example.com/bread, see https://example.com.";
        Component message = ItemLinks.message(raw, links, true, name -> null);
        helper.assertTrue(message != null, "the message has no link");
        // A link's text is its address as it was written: the message reads as it did.
        helper.assertTrue(message.getString().equals(raw.replace("[Bread]", "[" + ItemLinks.PICTURE + "Bread]")),
                "the message reads: " + message.getString());
        helper.assertTrue(pages(helper, message).equals(List.of("https://www.example.com/bread", "https://example.com")),
                "the links open: " + pages(helper, message));
        Component alone = ItemLinks.message("https://example.com/a", List.of(), true, name -> null);
        helper.assertTrue(alone != null && pages(helper, alone).equals(List.of("https://example.com/a")),
                "an address without an item link beside it is no link");
        helper.assertTrue(ItemLinks.message("pack 1.12.5, file.txt, example.com", List.of(), true, name -> null) == null,
                "a message without an address is changed");
        // With the rule off the item links stay and an address is text.
        Component off = ItemLinks.message(raw, links, false, name -> null);
        helper.assertTrue(off != null && pages(helper, off).isEmpty(), "an address is a link with the rule off");
        helper.assertTrue(ItemLinks.message("https://example.com/a", List.of(), false, name -> null) == null,
                "a message is changed with the rule off");
        helper.succeed();
    }

    /** The place links of a message, each as the text that it copies and the text that a click with Shift writes. */
    private static List<String> places(Component message) {
        List<String> places = new ArrayList<>();
        for (Component piece : message.toFlatList()) {
            ClickEvent click = piece.getStyle().getClickEvent();
            if (click != null && click.getAction() == ClickEvent.Action.COPY_TO_CLIPBOARD) {
                places.add(click.getValue() + " " + piece.getStyle().getInsertion());
            }
        }
        return places;
    }

    @GameTest(template = "empty")
    public static void coordinatesInAMessageAreALink(GameTestHelper helper) {
        ServerPlayer player = player(helper, "places");
        String raw = "iron at {120, 64, -340}, see www.example.com";
        // The way a player's message takes: NeoForge's chat event, with the mod's listener on it.
        Component sent = CommonHooks.onServerChatSubmittedEvent(player, raw, Component.literal(raw));
        helper.assertTrue(sent != null && sent.getString().equals("iron at [120, 64, -340], see www.example.com"),
                "the message reads: " + (sent == null ? null : sent.getString()));
        helper.assertTrue(places(sent).equals(List.of("120 64 -340 {120 64 -340 overworld}")), "the links: " + places(sent));
        helper.assertTrue(pages(helper, sent).equals(List.of("https://www.example.com")), "the address beside it is no link");
        // Another dimension is named, whoever writes from where.
        raw = "{15 -42 the_nether}";
        sent = CommonHooks.onServerChatSubmittedEvent(player, raw, Component.literal(raw));
        helper.assertTrue(sent != null && sent.getString().endsWith(" [15, -42]") && sent.getString().length() > 10,
                "the message reads: " + (sent == null ? null : sent.getString()));
        helper.assertTrue(places(sent).equals(List.of("15 -42 {15 -42 the_nether}")), "the links: " + places(sent));
        for (String text : List.of("{15 -42 no_such_world}", "15 -42", "{x y}")) {
            sent = CommonHooks.onServerChatSubmittedEvent(player, text, Component.literal(text));
            helper.assertTrue(sent != null && sent.getString().equals(text) && places(sent).isEmpty(), "a link out of " + text);
        }
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void theGameRuleSwitchesWebLinksInTheChat(GameTestHelper helper) {
        ServerPlayer player = player(helper, "web");
        String raw = "the map: https://example.com/map";
        GameRules.BooleanValue rule = helper.getLevel().getServer().getGameRules().getRule(WebLinks.rule());
        helper.assertTrue(rule != null && rule.get(), "the game rule chatWebLinks is not there, or off as a world starts");
        try {
            // The way a player's message takes: NeoForge's chat event, with the mod's listener on it.
            Component sent = CommonHooks.onServerChatSubmittedEvent(player, raw, Component.literal(raw));
            helper.assertTrue(sent != null && sent.getString().equals(raw) && pages(helper, sent).equals(List.of("https://example.com/map")),
                    "a player's message comes without its link");
            rule.set(false, helper.getLevel().getServer());
            sent = CommonHooks.onServerChatSubmittedEvent(player, raw, Component.literal(raw));
            helper.assertTrue(sent != null && sent.getString().equals(raw) && pages(helper, sent).isEmpty(),
                    "a player's message has a link with the rule off");
        } finally {
            rule.set(true, helper.getLevel().getServer());
        }
        helper.succeed();
    }
}
