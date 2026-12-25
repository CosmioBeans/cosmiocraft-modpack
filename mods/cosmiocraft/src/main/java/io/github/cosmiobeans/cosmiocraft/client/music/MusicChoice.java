package io.github.cosmiobeans.cosmiocraft.client.music;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import java.io.Reader;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.IntSupplier;

/**
 * The decisions behind the pack's music, without the game: where the player is, as music goes; whether the
 * Overworld's next song is one of the pack's; and the music file's list of tracks. {@link PackMusic} asks here.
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
}
