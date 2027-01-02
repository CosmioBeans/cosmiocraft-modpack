package io.github.cosmiobeans.cosmiocraft.guide;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class GuideWordsTest {
    private static GuideWords words(String code) {
        return GuideWords.of(code, List.of(), Map.of(), Map.of());
    }

    @Test
    void oneWordInItsFormsIsOne() {
        GuideWords english = words("en_us");
        for (String forms : List.of("crop crops crop's", "tame tamed tames taming", "battery batteries", "berry berries",
                "zombie zombies", "cookie cookies", "dig digs digging", "breed breeds breeding", "string strings", "box boxes",
                "axe axes", "torch torches", "build building buildings", "ride rides riding", "mix mixed mixing", "add added adding",
                "trade trades traded trading", "place placed places", "eat eating", "bearing bearings", "glass glasses",
                "kill killed killing", "seed seeds", "store stored storing", "fly flying", "speed speeds", "key keys")) {
            String[] all = forms.split(" ");
            for (String form : all) {
                assertEquals(english.split(all[0]), english.split(form), form);
            }
        }
        for (String pair : List.of("fire fir", "cape cap", "bearing bear")) {
            String[] both = pair.split(" ");
            assertNotEquals(english.split(both[0]), english.split(both[1]), pair);
        }
        assertEquals(List.of("glass", "boss"), english.split("glass boss"));
    }

    @Test
    void capitalsAccentsAndSignsDoNotCount() {
        assertEquals(List.of("fenix"), words("fr_fr").split("F\u00e9nix!"));
        assertEquals(words("es_es").split("misi\u00f3n"), words("es_es").split("MISION"));
        assertEquals(List.of("1k", "4k"), words("en_us").split("1K \u2192 4K"));
    }

    @Test
    void aScriptWithoutSpacesIsReadInPairs() {
        assertEquals(List.of("\u7d05\u77f3", "\u77f3\u706b", "\u706b\u628a"), words("zh_cn").split("\u7d05\u77f3\u706b\u628a"));
    }

    @Test
    void wordsThatSayNothingAreLeftOutUnlessThereAreNoOthers() {
        GuideWords english = GuideWords.of("en_us", List.of("what", "is", "this"), Map.of(), Map.of());
        assertEquals(List.of("lava"), english.question("What is lava?").words());
        assertEquals(english.split("what is this"), english.question("what is this").words());
    }
}
