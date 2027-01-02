package io.github.cosmiobeans.cosmiocraft.links;

import io.netty.buffer.ByteBuf;
import io.netty.buffer.Unpooled;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.ChatFormatting;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.item.ItemStack;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.ServerChatEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.network.connection.ConnectionType;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/**
 * Item links in chat, the server's side. A player's game names the items of its next chat message
 * ({@link LinkPayload}); when the message comes, each name in brackets that has an item becomes a link: the item's
 * name in its own color, with the item's description when the mouse is over it. Every player sees it, in the
 * language of their own game, and the message goes the way of every chat message, so what guards and reads chat
 * still does (the game's own guard against a flood of messages, the server's log).
 *
 * <p>What a link shows is decided here, not by the game that asked:
 * <ul>
 * <li>an item the player has, in the inventory or in the open window, is read from there, as it is (where the slot
 * holds another kind of item than the player's game saw, the link is the plain item of the kind it saw);
 * <li>an item out of a list (a recipe viewer, the recipe book) need not be had, and comes without what an item
 * gains in use (enchantments, wear, a name, contents), so no link shows gear nobody has;
 * <li>an item whose data is larger than {@link #LARGEST} bytes links as the plain item.
 * </ul>
 *
 * <p>The same listener makes the links of the web addresses in a message ({@link WebLinks}) and of its places
 * ({@link PlaceLinks}), which need nothing from the player's game, so a message gets all three kinds in one pass.
 */
public final class ItemLinks {
    /** A message's links wait this many ticks for the message; it follows them at once. */
    private static final int FRESH_TICKS = 100;
    /** The most bytes of an item a link carries to every player. */
    public static final int LARGEST = 8192;
    /** Room for the item's small picture in front of its name; a player's game draws it there. */
    public static final String PICTURE = "   ";
    /** What an item gains in use. An item out of a list links without these. */
    private static final List<DataComponentType<?>> GAINED = List.of(DataComponents.ENCHANTMENTS, DataComponents.DAMAGE,
            DataComponents.CUSTOM_NAME, DataComponents.LORE, DataComponents.REPAIR_COST, DataComponents.UNBREAKABLE,
            DataComponents.ATTRIBUTE_MODIFIERS, DataComponents.TRIM, DataComponents.CONTAINER,
            DataComponents.BUNDLE_CONTENTS, DataComponents.CHARGED_PROJECTILES);
    private static final Map<UUID, Waiting> WAITING = new HashMap<>();

    /** One link of a message: the name between its brackets, and the item. */
    public record Link(String name, ItemStack stack) {
    }

    private record Waiting(List<Link> links, int tick) {
    }

    private ItemLinks() {
    }

    public static void register() {
        // After mods that cancel a message; a message another mod has rewritten is left as that mod made it.
        NeoForge.EVENT_BUS.addListener(EventPriority.LOW, ItemLinks::onChat);
        NeoForge.EVENT_BUS.addListener(PlayerEvent.PlayerLoggedOutEvent.class,
                event -> WAITING.remove(event.getEntity().getUUID()));
        NeoForge.EVENT_BUS.addListener(ServerStoppedEvent.class, event -> WAITING.clear());
    }

    /** The links of a player's next message have come. Server thread. */
    public static void received(LinkPayload payload, IPayloadContext context) {
        if (context.player() instanceof ServerPlayer player) {
            List<Link> links = read(player, payload.links());
            if (links.isEmpty()) {
                WAITING.remove(player.getUUID());
            } else {
                WAITING.put(player.getUUID(), new Waiting(links, player.server.getTickCount()));
            }
        }
    }

    private static void onChat(ServerChatEvent event) {
        ServerPlayer player = event.getPlayer();
        Waiting waiting = WAITING.remove(player.getUUID());
        if (!event.getMessage().getString().equals(event.getRawText())) {
            return;
        }
        List<Link> links = waiting != null && player.server.getTickCount() - waiting.tick() <= FRESH_TICKS
                ? waiting.links() : List.of();
        Component message = message(event.getRawText(), links, WebLinks.on(player.server),
                PlaceLinks.of(player));
        if (message != null) {
            event.setMessage(message);
        }
    }

