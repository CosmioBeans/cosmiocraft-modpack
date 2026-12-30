package io.github.cosmiobeans.cosmiocraft.client.music;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import java.io.Reader;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.IntSupplier;
import java.util.function.Predicate;

/**
 * The decisions behind the pack's music, without the game: where the player is, as music goes; whether the
 * Overworld's next song is one of the pack's and the three ways to mix them; the lists of tracks; and, for the pause
 * menu's music buttons, what the music does now, the name of a song that no list names, and the songs that are told
 * to stop until they have.
 * {@link PackMusic} and {@link MusicPlayer} ask here.
 */
public final class MusicChoice {
    /** The mod id of Northstar, whose planets and orbits have no music of their own. */
    static final String SPACE_NAMESPACE = "northstar";

    private MusicChoice() {
    }

    /** A place as the pack's music sees it. */
    public enum Place {
        /** No world: the main menu, its screens and the loading screens. Only the pack's tracks play. */
        MENU,
        /** The Overworld: the pack's tracks take turns with the game's own songs. */
        OVERWORLD,
        /** Northstar's planets and orbits: only the pack's tracks play. */
        SPACE,
        /** Every other place, the credits included: the pack's music stays out. */
        ELSEWHERE
    }

    /**
     * @param inWorld   whether a world is loaded with the player in it
     * @param menuMusic whether the game itself chose its menu music
     * @param namespace the dimension id's namespace, e.g. {@code minecraft}; unused without a world
     * @param path      the dimension id's path, e.g. {@code overworld}; unused without a world
     */
    public static Place place(boolean inWorld, boolean menuMusic, String namespace, String path) {
        if (!inWorld) {
            return menuMusic ? Place.MENU : Place.ELSEWHERE;
        }
        if (SPACE_NAMESPACE.equals(namespace)) {
            return Place.SPACE;
        }
        return "minecraft".equals(namespace) && "overworld".equals(path) ? Place.OVERWORLD : Place.ELSEWHERE;
    }

    /**
     * Decides song by song whether the Overworld's next one is the pack's. The pick is made when a song ends, and
     * holds through the pause that follows and through the song itself: the game asks for its music on every tick,
     * and an answer that changed in between would cut the pause short or start the other kind.
     */
    public static final class Mix {
        private boolean picked;
        private boolean ours;
        private boolean wasPlaying;

        /**
         * @param playing whether a song plays now
         * @param share   how many of 100 songs are the pack's
         * @param roll    a number from 0 to 99, asked for only when a new pick is due
         */
        public boolean ours(boolean playing, int share, IntSupplier roll) {
            if (!picked || (wasPlaying && !playing)) {
                ours = roll.getAsInt() < share;
                picked = true;
            }
            wasPlaying = playing;
            return ours;
        }

        /** The share has changed: the next asking picks anew, also while a song plays. */
        public void again() {
            picked = false;
        }
    }

    /**
     * How the Overworld's music is mixed, as the pause menu's button for it names the choices: the pack's tracks in
     * turn with the game's songs, the pack's alone, or the game's alone. It is the setting of how many of 100 songs are
     * the pack's, read as one of the three.
     */
    public enum Blend {
        BOTH(50),
        PACK(100),
        GAME(0);

        private final int share;

        Blend(int share) {
            this.share = share;
        }

        /** The share that the button sets for this choice. */
        public int share() {
            return share;
        }

        /** The choice a share stands for: every share between none and all is a mix of both. */
        public static Blend of(int share) {
            return share <= 0 ? GAME : share >= 100 ? PACK : BOTH;
        }

        /** The choice the button turns to from this one. */
        public Blend next() {
            return values()[(ordinal() + 1) % values().length];
        }

        /** Whether a song has a place in this mix: one of the pack's tracks, or one of the game's songs. */
        public boolean holds(boolean packTrack) {
            return this == BOTH || this == PACK == packTrack;
        }
    }

    /** A track's title and artist, as the line that names it needs them. */
    public record Track(String title, String artist) {
    }

