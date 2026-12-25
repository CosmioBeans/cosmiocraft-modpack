package io.github.cosmiobeans.cosmiocraft.links;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.util.List;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;

/**
 * The optional {@code cosmiocraft:item_links} channel, from a player's game to the server: the items that the names
 * in brackets of the player's next chat message stand for. The game sends it right before that message. The
 * channel's version never changes (NeoForge refuses differing versions even on optional channels).
 */
public record LinkPayload(List<Entry> links) implements CustomPacketPayload {
    public static final Type<LinkPayload> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "item_links"));
    /** The channel's version. Never change it: add a new channel instead. */
    public static final String VERSION = "1";

    /**
     * One link: the name between the brackets, and where its item is. {@code container} is the number of the open
     * window, with {@code slot} the slot of it; {@link #INVENTORY}, with {@code slot} the place in the player's own
     * inventory; or {@link #CATALOGUE} for an item the player need not have, which {@code stack} then holds. For the
     * first two the server reads the item itself, and {@code stack} is the plain item of the kind the player's game
     * saw there: a slot can have another number on the server (a mod's window with slots of its own), and a slot
     * that holds another kind of item is not the one that was meant.
     */
    public record Entry(String name, int container, int slot, ItemStack stack) {
        public static final int CATALOGUE = -1;
        public static final int INVENTORY = -2;
        static final StreamCodec<RegistryFriendlyByteBuf, Entry> CODEC = StreamCodec.composite(
                ByteBufCodecs.stringUtf8(LinkText.LONGEST), Entry::name,
                ByteBufCodecs.INT, Entry::container,
                ByteBufCodecs.VAR_INT, Entry::slot,
                ItemStack.OPTIONAL_STREAM_CODEC, Entry::stack,
                Entry::new);

        /** An item in a slot of the open window. */
        public static Entry inWindow(String name, int container, int slot, ItemStack seen) {
            return new Entry(name, container, slot, new ItemStack(seen.getItem()));
        }

        /** An item in the player's own inventory. */
        public static Entry inInventory(String name, int slot, ItemStack seen) {
            return new Entry(name, INVENTORY, slot, new ItemStack(seen.getItem()));
        }

        /** An item out of a list of items, which the player need not have. */
        public static Entry ofCatalogue(String name, ItemStack stack) {
            return new Entry(name, CATALOGUE, 0, stack.copyWithCount(1));
        }
    }

    public static final StreamCodec<RegistryFriendlyByteBuf, LinkPayload> CODEC =
            Entry.CODEC.apply(ByteBufCodecs.list(LinkText.MOST)).map(LinkPayload::new, LinkPayload::links);

    @Override
    public Type<LinkPayload> type() {
        return TYPE;
    }
}
