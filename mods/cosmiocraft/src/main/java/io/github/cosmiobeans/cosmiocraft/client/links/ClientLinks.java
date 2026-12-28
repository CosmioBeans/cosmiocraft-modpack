package io.github.cosmiobeans.cosmiocraft.client.links;

import com.mojang.blaze3d.platform.InputConstants;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import io.github.cosmiobeans.cosmiocraft.links.LinkPayload;
import io.github.cosmiobeans.cosmiocraft.links.LinkText;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.Style;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ClientChatEvent;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.event.RenderTooltipEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.client.settings.KeyConflictContext;
import net.neoforged.neoforge.client.settings.KeyModifier;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.network.PacketDistributor;
import org.lwjgl.glfw.GLFW;

/**
 * Item links in chat, a player's side (the server's is {@code ItemLinks}).
 *
 * <p><b>The key</b> (Shift+T in a window, the place of Quark's item sharing, which the pack turns off) links the
 * item under the mouse. Under the mouse is any item whose description the game is showing: {@link #onDescription}
 * hears of every description drawn with its item, whoever draws it, so the key works in an inventory, a chest, a
 * backpack and a recipe viewer's list alike, with no code for any of them. The recipe book draws its descriptions
 * without their item and tells of it itself ({@code RecipeBookPageMixin}). The link goes out as a chat message of
 * its own, since opening the chat line would close the window.
 *
 * <p><b>Sending.</b> A link is the item's name in brackets in the message; right before a message leaves,
 * {@link #onSend} tells the server which items its names stand for. An item in one of the player's slots is named
 * by its slot and read there by the server; any other item is sent along, and the server takes from it what an
 * item gains in use.
 *
 * <p><b>In chat</b> a click on a link opens the item's recipes in EMI, the other mouse button what it is used
 * in; with Shift the game writes the link's text into the chat line, and this class remembers the item for
 * it. Render thread only.
 */
public final class ClientLinks {
    /** A description drawn this long ago is still under the mouse: a few frames, slow ones too. */
    private static final long SHOWN_NANOS = 250_000_000L;
    /** A held key sends one link, not one for every repeat of the keyboard. */
    private static final long AGAIN_NANOS = 500_000_000L;
    private static final int REMEMBERED = 64;
    private static final int RECENT = 6;
    static final KeyMapping KEY = new KeyMapping("key.cosmiocraft.link_item", KeyConflictContext.GUI, KeyModifier.SHIFT,
            InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_T, "key.categories.inventory");

