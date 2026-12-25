package io.github.cosmiobeans.cosmiocraft.client.music;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Place;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Track;
import java.io.IOException;
import java.io.Reader;
import java.util.Map;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.sounds.Sound;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.core.Holder;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.minecraft.sounds.Music;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.util.RandomSource;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.neoforge.client.event.RegisterClientReloadListenersEvent;
import net.neoforged.neoforge.client.event.SelectMusicEvent;
import net.neoforged.neoforge.client.gui.ConfigurationScreen;
import net.neoforged.neoforge.client.gui.IConfigScreenFactory;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * Plays the pack's music, the tracks of the mod CosmioCraft Music (a file of sounds without code, made by the pack's
 * {@code tools/build-music.py} from {@code pack/music.json}): only they in the menus and on Northstar's planets and
 * orbits, and in turn with the game's own songs in the Overworld. The game asks NeoForge for its music on every
 * tick; the answer is changed here, and the game's own music player does the rest, so the Music slider and the
 * pauses between songs work as ever. When one of the tracks starts, a line names it and its artist, which is the
 * credit its license asks for; the menus show the line for as long as the track plays.
 *
 * <p>Without the music file every sound named here is unknown to the game, and nothing changes.
 */
public final class PackMusic {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** The mod id of the music file, and the namespace of its sounds. */
    public static final String MUSIC_MOD = "cosmiocraft_music";
    private static final ResourceLocation TRACKS = ResourceLocation.fromNamespaceAndPath(MUSIC_MOD, "tracks.json");
    private static final ResourceLocation GAME_MENU = SoundEvents.MUSIC_MENU.value().getLocation();
    /** The menus: a song follows the last within half a minute, as with the game's own menu music. */
    private static final Music MENU = new Music(event("music.menu"), 20, 600, true);
    /** Space: one to three minutes of silence between songs. A song from before the flight plays to its end. */
    private static final Music SPACE = new Music(event("music.space"), 1200, 3600, false);
    private static final Holder<SoundEvent> OVERWORLD = event("music.overworld");

    private static final MusicChoice.Mix MIX = new MusicChoice.Mix();
    private static final RandomSource RANDOM = RandomSource.create();
    private static volatile Map<String, Track> tracks = Map.of();
    private static Music overworld = new Music(OVERWORLD, 12000, 24000, false);
    @Nullable
    private static SoundInstance named;
    @Nullable
    private static Track playing;

    private PackMusic() {
    }

    public static void register(IEventBus modBus, ModContainer container) {
        container.registerConfig(ModConfig.Type.CLIENT, MusicSettings.SPEC);
        container.registerExtensionPoint(IConfigScreenFactory.class, ConfigurationScreen::new);
        modBus.addListener(PackMusic::onReloadListeners);
        NeoForge.EVENT_BUS.addListener(PackMusic::onSelectMusic);
    }

    /** The line for the track that plays now, for a menu to show; empty when none of the pack's does. */
    public static Optional<Component> playing() {
        Track track = playing;
        return track == null ? Optional.empty() : Optional.of(line(track));
    }

    static Component line(Track track) {
        return Component.translatable("cosmiocraft.music.playing", track.title(), track.artist());
    }

    private static Holder<SoundEvent> event(String name) {
        return Holder.direct(SoundEvent.createVariableRangeEvent(ResourceLocation.fromNamespaceAndPath(MUSIC_MOD, name)));
    }

    private static void onReloadListeners(RegisterClientReloadListenersEvent event) {
        event.registerReloadListener((ResourceManagerReloadListener) PackMusic::readTracks);
    }

    private static void readTracks(ResourceManager manager) {
        Optional<Resource> file = manager.getResource(TRACKS);
        if (file.isEmpty()) {
            tracks = Map.of();
            return;
        }
        try (Reader reader = file.get().openAsReader()) {
            tracks = Map.copyOf(MusicChoice.tracks(reader));
        } catch (IOException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: cannot read {}: {}", TRACKS, e.toString());
            tracks = Map.of();
        }
    }

    private static void onSelectMusic(SelectMusicEvent event) {
        Minecraft minecraft = Minecraft.getInstance();
        boolean inWorld = minecraft.level != null && minecraft.player != null;
        if (!MusicSettings.SPEC.isLoaded()) {
            return;
        }
        name(minecraft, event.getPlayingMusic(), inWorld);
        Music original = event.getOriginalMusic();
        if (original == null) {
            return;
        }
        ResourceLocation dimension = inWorld ? minecraft.level.dimension().location() : GAME_MENU;
        boolean menuMusic = original.getEvent().value().getLocation().equals(GAME_MENU);
        Place place = MusicChoice.place(inWorld, menuMusic, dimension.getNamespace(), dimension.getPath());
        switch (place) {
            case MENU -> {
                if (MusicSettings.MENUS.get() && known(minecraft, MENU)) {
                    event.setMusic(MENU);
                }
            }
            case SPACE -> {
                if (MusicSettings.SPACE.get() && known(minecraft, SPACE)) {
                    event.setMusic(SPACE);
                }
            }
            case OVERWORLD -> {
                boolean ours = MIX.ours(event.getPlayingMusic() != null, MusicSettings.OVERWORLD_SHARE.get(),
                        () -> RANDOM.nextInt(100));
                if (ours && known(minecraft, overworld)) {
                    event.setMusic(overworld(original));
                }
            }
            case ELSEWHERE -> {
            }
        }
    }

    /** The pack's Overworld music with the pauses of the song the game chose, so that music is no more frequent. */
    private static Music overworld(Music original) {
        if (overworld.getMinDelay() != original.getMinDelay() || overworld.getMaxDelay() != original.getMaxDelay()) {
            overworld = new Music(OVERWORLD, original.getMinDelay(), original.getMaxDelay(), false);
        }
        return overworld;
    }

    /** Whether the game knows the music's sound, which it does with the music file installed. */
    private static boolean known(Minecraft minecraft, Music music) {
        return minecraft.getSoundManager().getSoundEvent(music.getEvent().value().getLocation()) != null;
    }

    /** Keeps the track that plays now, and names it above the hotbar once as it starts in a world. */
    private static void name(Minecraft minecraft, @Nullable SoundInstance instance, boolean inWorld) {
        Track now = null;
        if (instance != null && minecraft.getSoundManager().isActive(instance)) {
            Sound sound = instance.getSound();
            if (sound != null) {
                now = tracks.get(sound.getLocation().toString());
            }
        }
        playing = now;
        if (instance == null) {
            named = null;
        } else if (now != null && instance != named) {
            named = instance;
            LOGGER.debug("CosmioCraft music: {} by {} plays as {}", now.title(), now.artist(), instance.getLocation());
            if (inWorld && MusicSettings.NOW_PLAYING.get()) {
                minecraft.gui.setOverlayMessage(line(now), false);
            }
        }
    }
}
