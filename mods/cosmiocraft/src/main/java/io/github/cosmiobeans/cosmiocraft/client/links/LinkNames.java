package io.github.cosmiobeans.cosmiocraft.client.links;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.links.LinkText;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.flag.FeatureFlagSet;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * The items a link can be typed for, each with its name in the language of the game: every item of the game's own
 * list of all items (the search of the creative inventory, with the kinds of an item that mods list there: each
 * potion, each enchanted book), and the items in no list. Built when a player first writes a bracket, and again
 * after the language or the world has changed. Render thread only.
 */
final class LinkNames {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** An item that two items share a name with: such a name written out in full stands for neither. */
    private static final Named SHARED = new Named(ItemStack.EMPTY, "", "", "");
    private static final Comparator<Found> BEST = Comparator.<Found>comparingInt(found -> found.rank)
            .thenComparingInt(found -> found.named.folded().length())
            .thenComparing(found -> found.named.folded())
            .thenComparing(found -> found.named.mod());
    private static List<Named> all = List.of();
    private static Map<String, Named> byName = Map.of();
    private static String builtFor = "";

    /** An item, its name between a link's brackets, that name for comparing, and the mod it is of. */
    record Named(ItemStack stack, String name, String folded, String mod) {
    }

    private record Found(Named named, int rank) {
    }

    private LinkNames() {
    }

    /** The items whose names fit what is typed, best first, {@code most} of them at most. */
    static List<Named> find(String typed, int most) {
        String folded = LinkSearch.fold(typed.strip());
        List<Found> found = new ArrayList<>();
        for (Named named : all()) {
            int rank = LinkSearch.rank(named.folded(), folded);
            if (rank >= 0) {
                found.add(new Found(named, rank));
            }
        }
        found.sort(BEST);
        List<Named> best = new ArrayList<>();
        for (int i = 0; i < Math.min(most, found.size()); i++) {
            best.add(found.get(i).named);
        }
        return best;
    }

    /** The one item of that name, written out in full, or the empty item when none or more than one has it. */
    static ItemStack only(String name) {
        all();
        Named named = byName.get(LinkSearch.fold(name));
        return named == null ? ItemStack.EMPTY : named.stack();
    }

    /** An item with its name and its mod's, or null for an item without a name to write. */
    static Named named(ItemStack stack) {
        String name = LinkText.name(stack.getHoverName().getString());
        if (name.isEmpty()) {
            return null;
        }
        String id = stack.getItem().getCreatorModId(stack);
        String mod = id == null ? "" : ModList.get().getModContainerById(id)
                .map(container -> container.getModInfo().getDisplayName()).orElse(id);
        return new Named(stack, name, LinkSearch.fold(name), mod);
    }

    private static List<Named> all() {
        Minecraft minecraft = Minecraft.getInstance();
        LocalPlayer player = minecraft.player;
        if (player == null) {
            return List.of();
        }
        String wanted = minecraft.getLanguageManager().getSelected() + "@" + System.identityHashCode(player.connection);
        if (!wanted.equals(builtFor)) {
            builtFor = wanted;
            build(minecraft, player);
        }
        return all;
    }

    private static void build(Minecraft minecraft, LocalPlayer player) {
        long started = System.nanoTime();
        FeatureFlagSet features = player.connection.enabledFeatures();
        List<Named> names = new ArrayList<>();
        Set<Item> listed = new HashSet<>();
        try {
            // The same question the creative inventory asks, so the game builds its lists once for both.
            CreativeModeTabs.tryRebuildTabContents(features,
                    minecraft.options.operatorItemsTab().get() && player.canUseGameMasterBlocks(),
                    player.level().registryAccess());
            Collection<ItemStack> stacks = CreativeModeTabs.searchTab().getSearchTabDisplayItems();
            for (ItemStack stack : stacks) {
                add(names, listed, stack);
            }
        } catch (RuntimeException e) {
            LOGGER.warn("CosmioCraft: the game's list of all items could not be read, links are typed for plain items: {}",
                    e.toString());
        }
        for (Item item : BuiltInRegistries.ITEM) {
            if (!listed.contains(item) && item.isEnabled(features)) {
                add(names, listed, new ItemStack(item));
            }
        }
        Map<String, Named> index = new HashMap<>();
        for (Named named : names) {
            index.merge(named.folded(), named, (first, second) -> SHARED);
        }
        all = names;
        byName = index;
        LOGGER.info("CosmioCraft: {} items can be linked by name, read in {} ms", names.size(),
                (System.nanoTime() - started) / 1_000_000);
    }

    private static void add(List<Named> names, Set<Item> listed, ItemStack stack) {
        if (stack.isEmpty()) {
            return;
        }
        try {
            Named named = named(stack);
            if (named != null) {
                names.add(named);
                listed.add(stack.getItem());
            }
        } catch (RuntimeException e) {
            // An item whose name can't be read is left out; the rest still links.
            LOGGER.debug("CosmioCraft: {} has no name to link: {}", BuiltInRegistries.ITEM.getKey(stack.getItem()), e.toString());
        }
    }
}
