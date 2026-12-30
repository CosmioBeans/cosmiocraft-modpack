package io.github.cosmiobeans.cosmiocraft.client.music;

import com.mojang.blaze3d.audio.Channel;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.mixin.MusicManagerAccessor;
import io.github.cosmiobeans.cosmiocraft.client.mixin.SoundEngineAccessor;
import io.github.cosmiobeans.cosmiocraft.client.mixin.SoundManagerAccessor;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Blend;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Now;
import java.util.Map;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.client.resources.sounds.Sound;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.client.sounds.ChannelAccess;
import net.minecraft.client.sounds.SoundManager;
import net.minecraft.client.sounds.WeighedSoundEvents;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.Music;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.Level;
import net.neoforged.neoforge.client.ClientHooks;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * The player's hands on the music: which song plays, and what the pause menu's three music buttons do. Skip ends
 * the song and starts another of the place at once, a different file where the place has more than one. Stop ends
 * it, and the next one follows after the pause the place keeps between songs. Play starts one without that wait.
 *
 * <p>A fourth button is there in the Overworld, where the pack's tracks take turns with the game's songs: it names the
 * mix and turns it to the next of three, both, the pack's alone and the game's alone. The choice is the player's
 * setting {@code music.overworldShare}, kept for the next game. A song that the new mix leaves out makes way for one
 * it holds.
 *
 * <p>The buttons act on the game's own music player, which plays the game's songs, the pack's and those that mods
 * give their biomes. Music that a mod plays by itself, a boss's theme for one, is named and left alone.
 *
 * <p>In a world of one's own the game pauses every sound with the pause menu. With the buttons on, the music is let
 * go on right after, so that it plays under the pause menu as it does on a server and a button's effect is heard.
 * The game's music player rests while the game is paused: a song that ends there is followed once the game goes on.
 */
public final class MusicPlayer {
    /** How often a song's file is picked again to get another than the last one. */
    private static final int PICKS = 8;
    private static final Logger LOGGER = LogUtils.getLogger();

    private static final MusicChoice.Stopped<SoundInstance> STOPPED = new MusicChoice.Stopped<>();
    private static final MusicChoice.Unstarted<SoundInstance> UNSTARTED = new MusicChoice.Unstarted<>();
    private static final RandomSource RANDOM = RandomSource.create();

    /** A song by its title and its artist; the artist is empty for a song nothing names one for. */
    public record Song(String title, String artist) {
    }

    /**
     * What the music does now, and the song while one plays that has a name. A song that was just asked for has none
     * until the game has started it.
     */
    public record Playing(Now now, Optional<Song> song) {
    }

