package io.github.cosmiobeans.cosmiocraft.music;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.util.List;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.JukeboxSong;
import net.minecraft.world.item.Rarity;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.event.BuildCreativeModeTabContentsEvent;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

/**
 * The pack's music discs: one for each track of the pack's music, found in the chests of Northstar's bases and
 * chambers on the Moon and Mars (the loot modifiers {@code music_disc_bases} and {@code music_disc_chambers}). A
 * disc is an item like the game's own: its song is a jukebox song of this mod
 * ({@code data/cosmiocraft/jukebox_song/}), whose sound is in the music file (the mod CosmioCraft Music), so a game
 * without that file plays a disc in silence.
 *
 * <p>{@link #KEYS} is the list of {@code pack/music.json}; {@code tools/build-music.py} writes the songs and the item
 * models from that file, and a GameTest holds the two lists together.
 */
public final class MusicDiscs {
    /** The tracks with a disc, by their key in {@code pack/music.json}, in its order. */
    public static final List<String> KEYS = List.of("in_time", "endeavour", "nightscape", "stardome", "oumuamua",
            "rendezvous_with_rama");
    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(CosmioCraft.MOD_ID);
    private static final List<DeferredItem<Item>> DISCS = KEYS.stream().map(MusicDiscs::disc).toList();

    private MusicDiscs() {
    }

    public static void register(IEventBus modBus) {
        ITEMS.register(modBus);
        modBus.addListener(MusicDiscs::onCreativeTab);
    }

    /** The item id of a track's disc. */
    public static ResourceLocation item(String key) {
        return ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "music_disc_" + key);
    }

    /** The jukebox song of a track. */
    public static ResourceKey<JukeboxSong> song(String key) {
        return ResourceKey.create(Registries.JUKEBOX_SONG, ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, key));
    }

    private static DeferredItem<Item> disc(String key) {
        return ITEMS.registerSimpleItem("music_disc_" + key,
                new Item.Properties().stacksTo(1).rarity(Rarity.RARE).jukeboxPlayable(song(key)));
    }

    /** After the game's own discs, in the creative inventory's Tools and Utilities. */
    private static void onCreativeTab(BuildCreativeModeTabContentsEvent event) {
        if (event.getTabKey() == CreativeModeTabs.TOOLS_AND_UTILITIES) {
            DISCS.forEach(disc -> event.accept(disc.get()));
        }
    }
}
