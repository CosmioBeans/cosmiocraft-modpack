package io.github.cosmiobeans.cosmiocraft.client.music;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Place;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Track;
import java.io.StringReader;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Where the pack's music plays, how the Overworld takes turns, and what the list of tracks may hold. */
class MusicChoiceTest {
    @Test
    void theMenusAreOnlyTheScreensThatPlayTheGamesMenuMusic() {
        assertEquals(Place.MENU, MusicChoice.place(false, true, "minecraft", "music.menu"));
        assertEquals(Place.ELSEWHERE, MusicChoice.place(false, false, "minecraft", "music.menu"), "the credits");
    }

    @Test
    void northstarsPlanetsAndOrbitsAreSpaceAndOnlyTheOverworldIsMixed() {
        assertEquals(Place.SPACE, MusicChoice.place(true, false, "northstar", "moon"));
        assertEquals(Place.SPACE, MusicChoice.place(true, false, "northstar", "mars_orbit"));
        assertEquals(Place.OVERWORLD, MusicChoice.place(true, false, "minecraft", "overworld"));
        assertEquals(Place.ELSEWHERE, MusicChoice.place(true, false, "minecraft", "the_nether"));
        assertEquals(Place.ELSEWHERE, MusicChoice.place(true, false, "aether", "the_aether"));
        assertEquals(Place.OVERWORLD, MusicChoice.place(true, true, "minecraft", "overworld"),
                "a world counts before the kind of music the game chose");
    }

    @Test
    void aPickHoldsThroughThePauseAndTheSongAndIsMadeAgainWhenTheSongEnds() {
        Deque<Integer> rolls = new ArrayDeque<>(List.of(10, 90, 10));
        MusicChoice.Mix mix = new MusicChoice.Mix();
        // The first pick, with nothing playing: 10 of 100 is under a share of 50.
        assertTrue(mix.ours(false, 50, rolls::pop));
        assertTrue(mix.ours(false, 50, rolls::pop), "the pause before the song");
        assertTrue(mix.ours(true, 50, rolls::pop), "the song");
        assertTrue(mix.ours(true, 50, rolls::pop));
        assertEquals(2, rolls.size(), "one roll so far");
        // The song ends: the next pick, 90, is the game's own.
        assertFalse(mix.ours(false, 50, rolls::pop));
        assertFalse(mix.ours(false, 50, rolls::pop));
        assertFalse(mix.ours(true, 50, rolls::pop));
        assertTrue(mix.ours(false, 50, rolls::pop), "and the one after is the pack's again");
        assertTrue(rolls.isEmpty());
    }

    @Test
    void aShareOfNoneNeverPicksThePacksAndAShareOfAllAlwaysDoes() {
        for (int roll = 0; roll < 100; roll++) {
            int number = roll;
            assertFalse(new MusicChoice.Mix().ours(false, 0, () -> number));
            assertTrue(new MusicChoice.Mix().ours(false, 100, () -> number));
        }
    }

    @Test
    void aSongThatPlaysAtTheFirstQuestionStillGetsOnePick() {
        Deque<Integer> rolls = new ArrayDeque<>(List.of(80, 20));
        MusicChoice.Mix mix = new MusicChoice.Mix();
        assertFalse(mix.ours(true, 50, rolls::pop), "a menu song still playing as the world opens");
        assertTrue(mix.ours(false, 50, rolls::pop), "it ended");
    }

    @Test
    void theListOfTracksIsReadBySoundIdAndLeavesOutWhatHasNoTitleOrArtist() {
        Map<String, Track> tracks = MusicChoice.tracks(new StringReader("""
                {"tracks": {
                  "cosmiocraft_music:music/in_time": {"title": "In Time", "artist": "Stellardrone"},
                  "cosmiocraft_music:music/untitled": {"artist": "Somebody"},
                  "cosmiocraft_music:music/blank": {"title": " ", "artist": "Somebody"},
                  "cosmiocraft_music:music/number": 3
                }}"""));
        assertEquals(Map.of("cosmiocraft_music:music/in_time", new Track("In Time", "Stellardrone")), tracks);
    }

    @Test
    void aFileOfAnotherShapeGivesNoTracks() {
        assertTrue(MusicChoice.tracks(new StringReader("[]")).isEmpty());
        assertTrue(MusicChoice.tracks(new StringReader("{\"tracks\": []}")).isEmpty());
        assertTrue(MusicChoice.tracks(new StringReader("{\"tracks\": {")).isEmpty());
        assertTrue(MusicChoice.tracks(new StringReader("")).isEmpty());
    }
}