    /** The items a player's game named, each as the server finds it. A name whose item is not there is left out. */
    public static List<Link> read(ServerPlayer player, List<LinkPayload.Entry> entries) {
        List<Link> links = new ArrayList<>();
        for (LinkPayload.Entry entry : entries) {
            if (links.size() == LinkText.MOST) {
                break;
            }
            String name = entry.name();
            if (name.isEmpty() || !name.equals(LinkText.name(name))) {
                continue;
            }
            ItemStack stack;
            if (entry.container() == LinkPayload.Entry.CATALOGUE) {
                stack = fresh(entry.stack());
            } else {
                stack = held(player, entry.container(), entry.slot());
                // Another kind of item than the player's game saw in that slot: not the slot that was meant.
                if (!entry.stack().isEmpty() && !stack.is(entry.stack().getItem())) {
                    stack = fresh(entry.stack());
                }
            }
            if (!stack.isEmpty()) {
                links.add(new Link(name, sized(stack, player.registryAccess())));
            }
        }
        return links;
    }

    /** A copy of the item the player has in that slot of the open window or of the inventory, or the empty item. */
    public static ItemStack held(ServerPlayer player, int container, int slot) {
        if (container == LinkPayload.Entry.INVENTORY) {
            return slot >= 0 && slot < player.getInventory().getContainerSize()
                    ? player.getInventory().getItem(slot).copy() : ItemStack.EMPTY;
        }
        AbstractContainerMenu menu = player.containerMenu;
        return menu.containerId == container && slot >= 0 && slot < menu.slots.size()
                ? menu.getSlot(slot).getItem().copy() : ItemStack.EMPTY;
    }

    /** One of an item out of a list, as it is before any use: {@link #GAINED} set back to what the item starts with. */
    public static ItemStack fresh(ItemStack stack) {
        if (stack.isEmpty()) {
            return ItemStack.EMPTY;
        }
        ItemStack fresh = stack.copyWithCount(1);
        for (DataComponentType<?> type : GAINED) {
            reset(fresh, type);
        }
        return fresh;
    }

    private static <T> void reset(ItemStack stack, DataComponentType<T> type) {
        stack.set(type, stack.getItem().components().get(type));
    }

    /** The item, or the plain item of its kind when its data is more than {@link #LARGEST} bytes. */
    public static ItemStack sized(ItemStack stack, RegistryAccess registries) {
        ByteBuf bytes = Unpooled.buffer();
        try {
            ItemStack.OPTIONAL_STREAM_CODEC.encode(new RegistryFriendlyByteBuf(bytes, registries, ConnectionType.NEOFORGE), stack);
            return bytes.writerIndex() <= LARGEST ? stack : new ItemStack(stack.getItem(), stack.getCount());
        } finally {
            bytes.release();
        }
    }

    /**
     * The message with its links in place: each name in brackets that has an item, and in the text between them the
     * places ({@link PlaceLinks}) and, where {@code web} says so, the web addresses ({@link WebLinks}). Null when the
     * message has none of them.
     */
    public static Component message(String raw, List<Link> links, boolean web, PlaceLinks.Dimensions dimensions) {
        List<String> names = new ArrayList<>();
        for (Link link : links) {
            names.add(link.name());
        }
        List<LinkText.Piece> pieces = LinkText.pieces(raw, names);
        boolean linked = pieces != null;
        if (pieces == null) {
            pieces = List.of(new LinkText.Piece(raw, -1));
        }
        MutableComponent message = Component.empty();
        for (LinkText.Piece piece : pieces) {
            if (piece.text() == null) {
                message.append(link(links.get(piece.link())));
            } else {
                linked |= PlaceLinks.append(message, piece.text(), web, dimensions);
            }
        }
        return linked ? message : null;
    }

    /**
     * A link: the item's name in brackets as the game writes an item in chat (its rarity's color, the item when the
     * mouse is over it), with room for its picture after the opening bracket. A click with Shift writes the link's
     * text into the chat line, as the game does for a player's name.
     */
    public static MutableComponent link(Link link) {
        ItemStack stack = link.stack();
        MutableComponent name = Component.empty().append(stack.getHoverName());
        if (stack.has(DataComponents.CUSTOM_NAME)) {
            name.withStyle(ChatFormatting.ITALIC);
        }
        return Component.literal("[" + PICTURE).append(name).append("]")
                .withStyle(stack.getRarity().getStyleModifier())
                .withStyle(style -> style
                        .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_ITEM, new HoverEvent.ItemStackInfo(stack)))
                        .withInsertion("[" + link.name() + "]"));
    }
}
