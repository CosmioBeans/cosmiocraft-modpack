package io.github.cosmiobeans.cosmiocraft.links;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import org.junit.jupiter.api.Test;

/** The names in brackets of a chat message: which are found, and how a message is cut into text and links. */
class LinkTextTest {
    @Test
    void aNameLosesWhatAMessageMayNotHold() {
        assertEquals("Diamond Pickaxe", LinkText.name("Diamond Pickaxe"));
        assertEquals("Diamond Pickaxe", LinkText.name("  Diamond \u00A0  Pickaxe\n"));
        assertEquals("Sword of the King", LinkText.name("\u00A76Sword [of] the\u00A7r King"));
        assertEquals("", LinkText.name(" \u00A7a "));
        assertEquals(LinkText.LONGEST, LinkText.name("x".repeat(200)).length());
        // A name cut at a space does not end in one.
        assertEquals("a".repeat(47), LinkText.name("a".repeat(47) + " " + "b".repeat(20)));
    }

    @Test
    void namesInBracketsAreFoundInOrder() {
        List<LinkText.Token> tokens = LinkText.tokens("look at [Diamond Pickaxe] and [Bread]!");
        assertEquals(2, tokens.size());
        assertEquals(new LinkText.Token(8, 25, "Diamond Pickaxe"), tokens.get(0));
        assertEquals("Bread", tokens.get(1).name());
        assertEquals("]", "look at [Diamond Pickaxe] and [Bread]!".substring(tokens.get(1).end() - 1, tokens.get(1).end()));
    }

    @Test
    void whatIsNoNameIsNoLink() {
        assertEquals(0, LinkText.tokens("no brackets").size());
        assertEquals(0, LinkText.tokens("[] [ ] [ padded ] [two  spaces]").size());
        assertEquals(0, LinkText.tokens("/give @s stick[custom_name='[x]']").size());
        assertEquals(0, LinkText.tokens("[" + "x".repeat(LinkText.LONGEST + 1) + "]").size());
        assertEquals(1, LinkText.tokens("[" + "x".repeat(LinkText.LONGEST) + "]").size());
        // The innermost pair is the name; a bracket left open or closed twice is text.
        List<LinkText.Token> tokens = LinkText.tokens("a [b [c] d] e] [f");
        assertEquals(1, tokens.size());
        assertEquals("c", tokens.get(0).name());
    }

    @Test
    void theLinkBeingWrittenIsTheOpenBracketBeforeTheCursor() {
        assertEquals(5, LinkText.open("look [dia", 9));
        assertEquals(5, LinkText.open("look [", 6));
        assertEquals(-1, LinkText.open("look [dia] and", 14));
        assertEquals(15, LinkText.open("look [dia] and [br", 18));
        assertEquals(-1, LinkText.open("look", 4));
        assertEquals(-1, LinkText.open("/say [dia", 9));
        assertEquals(-1, LinkText.open("[dia", 0));
        // The cursor inside a finished link: it is being written again.
        assertEquals(0, LinkText.open("[diamond]", 4));
        assertEquals(-1, LinkText.open("[" + "x".repeat(LinkText.LONGEST + 1), LinkText.LONGEST + 2));
    }

    @Test
    void aMessageIsCutIntoTextAndLinks() {
        List<LinkText.Piece> pieces = LinkText.pieces("trade [Bread] for [Diamond]?", List.of("Diamond", "Bread"));
        assertEquals(List.of(new LinkText.Piece("trade ", -1), new LinkText.Piece(null, 1), new LinkText.Piece(" for ", -1),
                new LinkText.Piece(null, 0), new LinkText.Piece("?", -1)), pieces);
        assertEquals(List.of(new LinkText.Piece(null, 0)), LinkText.pieces("[Bread]", List.of("Bread")));
    }

    @Test
    void aNameWithoutAnItemStaysText() {
        assertNull(LinkText.pieces("an [afk] note", List.of("Bread")));
        assertNull(LinkText.pieces("no brackets", List.of("Bread")));
        assertEquals(List.of(new LinkText.Piece("[afk] ", -1), new LinkText.Piece(null, 0)),
                LinkText.pieces("[afk] [Bread]", List.of("Bread")));
    }

    @Test
    void twoLinksOfOneNameKeepTheirOrderAndAThirdStaysText() {
        List<LinkText.Piece> pieces = LinkText.pieces("[Sword] [Sword] [Sword]", List.of("Sword", "Sword"));
        assertEquals(List.of(new LinkText.Piece(null, 0), new LinkText.Piece(" ", -1), new LinkText.Piece(null, 1),
                new LinkText.Piece(" [Sword]", -1)), pieces);
    }
}
