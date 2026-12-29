package io.github.cosmiobeans.cosmiocraft.links;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * The text side of web links: which words of a chat message are web addresses. A word is one when it starts with
 * {@code http://}, {@code https://} or {@code www.} and names a site as a browser's address line does. Anything else
 * stays text, so a file's name, a version number and a sentence without a space after its full stop are no links.
 * This class works on plain strings and needs nothing of the game.
 */
public final class WebText {
    /** What a word may hold in front of its address: an opening bracket or quotation mark. */
    private static final String BEFORE = "([{<\"'";
    /** What a word may hold after its address: the marks that end a sentence, and what closes {@link #BEFORE}. */
    private static final String AFTER = ".,;:!?)]}>\"'";

    private WebText() {
    }

    /**
     * An address in a text: {@code start} is the place of its first character, {@code end} the place after its last,
     * and {@code page} what it opens (the address itself, with {@code https://} in front of a bare {@code www.}).
     */
    public record Address(int start, int end, String page) {
    }

    /** The addresses in a text, in their order. */
    public static List<Address> addresses(String text) {
        List<Address> addresses = new ArrayList<>();
        int at = 0;
        while (at < text.length()) {
            if (Character.isWhitespace(text.charAt(at))) {
                at++;
                continue;
            }
            int end = at;
            while (end < text.length() && !Character.isWhitespace(text.charAt(end))) {
                end++;
            }
            Address address = inWord(text, at, end);
            if (address != null) {
                addresses.add(address);
            }
            at = end;
        }
        return addresses;
    }

    /** The address of the word between two places of a text, or null when the word is none. */
    private static Address inWord(String text, int from, int to) {
        int start = from;
        while (start < to && BEFORE.indexOf(text.charAt(start)) >= 0) {
            start++;
        }
        boolean bare = text.regionMatches(true, start, "www.", 0, 4);
        if (!bare && !text.regionMatches(true, start, "http://", 0, 7)
                && !text.regionMatches(true, start, "https://", 0, 8)) {
            return null;
        }
        int end = to;
        while (end > start && AFTER.indexOf(text.charAt(end - 1)) >= 0 && !closesItsOwn(text, start, end)) {
            end--;
        }
        String page = page((bare ? "https://" : "") + text.substring(start, end));
        return page == null ? null : new Address(start, end, page);
    }

    /** Whether an address ends in a bracket that closes one of its own, as in {@code /wiki/Moon_(disambiguation)}. */
    private static boolean closesItsOwn(String text, int start, int end) {
        if (text.charAt(end - 1) != ')') {
            return false;
        }
        int open = 0;
        for (int i = start; i < end - 1; i++) {
            char c = text.charAt(i);
            open += c == '(' ? 1 : c == ')' ? -1 : 0;
        }
        return open > 0;
    }

    /**
     * An address as given, when it is one a link may open, and null otherwise. It has to read as an address at all
     * (the game opens a link with the same reader, {@link URI}), be of the web ({@code http} or {@code https}), and
     * name its site plainly:
     * <ul>
     * <li>a host name with a dot in it, in the letters, digits and hyphens a host name is made of. Letters of other
     * alphabets, which can look like these, make no link, and neither does a name without a dot, such as
     * {@code localhost};
     * <li>no name and password in front of the host, the part before an {@code @}, which is how an address is made
     * to look like another site's.
     * </ul>
     */
    public static String page(String address) {
        URI uri;
        try {
            uri = new URI(address);
        } catch (URISyntaxException e) {
            return null;
        }
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (scheme == null || host == null || uri.getRawUserInfo() != null) {
            return null;
        }
        scheme = scheme.toLowerCase(Locale.ROOT);
        if (!scheme.equals("http") && !scheme.equals("https")) {
            return null;
        }
        return host.indexOf('.') > 0 && !host.endsWith(".") ? address : null;
    }
}
