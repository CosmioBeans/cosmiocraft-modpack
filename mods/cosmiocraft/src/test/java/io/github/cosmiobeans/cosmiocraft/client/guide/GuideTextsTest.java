package io.github.cosmiobeans.cosmiocraft.client.guide;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.guide.GuideIndex;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class GuideTextsTest {
    private static GuideIndex notes(GuideTexts texts) {
        return new GuideIndex(texts.notes().stream().map(note -> new GuidePage(GuidePage.Kind.NOTE, note.id(), note.title(),
                "", note.text(), "", note.words(), "")).toList(), texts.words());
    }

    @Test
    void everyLanguageOfThePackHasItsTexts() {
        int notes = GuideTexts.load("en_us").notes().size();
        assertTrue(notes > 50);
        for (String code : List.of("en_gb", "es_mx", "de_de", "fr_ca", "it_it", "pl_pl", "pt_br", "tr_tr", "ru_ru", "ja_jp", "ko_kr", "zh_tw")) {
            GuideTexts texts = GuideTexts.load(code);
            assertEquals(notes, texts.notes().size(), code);
            assertFalse(texts.keys().isEmpty(), code);
            assertFalse(texts.mods().isEmpty(), code);
        }
        assertEquals(notes, GuideTexts.load("nl_nl").notes().size(), "a language the pack does not have gets the English texts");
    }

    @Test
    void everyNoteIsFoundByItsOwnName() {
        for (String code : List.of("en_us", "es_es")) {
            GuideTexts texts = GuideTexts.load(code);
            GuideIndex index = notes(texts);
            for (GuideTexts.Note note : texts.notes()) {
                assertEquals(note.title(), index.search(note.title(), 1).get(0).page().title(), code);
            }
        }
    }

    @Test
    void questionsAsPlayersWriteThemFindTheirNote() {
        GuideIndex index = notes(GuideTexts.load("en_us"));
        Map.ofEntries(
                Map.entry("why cant i sleep", "sleep"),
                Map.entry("how do i get netherite", "netherite"),
                Map.entry("i lost my stuff when i died", "death"),
                Map.entry("compass is just spinning in circles", "meteorites"),
                Map.entry("how do i set the barrel's item on the front", "barrel_display"),
                Map.entry("how do i transfer xp into an item", "experience_store"),
                Map.entry("how do i move enchantments from a sword to a book", "grindstone_book"),
                Map.entry("how do i make my backpack bigger", "backpack_bigger"),
                Map.entry("how do i claim land so nobody breaks my base", "claim_land"),
                Map.entry("how do i share coordinates in chat", "coordinates"),
                Map.entry("the game is laggy", "low_fps")).forEach((question, id) ->
                        assertEquals(id, index.search(question, 1).get(0).page().id(), question));
    }

    @Test
    void theFirstPagesExamplesFindAPage() {
        for (String code : List.of("en_us", "es_es")) {
            GuideIndex index = notes(GuideTexts.load(code));
            String[] questions = code.equals("en_us")
                    ? new String[] {"Where is certus quartz found?", "How is a dragonfly tamed?", "Why do crops not grow?", "Where do items go after death?"}
                    : new String[] {"\u00bfD\u00f3nde se encuentra el cuarzo certus?", "\u00bfC\u00f3mo se domestica una lib\u00e9lula?",
                        "\u00bfPor qu\u00e9 no crecen los cultivos?", "\u00bfD\u00f3nde quedan los objetos al morir?"};
            String[] notes = {"certus_finding", "dragonfly", "crops", "death"};
            for (int i = 0; i < questions.length; i++) {
                assertEquals(notes[i], index.search(questions[i], 1).get(0).page().id(), questions[i]);
            }
        }
    }

    @Test
    void aMobsFoodIsTheTagOfItsOwnNameOnly() {
        assertTrue(GuideReader.isOf(List.of("cow", "food"), List.of("cow")));
        assertTrue(GuideReader.isOf(List.of("animal", "foods", "red", "pandas"), List.of("red", "panda")));
        assertTrue(GuideReader.isOf(List.of("items", "can", "tame", "dragonfly"), List.of("dragonfly")));
        assertFalse(GuideReader.isOf(List.of("polar", "bear", "food"), List.of("bear")));
        assertFalse(GuideReader.isOf(List.of("panda", "food"), List.of("red", "panda")));
        assertFalse(GuideReader.isOf(List.of("cow", "leather"), List.of("cow")));
    }
}
