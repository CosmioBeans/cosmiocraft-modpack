package io.github.cosmiobeans.cosmiocraft_server;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import org.junit.jupiter.api.Test;

/**
 * Picking a language for a player: a shipped language whatever its case, English otherwise, a file for every shipped
 * language, one Spanish for every Spanish locale, and an unknown key back as itself.
 */
class TranslationsTest {
    private static final String KEY = "fml.menu.mods.info.description.cosmiocraft_server";

    @Test
    void picksAShippedLanguageWhateverTheCase() {
        assertEquals("es_ar", Translations.pickLanguage("es_AR"));
        assertEquals("zh_cn", Translations.pickLanguage(" ZH_CN "));
    }

    @Test
    void fallsBackToEnglish() {
        assertEquals("en_us", Translations.pickLanguage("en_gb"));
        assertEquals("en_us", Translations.pickLanguage(""));
        assertEquals("en_us", Translations.pickLanguage(null));
    }

    @Test
    void everyShippedLanguageHasItsFile() {
        String english = Translations.get("en_us", KEY);
        assertNotEquals(KEY, english);
        for (String language : Translations.SHIPPED) {
            if (!language.equals("en_us")) {
                assertNotEquals(english, Translations.get(language, KEY), language + " is missing or still English");
            }
        }
    }

    @Test
    void spanishIsTheSameInEverySpanishLocale() {
        assertEquals(Translations.get("es_es", KEY), Translations.get("es_mx", KEY));
        assertEquals(Translations.get("es_es", KEY), Translations.get("es_ar", KEY));
    }

    @Test
    void anUnknownKeyComesBackAsItself() {
        assertEquals("no.such.key", Translations.get("de_de", "no.such.key"));
    }
}
