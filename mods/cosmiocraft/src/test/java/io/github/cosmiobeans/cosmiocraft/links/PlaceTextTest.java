package io.github.cosmiobeans.cosmiocraft.links;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.links.PlaceText.Place;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The coordinates in curly brackets of a chat message: which are found, and what they say. */
class PlaceTextTest {
    private static Place one(String text) {
        List<PlaceText.Token> tokens = PlaceText.tokens(text);
        assertEquals(1, tokens.size(), text);
        return tokens.get(0).place();
    }

    @Test
    void threeNumbersAreAPlaceAndTwoAreOneWithoutAHeight() {
        assertEquals(new Place(120, 64, -340, null), one("base at {120 64 -340}!"));
        assertEquals(new Place(120, null, -340, null), one("{120 -340}"));
        assertEquals(new PlaceText.Token(8, 21, new Place(120, 64, -340, null)), PlaceText.tokens("base at {120 64 -340}!").get(0));
    }

    @Test
    void theWaysOfWritingNumbersAreOnePlace() {
        for (String text : List.of("{120, 64, -340}", "{120,64,-340}", "{ 120  64  -340 }", "{X: 120, Y: 64, Z: -340}",
                "{x=120 y=64 z=-340}", "{120.512 / 64.00000 / -339.2}", "{x120 y64 z-340}")) {
            assertEquals(new Place(120, 64, -340, null), one(text), text);
        }
        assertEquals(new Place(-1, null, -1, null), one("{X -0.5 Z -0.01}"));
    }

    @Test
    void aDimensionMayFollow() {
        assertEquals(new Place(15, 70, -42, "the_nether"), one("{15 70 -42 the_nether}"));
        assertEquals(new Place(15, null, -42, "aether:the_aether"), one("{15, -42, aether:the_aether}"));
        assertEquals("{15 70 -42 the_nether}", one("{15, 70, -42, the_nether}").written());
        assertEquals("{15 -42}", one("{15 / -42}").written());
        assertEquals("15, 70, -42", one("{15 70 -42}").numbers(", "));
    }

    @Test
    void whatIsNoPlaceStaysText() {
        for (String text : List.of("120 64 -340", "{}", "{120}", "{1 2 3 4}", "{120 64 -340", "{one two}", "[120 64 -340]",
                "/say {120 64 -340}", "{120 64 -340 The Nether}", "{40000000 64 0}", "{0 64 -30000001}", "{0 9999 0}",
                "{1e3 64 0}", "{120;64;-340}")) {
            assertTrue(PlaceText.tokens(text).isEmpty(), text);
        }
    }

    @Test
    void aMessageHoldsSeveralButNotEndless() {
        List<PlaceText.Token> tokens = PlaceText.tokens("{1 2 3} to {4 5 6}");
        assertEquals(List.of(new Place(1, 2, 3, null), new Place(4, 5, 6, null)),
                tokens.stream().map(PlaceText.Token::place).toList());
        assertEquals(LinkText.MOST, PlaceText.tokens("{1 2 3}".repeat(30)).size());
    }

    @Test
    void aWholeTextIsReadAsAPlace() {
        assertEquals(new Place(1, 2, 3, "the_end"), PlaceText.only("{1 2 3 the_end}"));
        assertNull(PlaceText.only("at {1 2 3}"));
        assertNull(PlaceText.only("{1 2 3}{1 2 3}"));
        assertNull(PlaceText.only(null));
    }

    @Test
    void theBracketBeingWrittenIsFound() {
        assertEquals(5, LinkText.open("look {12", 8, '{', '}'));
        assertEquals(-1, LinkText.open("look {12 5} and", 15, '{', '}'));
        assertEquals(-1, LinkText.open("look [dia", 9, '{', '}'));
        assertEquals(-1, LinkText.open("/say {12", 8, '{', '}'));
    }
}