    private MusicPlayer() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener((ClientTickEvent.Post event) -> {
            Minecraft minecraft = Minecraft.getInstance();
            STOPPED.tick(song -> gone(minecraft, song), song -> minecraft.getSoundManager().stop(song));
            letLostSongGo(minecraft);
        });
    }

    /** Lets go of a song that the game never started, so that its music player starts another at once. */
    private static void letLostSongGo(Minecraft minecraft) {
        MusicManagerAccessor player = player(minecraft);
        SoundInstance song = player.cosmiocraft$currentMusic();
        if (UNSTARTED.tick(song, song != null && song.getSound() != null, engine(minecraft).cosmiocraft$loaded())) {
            LOGGER.debug("CosmioCraft music: {} never started and is let go", song.getLocation());
            player.cosmiocraft$setCurrentMusic(null);
            player.cosmiocraft$setNextSongDelay(0);
        }
    }

    /** Whether the pause menu has its music buttons. */
    public static boolean buttons() {
        return ClientSettings.SPEC.isLoaded() && ClientSettings.MUSIC_BUTTONS.get();
    }

    /** Whether the pause menu has its button for the Overworld's mix: in the Overworld, with the pack's music there. */
    public static boolean mixed() {
        Minecraft minecraft = Minecraft.getInstance();
        return buttons() && minecraft.level != null && minecraft.level.dimension() == Level.OVERWORLD
                && PackMusic.installed();
    }

    public static Blend blend() {
        return Blend.of(ClientSettings.OVERWORLD_SHARE.get());
    }

    /** Turns the Overworld's mix to the next choice and keeps it. */
    public static void nextBlend() {
        Blend next = blend().next();
        ClientSettings.OVERWORLD_SHARE.set(next.share());
        ClientSettings.OVERWORLD_SHARE.save();
        PackMusic.pickAgain();
        SoundInstance song = song(Minecraft.getInstance());
        Sound sound = song == null ? null : song.getSound();
        if (sound != null && !next.holds(PackMusic.ours(sound.getLocation()))) {
            skip();
        }
    }

    public static Playing playing() {
        Minecraft minecraft = Minecraft.getInstance();
        SoundInstance song = song(minecraft);
        SoundInstance other = song == null ? other(minecraft) : null;
        boolean heard = minecraft.options.getSoundSourceVolume(SoundSource.MASTER) > 0
                && minecraft.options.getSoundSourceVolume(SoundSource.MUSIC) > 0;
        Now now = MusicChoice.now(heard, song != null, other != null);
        return new Playing(now, now == Now.SONG ? named(song) : now == Now.OTHER ? named(other) : Optional.empty());
    }

    /** The song that plays, for a menu without the buttons; empty while none does. */
    public static Optional<Song> song() {
        return playing().song();
    }

    public static void skip() {
        Minecraft minecraft = Minecraft.getInstance();
        start(minecraft, end(minecraft));
    }

    public static void stop() {
        Minecraft minecraft = Minecraft.getInstance();
        end(minecraft);
        Music next = ClientHooks.selectMusic(minecraft.getSituationalMusic(), null);
        // As when a song ends by itself: the next one follows after a pause of the place's length.
        player(minecraft).cosmiocraft$setNextSongDelay(
                next == null ? 0 : Mth.nextInt(RANDOM, next.getMinDelay(), next.getMaxDelay()));
    }

    public static void play() {
        Minecraft minecraft = Minecraft.getInstance();
        if (song(minecraft) == null) {
            start(minecraft, null);
        }
    }

    /**
     * The game has just paused every sound, which it does for the pause menu of a world of one's own. With the music
     * buttons on, the music's channels are taken out of that pause.
     */
    public static void pausedForMenu() {
        Minecraft minecraft = Minecraft.getInstance();
        if (!buttons() || !(minecraft.screen instanceof PauseScreen pause) || !pause.showsPauseMenu()) {
            return;
        }
        Map<SoundInstance, ChannelAccess.ChannelHandle> channels = channels(minecraft);
        synchronized (channels) {
            channels.forEach((sound, channel) -> {
                if (sound.getSource() == SoundSource.MUSIC) {
                    channel.execute(Channel::unpause);
                }
            });
        }
    }

    private static MusicManagerAccessor player(Minecraft minecraft) {
        return (MusicManagerAccessor) minecraft.getMusicManager();
    }

    private static SoundEngineAccessor engine(Minecraft minecraft) {
        return (SoundEngineAccessor) ((SoundManagerAccessor) minecraft.getSoundManager()).cosmiocraft$soundEngine();
    }

    private static Map<SoundInstance, ChannelAccess.ChannelHandle> channels(Minecraft minecraft) {
        return engine(minecraft).cosmiocraft$channels();
    }

    /** Whether the game has let a song go: its channel is given back, or it has none and is not about to start. */
    private static boolean gone(Minecraft minecraft, SoundInstance song) {
        ChannelAccess.ChannelHandle channel = channels(minecraft).get(song);
        return channel == null ? !minecraft.getSoundManager().isActive(song) : channel.isStopped();
    }

    /** The song of the game's music player, while it plays. */
    @Nullable
    private static SoundInstance song(Minecraft minecraft) {
        SoundInstance song = player(minecraft).cosmiocraft$currentMusic();
        return song != null && !STOPPED.holds(song) && minecraft.getSoundManager().isActive(song) ? song : null;
    }

    /** Music that plays without the game's music player holding it. */
    @Nullable
    private static SoundInstance other(Minecraft minecraft) {
        SoundInstance held = player(minecraft).cosmiocraft$currentMusic();
        Map<SoundInstance, ChannelAccess.ChannelHandle> channels = channels(minecraft);
        synchronized (channels) {
            for (Map.Entry<SoundInstance, ChannelAccess.ChannelHandle> entry : channels.entrySet()) {
                SoundInstance sound = entry.getKey();
                if (sound != held && sound.getSource() == SoundSource.MUSIC && !entry.getValue().isStopped()
                        && !STOPPED.holds(sound)) {
                    return sound;
                }
            }
        }
        return null;
    }

    private static Optional<Song> named(SoundInstance song) {
        Sound sound = song.getSound();
        if (sound == null || sound == SoundManager.EMPTY_SOUND || sound == SoundManager.INTENTIONALLY_EMPTY_SOUND) {
            return Optional.empty();
        }
        ResourceLocation file = sound.getLocation();
        Optional<Song> named = PackMusic.track(file).map(track -> new Song(track.title(), track.artist()));
        if (named.isPresent()) {
            return named;
        }
        String title = MusicChoice.title(file.getPath());
        return title.isEmpty() ? Optional.empty() : Optional.of(new Song(title, ""));
    }

    /** Ends the song the game's music player holds. Returns its file, for the next one to differ from. */
    @Nullable
    private static ResourceLocation end(Minecraft minecraft) {
        MusicManagerAccessor player = player(minecraft);
        SoundInstance song = player.cosmiocraft$currentMusic();
        if (song == null) {
            return null;
        }
        minecraft.getSoundManager().stop(song);
        STOPPED.add(song);
        player.cosmiocraft$setCurrentMusic(null);
        Sound sound = song.getSound();
        return sound == null ? null : sound.getLocation();
    }

    /** Starts a song of the place as the game's music player does, and hands it to that player. */
    private static void start(Minecraft minecraft, @Nullable ResourceLocation last) {
        MusicManagerAccessor player = player(minecraft);
        Music music = ClientHooks.selectMusic(minecraft.getSituationalMusic(), null);
        if (music == null) {
            player.cosmiocraft$setNextSongDelay(0);
            return;
        }
        SoundInstance next = new Next(music.getEvent().value().getLocation(), last);
        player.cosmiocraft$setCurrentMusic(next);
        minecraft.getSoundManager().play(next);
        player.cosmiocraft$setNextSongDelay(Integer.MAX_VALUE);
    }

    /** A song as the game's music player makes one, whose file is another than the last where there is another. */
    private static final class Next extends SimpleSoundInstance {
        @Nullable
        private final ResourceLocation last;

        Next(ResourceLocation music, @Nullable ResourceLocation last) {
            super(music, SoundSource.MUSIC, 1.0F, 1.0F, SoundInstance.createUnseededRandom(), false, 0,
                    SoundInstance.Attenuation.NONE, 0.0, 0.0, 0.0, true);
            this.last = last;
        }

        @Override
        public WeighedSoundEvents resolve(SoundManager manager) {
            WeighedSoundEvents files = super.resolve(manager);
            for (int pick = 0; files != null && last != null && pick < PICKS && sound != null
                    && last.equals(sound.getLocation()); pick++) {
                sound = files.getSound(random);
            }
            return files;
        }
    }
}
