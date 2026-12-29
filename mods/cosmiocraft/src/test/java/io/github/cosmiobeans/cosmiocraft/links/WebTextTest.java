package io.github.cosmiobeans.cosmiocraft.links;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import org.junit.jupiter.api.Test;

/** The web addresses of a chat message: which words are addresses, where each ends, and what it opens. */
class WebTextTest {
    /** The addresses of a text, each as it was written. */
    private static List<String> written(String text) {
        return WebText.addresses(text).stream().map(address -> text.substring(address.start(), address.end())).toList();
    }

    /** The pages the addresses of a text open. */
    private static List<String> pages(String text) {
        return WebText.addresses(text).stream().map(WebText.Address::page).toList();
    }

    @Test
    void aWordThatStartsAsAnAddressIsOne() {
        String text = "see https://example.com/a?b=1#c and http://example.org now";
        List<WebText.Address> addresses = WebText.addresses(text);
        assertEquals(2, addresses.size());
        assertEquals(new WebText.Address(4, 31, "https://example.com/a?b=1#c"), addresses.get(0));
        assertEquals("http://example.org", text.substring(addresses.get(1).start(), addresses.get(1).end()));
        assertEquals(List.of("https://example.com"), pages("https://example.com"));
        assertEquals(List.of("HTTPS://Example.com/Page"), pages("HTTPS://Example.com/Page"));
        assertEquals(List.of("https://example.com:8443/a/b"), pages("\thttps://example.com:8443/a/b\n"));
        // A server's map: an address by its numbers opens as any other.
        assertEquals(List.of("http://192.168.1.10:8100/map"), pages("the map is at http://192.168.1.10:8100/map"));
    }

    @Test
    void aBareWwwOpensOverHttps() {
        assertEquals(List.of("www.example.com/wiki"), written("look at www.example.com/wiki"));
        assertEquals(List.of("https://www.example.com/wiki"), pages("look at www.example.com/wiki"));
        assertEquals(List.of("https://WWW.Example.com"), pages("WWW.Example.com"));
    }

    @Test
    void whatEndsASentenceOrClosesABracketIsNotOfTheAddress() {
        assertEquals(List.of("https://example.com"), written("it is on https://example.com."));
        assertEquals(List.of("https://example.com/a", "https://example.com/a"),
                written("https://example.com/a, or https://example.com/a!?"));
        assertEquals(List.of("https://example.com/a", "https://example.com/b"),
                written("(https://example.com/a) and <https://example.com/b>;"));
        assertEquals(List.of("www.example.com"), written("\"www.example.com\"..."));
        assertEquals(List.of("https://example.com/a:b"), written("['https://example.com/a:b']:"));
        // A bracket that closes one of the address's own stays; one more does not.
        assertEquals(List.of("https://example.com/wiki/Moon_(disambiguation)"),
                written("https://example.com/wiki/Moon_(disambiguation)"));
        assertEquals(List.of("https://example.com/wiki/Moon_(disambiguation)"),
                written("(see https://example.com/wiki/Moon_(disambiguation))."));
        assertEquals(List.of("https://example.com/a"), written("https://example.com/a)"));
    }

    @Test
    void whatOnlyHoldsADotIsNoAddress() {
        for (String text : List.of("file.txt", "example.com", "pack 1.12.5", "done.next", "a.b.c/d", "192.168.1.10",
                "wwwexample.com", "notwww.example.com", "xhttps://example.com", "link:https://example.com",
                "www", "www.", "www..com", "http://", "https://", "https:// example.com", "https:/example.com")) {
            assertEquals(List.of(), WebText.addresses(text), text);
        }
    }

    @Test
    void onlyTheWebOpens() {
        for (String text : List.of("ftp://example.com/file", "file:///C:/Windows/system.ini",
                "mailto:someone@example.com", "javascript://example.com/%0Aalert(1)", "minecraft://example.com",
                "steam://run/1")) {
            assertEquals(List.of(), WebText.addresses(text), text);
        }
        assertNull(WebText.page("ftp://example.com"));
        assertNull(WebText.page("example.com"));
        assertNull(WebText.page("//example.com"));
        assertEquals("http://example.com", WebText.page("http://example.com"));
    }

    @Test
    void anAddressNamesItsSitePlainly() {
        // A name and a password in front of the host make an address look like another site's.
        assertEquals(List.of(), WebText.addresses("https://example.com@example.net/login"));
        assertEquals(List.of(), WebText.addresses("https://user:secret@example.com"));
        assertEquals(List.of(), WebText.addresses("https://example.com%2F@example.net"));
        // After the host, an @ is of the page.
        assertEquals(List.of("https://example.com/@someone"), pages("https://example.com/@someone"));
        // A Cyrillic letter in place of the Latin one it looks like.
        assertEquals(List.of(), WebText.addresses("https://ex\u0430mple.com"));
        assertEquals(List.of(), WebText.addresses("www.ex\u0430mple.com"));
        // Other alphabets after the host are of the page, as a browser's address line shows them.
        assertEquals(List.of("https://example.com/wiki/M\u00FCll"), pages("https://example.com/wiki/M\u00FCll"));
        // No dot, or nothing a host name is made of.
        assertEquals(List.of(), WebText.addresses("http://localhost:8080/admin"));
        assertEquals(List.of(), WebText.addresses("http://[::1]/admin"));
        assertEquals(List.of(), WebText.addresses("https://my_site.example.com"));
        assertEquals(List.of(), WebText.addresses("https://.example.com"));
    }

    @Test
    void whatTheGameCouldNotOpenStaysText() {
        // The game reads a link's address the same way before it opens it; what does not read is no link.
        for (String text : List.of("https://example.com/{id}", "https://example.com/a|b", "https://example.com/a\\b",
                "https://example.com/100%", "https://exa^mple.com")) {
            assertEquals(List.of(), WebText.addresses(text), text);
        }
    }
}