    /**
     * Reads the music file's {@code tracks.json}: {@code {"tracks": {"<sound id>": {"title": .., "artist": ..}}}}.
     * An entry without both texts is left out; a file of another shape gives no tracks.
     */
    public static Map<String, Track> tracks(Reader reader) {
        Map<String, Track> found = new LinkedHashMap<>();
        try {
            JsonElement root = JsonParser.parseReader(reader);
            if (!root.isJsonObject() || !root.getAsJsonObject().has("tracks")
                    || !root.getAsJsonObject().get("tracks").isJsonObject()) {
                return found;
            }
            for (Map.Entry<String, JsonElement> entry : root.getAsJsonObject().getAsJsonObject("tracks").entrySet()) {
                if (!entry.getValue().isJsonObject()) {
                    continue;
                }
                JsonObject track = entry.getValue().getAsJsonObject();
                String title = text(track, "title");
                String artist = text(track, "artist");
                if (!title.isEmpty() && !artist.isEmpty()) {
                    found.put(entry.getKey(), new Track(title, artist));
                }
            }
        } catch (JsonParseException | IllegalStateException e) {
            found.clear();
        }
        return found;
    }

    private static String text(JsonObject object, String name) {
        JsonElement value = object.get(name);
        return value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isString()
                ? value.getAsString().strip() : "";
    }

    /** What the music does now, as the pause menu's row for it shows. */
    public enum Now {
        /** A song of the game's music player plays: it is named, and can be skipped or stopped. */
        SONG,
        /** Music that a mod plays by itself, a boss's theme for one: it is named and left alone. */
        OTHER,
        /** No music plays: one can be started. */
        NONE,
        /** The Music slider or the Master Volume is at nothing: no row. */
        OFF
    }

    /**
     * @param heard whether music can be heard at all, by the game's sliders
     * @param song  whether a song of the game's music player plays
     * @param other whether other music plays
     */
    public static Now now(boolean heard, boolean song, boolean other) {
        if (!heard) {
            return Now.OFF;
        }
        return song ? Now.SONG : other ? Now.OTHER : Now.NONE;
    }

    /**
     * A title for a song that no list names, from its file's path: {@code music/aether/ascending_dawn} is "Ascending
     * Dawn".
     */
    public static String title(String path) {
        StringBuilder title = new StringBuilder();
        for (String word : path.substring(path.lastIndexOf('/') + 1).split("[_.-]+")) {
            if (!word.isEmpty()) {
                title.append(title.isEmpty() ? "" : " ").append(word.substring(0, 1).toUpperCase(Locale.ROOT))
                        .append(word.substring(1));
            }
        }
        return title.toString();
    }

    /**
     * The song the game's music player holds, while its file is not chosen yet: the game chooses it as it starts the
     * song. The mod Raise Sound Limit Simplified starts every sound on a thread of its own and counts it as playing
     * from the moment it is asked for. A song asked for before the sound engine runs, or as the game clears every
     * sound on the way into a world, is never started there and counts as playing for good, and no other song follows
     * it. Such a song is lost once the sound engine has had {@link #TICKS} to start it.
     */
    public static final class Unstarted<T> {
        /** Two seconds. That mod gives a sound up by itself after one. */
        public static final int TICKS = 40;

        private T waiting;
        private int ticks;

        /**
         * A tick has passed.
         *
         * @param song    the song the music player holds, or null
         * @param started whether its file is chosen
         * @param engine  whether the sound engine runs: the time counts only then
         * @return whether the song is lost
         */
        public boolean tick(T song, boolean started, boolean engine) {
            if (song == null || started || song != waiting) {
                waiting = started ? null : song;
                ticks = 0;
                return false;
            }
            if (engine && ++ticks >= TICKS) {
                waiting = null;
                return true;
            }
            return false;
        }
    }

    /**
     * The songs that were told to stop and that the game has not let go yet. A song's file is opened beside the
     * game: one that is told to stop before its file is open starts late and would play on with nothing holding it.
     * So each is told again on every tick until the game has let it go, and is counted as not playing in that time.
     * A song is the same one only if it is the same object.
     */
    public static final class Stopped<T> {
        private final Set<T> held = Collections.newSetFromMap(new IdentityHashMap<>());

        public void add(T song) {
            held.add(song);
        }

        public boolean holds(T song) {
            return held.contains(song);
        }

        /** A tick has passed: a song that is {@code gone} is let go, and every other is handed to {@code stop}. */
        public void tick(Predicate<T> gone, Consumer<T> stop) {
            Iterator<T> songs = held.iterator();
            while (songs.hasNext()) {
                T song = songs.next();
                if (gone.test(song)) {
                    songs.remove();
                } else {
                    stop.accept(song);
                }
            }
        }
    }
}
