package io.github.cosmiobeans.cosmiocraft.guide;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.guide.GuidePage.Kind;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class GuideIndexTest {
    private static final GuideWords WORDS = GuideWords.of("en_us", List.of("how", "do", "i", "a", "the", "is", "what"),
            Map.of("elevator", List.of("pulley")), Map.of("key", Kind.KEY, "tamed", Kind.MOB));

    private static GuidePage page(Kind kind, String title, String text, String... words) {
        return new GuidePage(kind, title.toLowerCase().replace(' ', '_'), title, "Source", text, "", List.of(words), "");
    }

    private static final List<GuidePage> PAGES = List.of(
            page(Kind.NOTE, "Why Crops Do Not Grow", "Crops need light, water and time.", "farm"),
            page(Kind.QUEST, "Certus Quartz", "Certus quartz grows in meteorites."),
            page(Kind.ITEM, "Certus Quartz Dust", ""),
            page(Kind.ITEM, "Elevator Pulley", "Moves a platform up and down."),
            page(Kind.MOB, "Red Panda", ""),
            page(Kind.KEY, "World Map", "Opens the map of the whole world."),
            page(Kind.ITEM, "Map", ""),
            page(Kind.ITEM, "Mechanical Bearing", "Turns what is glued to it."),
            page(Kind.MOB, "Bear", ""));

    private static List<String> ask(GuideIndex index, String question) {
        return index.search(question, 8).stream().map(found -> found.page().title()).toList();
    }

    private static String first(String question) {
        List<String> titles = ask(new GuideIndex(PAGES, WORDS), question);
        return titles.isEmpty() ? "" : titles.get(0);
    }

    @Test
    void findsThePageAWholeQuestionIsAbout() {
        assertEquals("Why Crops Do Not Grow", first("why do my crops not grow"));
        assertEquals("Certus Quartz", first("Where is certus quartz?"));
        assertEquals("World Map", first("which key opens the map"));
    }

    @Test
    void findsWordsInAnotherFormHalfWrittenAndWronglyWritten() {
        assertEquals("Red Panda", first("red pandas"));
        assertEquals("Certus Quartz", first("cert"));
        assertEquals("Mechanical Bearing", first("mechancal bearing"));
        assertEquals("Elevator Pulley", first("how do i build an elevator"));
    }

    @Test
    void aBearingIsNoBear() {
        assertEquals("Mechanical Bearing", first("bearing"));
        assertEquals("Bear", first("bears"));
    }

    @Test
    void nothingAskedAndNothingFoundAreEmptyLists() {
        GuideIndex index = new GuideIndex(PAGES, WORDS);
        assertTrue(index.search("", 8).isEmpty());
        assertTrue(index.search("?!", 8).isEmpty());
        assertTrue(index.search("zzzzqqqq", 8).isEmpty());
        assertTrue(new GuideIndex(List.of(), WORDS).search("map", 8).isEmpty());
    }

    @Test
    void onePageStandsForOthersOfItsNameAndSource() {
        List<GuidePage> discs = new ArrayList<>(PAGES);
        for (String song : List.of("C418 - cat", "C418 - mall", "Lena Raine - otherside")) {
            discs.add(new GuidePage(Kind.ITEM, song, "Music Disc", "Minecraft", song, "", List.of(), ""));
        }
        GuideIndex index = new GuideIndex(discs, WORDS);
        assertEquals(List.of("Music Disc"), ask(index, "music disc"));
        assertEquals("C418 - mall", index.search("music disc mall", 8).get(0).page().text());
    }

    @Test
    void aKeysPlaceInATextIsNoWord() {
        GuidePage page = page(Kind.NOTE, "Sorting", "{key:key.somemod.push} sorts the chest.");
        assertEquals("Middle Button sorts the chest.", page.text(key -> key.equals("key.somemod.push") ? "Middle Button" : "?"));
        GuideIndex index = new GuideIndex(List.of(page), WORDS);
        assertTrue(index.search("push", 8).isEmpty());
        assertEquals(List.of("Sorting"), ask(index, "chest"));
    }

    @Test
    void theRestOfAPageIsSearchedToo() {
        GuidePage page = new GuidePage(Kind.MOB, "x:owl", "Owl", "Mob", "", "Drops: Feather, Rabbit Hide", List.of(), "");
        assertEquals(List.of("Owl"), ask(new GuideIndex(List.of(page), WORDS), "feather"));
    }
}