    /** Names and their items: of links picked from the list, sent by the key or clicked in chat, newest last. */
    private static final Map<String, ItemStack> KNOWN = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, ItemStack> eldest) {
            return size() > REMEMBERED;
        }
    };
    /** For the message about to leave: the names of items in the player's own slots, and where. */
    private static final Map<String, LinkPayload.Entry> HELD = new HashMap<>();
    private static final List<ItemStack> RECENTLY = new ArrayList<>();
    private static ItemStack shown = ItemStack.EMPTY;
    private static long shownAt;
    private static WeakReference<Screen> shownIn = new WeakReference<>(null);
    private static long sentAt;

    private ClientLinks() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener(RegisterKeyMappingsEvent.class, event -> event.register(KEY));
        NeoForge.EVENT_BUS.addListener(RenderTooltipEvent.Pre.class, ClientLinks::onDescription);
        NeoForge.EVENT_BUS.addListener(ScreenEvent.KeyPressed.Pre.class, ClientLinks::onKey);
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, ClientChatEvent.class, ClientLinks::onSend);
        NeoForge.EVENT_BUS.addListener(ScreenEvent.MouseButtonPressed.Pre.class, ClientLinks::onClick);
        NeoForge.EVENT_BUS.addListener(ClientPlayerNetworkEvent.LoggingOut.class, event -> forget());
        ChatLinkList.register();
    }

    /** Whether the server the player is on makes links. */
    static boolean onServer() {
        ClientPacketListener connection = Minecraft.getInstance().getConnection();
        return connection != null && connection.hasChannel(LinkPayload.TYPE);
    }

    /** Whether a name in brackets will be a link in a message sent now. */
    static boolean isLink(String name) {
        return HELD.containsKey(name) || KNOWN.containsKey(name) || !LinkNames.only(name).isEmpty();
    }

    /** Keeps an item for its name, for a message that names it later, and as one of the last few linked. */
    static void remember(String name, ItemStack stack) {
        ItemStack one = stack.copyWithCount(1);
        KNOWN.put(name, one);
        RECENTLY.removeIf(other -> ItemStack.isSameItemSameComponents(other, one));
        RECENTLY.add(0, one);
        while (RECENTLY.size() > RECENT) {
            RECENTLY.remove(RECENTLY.size() - 1);
        }
    }

    /** The last few items linked, newest first. */
    static List<ItemStack> recent() {
        return RECENTLY;
    }

    /** The player's setting: off, this game makes no links, and still shows the ones that others send. */
    static boolean on() {
        return ClientSettings.ITEM_LINKS.get();
    }

    private static void forget() {
        KNOWN.clear();
        HELD.clear();
        RECENTLY.clear();
        shown = ItemStack.EMPTY;
    }

    private static void onDescription(RenderTooltipEvent.Pre event) {
        described(event.getItemStack());
    }

    /** An item's description is being drawn in the open screen: that item is under the mouse. */
    public static void described(ItemStack stack) {
        if (!stack.isEmpty()) {
            shown = stack;
            shownAt = System.nanoTime();
            Screen screen = Minecraft.getInstance().screen;
            if (shownIn.get() != screen) {
                shownIn = new WeakReference<>(screen);
            }
        }
    }

    private static void onKey(ScreenEvent.KeyPressed.Pre event) {
        Screen screen = event.getScreen();
        Minecraft minecraft = Minecraft.getInstance();
        LocalPlayer player = minecraft.player;
        if (player == null || screen instanceof ChatScreen || !on()
                || !KEY.isActiveAndMatches(InputConstants.getKey(event.getKeyCode(), event.getScanCode()))
                || Typing.now()) {
            return;
        }
        ItemStack stack = underMouse(screen);
        if (stack.isEmpty()) {
            return;
        }
        event.setCanceled(true);
        long now = System.nanoTime();
        if (now - sentAt < AGAIN_NANOS) {
            return;
        }
        sentAt = now;
        if (!onServer()) {
            minecraft.gui.setOverlayMessage(Component.translatable("cosmiocraft.links.no_server"), false);
            return;
        }
        String name = LinkText.name(stack.getHoverName().getString());
        if (name.isEmpty()) {
            return;
        }
        HELD.put(name, where(screen, stack, name, player));
        remember(name, stack);
        player.connection.sendChat("[" + name + "]");
        // A message another mod has stopped leaves its slot behind; it is not for the next message.
        HELD.clear();
    }

    /** The item under the mouse: the one whose description is showing, or the one in the slot, or a recipe viewer's. */
    private static ItemStack underMouse(Screen screen) {
        if (!shown.isEmpty() && shownIn.get() == screen && System.nanoTime() - shownAt < SHOWN_NANOS) {
            return shown;
        }
        if (screen instanceof AbstractContainerScreen<?> window) {
            Slot slot = window.getSlotUnderMouse();
            if (slot != null && slot.hasItem()) {
                return slot.getItem();
            }
        }
        return ModList.get().isLoaded("emi") ? EmiLinks.underMouse() : ItemStack.EMPTY;
    }

    /** Where the server finds the item: in a slot of the player's, or nowhere, and then the item goes along. */
    private static LinkPayload.Entry where(Screen screen, ItemStack stack, String name, LocalPlayer player) {
        if (screen instanceof AbstractContainerScreen<?> window) {
            Slot slot = window.getSlotUnderMouse();
            if (slot != null && slot.hasItem() && ItemStack.isSameItemSameComponents(slot.getItem(), stack)) {
                if (slot.container == player.getInventory()) {
                    // The place is looked up, not asked of the slot: the creative inventory's slots number theirs anew.
                    Inventory inventory = player.getInventory();
                    for (int place = 0; place < inventory.getContainerSize(); place++) {
                        if (inventory.getItem(place) == slot.getItem()) {
                            return LinkPayload.Entry.inInventory(name, place, stack);
                        }
                    }
                } else if (!(screen instanceof CreativeModeInventoryScreen)) {
                    // The creative inventory's own slots are the game's and have no number the server knows.
                    return LinkPayload.Entry.inWindow(name, window.getMenu().containerId, slot.index, stack);
                }
            }
        }
        return LinkPayload.Entry.ofCatalogue(name, stack);
    }

    private static void onSend(ClientChatEvent event) {
        List<LinkText.Token> tokens = LinkText.tokens(event.getMessage());
        List<LinkPayload.Entry> links = new ArrayList<>();
        if (!tokens.isEmpty() && on() && onServer()) {
            for (LinkText.Token token : tokens) {
                if (links.size() == LinkText.MOST) {
                    break;
                }
                String name = token.name();
                LinkPayload.Entry held = HELD.get(name);
                ItemStack stack = held != null ? ItemStack.EMPTY : KNOWN.containsKey(name) ? KNOWN.get(name)
                        : LinkNames.only(name);
                if (held != null) {
                    links.add(held);
                } else if (!stack.isEmpty()) {
                    links.add(LinkPayload.Entry.ofCatalogue(name, stack));
                }
            }
        }
        HELD.clear();
        if (!links.isEmpty()) {
            PacketDistributor.sendToServer(new LinkPayload(links));
        }
    }

    private static void onClick(ScreenEvent.MouseButtonPressed.Pre event) {
        if (!(event.getScreen() instanceof ChatScreen) || event.getButton() > 1) {
            return;
        }
        Style style = Minecraft.getInstance().gui.getChat().getClickedComponentStyleAt(event.getMouseX(), event.getMouseY());
        ItemStack stack = item(style);
        if (stack.isEmpty()) {
            return;
        }
        if (style.getInsertion() != null) {
            List<LinkText.Token> tokens = LinkText.tokens(style.getInsertion());
            if (tokens.size() == 1) {
                remember(tokens.get(0).name(), stack);
            }
        }
        if (!Screen.hasShiftDown() && ModList.get().isLoaded("emi") && EmiLinks.show(stack, event.getButton() == 1)) {
            event.setCanceled(true);
        }
    }

    /** The item a piece of chat shows when the mouse is over it, or the empty item. */
    static ItemStack item(Style style) {
        HoverEvent hover = style == null ? null : style.getHoverEvent();
        HoverEvent.ItemStackInfo info = hover == null ? null : hover.getValue(HoverEvent.Action.SHOW_ITEM);
        return info == null ? ItemStack.EMPTY : info.getItemStack();
    }
}
