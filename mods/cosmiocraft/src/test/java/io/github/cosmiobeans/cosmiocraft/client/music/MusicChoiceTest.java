package io.github.cosmiobeans.cosmiocraft.client.music;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Place;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Track;
import java.io.StringReader;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicChoice.Blend;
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

    @Test
    void theRowNamesASongOfTheGamesPlayerBeforeOtherMusicAndHasNoneWhileMusicIsOff() {
        assertEquals(MusicChoice.Now.SONG, MusicChoice.now(true, true, true));
        assertEquals(MusicChoice.Now.SONG, MusicChoice.now(true, true, false));
        assertEquals(MusicChoice.Now.OTHER, MusicChoice.now(true, false, true));
        assertEquals(MusicChoice.Now.NONE, MusicChoice.now(true, false, false));
        assertEquals(MusicChoice.Now.OFF, MusicChoice.now(false, true, true));
    }

    @Test
    void aSongWithoutANameIsCalledByItsFile() {
        assertEquals("Ascending Dawn", MusicChoice.title("music/aether/ascending_dawn"));
        assertEquals("Sweden", MusicChoice.title("sweden"));
        assertEquals("Boss Theme 2", MusicChoice.title("music/boss-theme_2"));
        assertEquals("", MusicChoice.title("music/"));
    }

    @Test
    void aStoppedSongIsToldAgainOnEveryTickUntilItIsGone() {
        MusicChoice.Stopped<Object> stopped = new MusicChoice.Stopped<>();
        Object first = new Object();
        Object second = new Object();
        stopped.add(first);
        stopped.add(second);
        List<Object> told = new ArrayList<>();
        stopped.tick(song -> false, told::add);
        assertEquals(2, told.size());
        assertTrue(stopped.holds(first));
        assertTrue(stopped.holds(second));
        stopped.tick(song -> song == second, told::add);
        assertEquals(3, told.size());
        assertSame(first, told.get(2));
        assertFalse(stopped.holds(second));
        stopped.tick(song -> true, told::add);
        assertEquals(3, told.size());
        assertFalse(stopped.holds(first));
    }

    @Test
    void aSongThatNeverStartsIsLostAfterTwoSecondsOfTheSoundEngine() {
        MusicChoice.Unstarted<Object> unstarted = new MusicChoice.Unstarted<>();
        Object song = new Object();
        // The game loads for as long as it takes: the engine has not had its chance yet.
        for (int tick = 0; tick < 10 * MusicChoice.Unstarted.TICKS; tick++) {
            assertFalse(unstarted.tick(song, false, false));
        }
        for (int tick = 1; tick < MusicChoice.Unstarted.TICKS; tick++) {
            assertFalse(unstarted.tick(song, false, true), "tick " + tick);
        }
        assertTrue(unstarted.tick(song, false, true));
        assertFalse(unstarted.tick(null, false, true), "let go");
    }

    @Test
    void aSongThatStartsOrMakesWayIsNotLost() {
        MusicChoice.Unstarted<Object> unstarted = new MusicChoice.Unstarted<>();
        Object first = new Object();
        for (int tick = 0; tick < MusicChoice.Unstarted.TICKS; tick++) {
            assertFalse(unstarted.tick(first, false, true));
        }
        for (int tick = 0; tick < 3 * MusicChoice.Unstarted.TICKS; tick++) {
            assertFalse(unstarted.tick(first, true, true), "it plays");
        }
        Object second = new Object();
        for (int tick = 0; tick < MusicChoice.Unstarted.TICKS; tick++) {
            assertFalse(unstarted.tick(second, false, true), "a new song has its own two seconds");
        }
    }

    @Test
    void twoSongsThatAreEqualAreStillTwoSongs() {
        MusicChoice.Stopped<String> stopped = new MusicChoice.Stopped<>();
        String one = new String("song");
        stopped.add(one);
        assertTrue(stopped.holds(one));
        assertFalse(stopped.holds(new String("song")));
    }

    @Test
    void theMixIsTheShareReadAsOneOfThree() {
        assertSame(Blend.GAME, Blend.of(0));
        assertSame(Blend.PACK, Blend.of(100));
        assertSame(Blend.BOTH, Blend.of(50));
        // A share a player set by hand between none and all is a mix of both.
        assertSame(Blend.BOTH, Blend.of(1));
        assertSame(Blend.BOTH, Blend.of(99));
        for (Blend blend : Blend.values()) {
            assertSame(blend, Blend.of(blend.share()));
        }
    }

    @Test
    void theButtonGoesThroughAllThreeAndBack() {
        assertSame(Blend.PACK, Blend.BOTH.next());
        assertSame(Blend.GAME, Blend.PACK.next());
        assertSame(Blend.BOTH, Blend.GAME.next());
    }

    @Test
    void aMixHoldsTheSongsOfItsKind() {
        assertTrue(Blend.BOTH.holds(true));
        assertTrue(Blend.BOTH.holds(false));
        assertTrue(Blend.PACK.holds(true));
        assertFalse(Blend.PACK.holds(false));
        assertFalse(Blend.GAME.holds(true));
        assertTrue(Blend.GAME.holds(false));
    }

    @Test
    void aChangedShareCountsAtOnceAlsoWhileASongPlays() {
        MusicChoice.Mix mix = new MusicChoice.Mix();
        assertFalse(mix.ours(true, 0, () -> 10));
        // The pick holds while the song plays, whatever the share.
        assertFalse(mix.ours(true, 100, () -> 10));
        mix.again();
        assertTrue(mix.ours(true, 100, () -> 10));
    }
}
