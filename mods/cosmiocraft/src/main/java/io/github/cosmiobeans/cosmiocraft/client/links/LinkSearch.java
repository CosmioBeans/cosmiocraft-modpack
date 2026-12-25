package io.github.cosmiobeans.cosmiocraft.client.links;

import java.text.Normalizer;
import java.util.Locale;

/**
 * How well an item's name fits what a player has typed after a link's opening bracket. Works on plain strings and
 * needs nothing of the game.
 */
public final class LinkSearch {
    private LinkSearch() {
    }

    /** A text for comparing: lower case, without accents, so that "cafe" finds "Café". */
    public static String fold(String text) {
        String split = Normalizer.normalize(text.toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
        StringBuilder folded = new StringBuilder(split.length());
        for (int i = 0; i < split.length(); i++) {
            char c = split.charAt(i);
            if (Character.getType(c) != Character.NON_SPACING_MARK) {
                folded.append(c);
            }
        }
        return folded.toString();
    }

    /**
     * The place of a name for what is typed, both folded; the lower, the better: 0 the name itself, 1 the name
     * starts with it, 2 a word of the name starts with it, 3 the name holds it, 4 the name holds each of its words.
     * -1 when the name does not fit.
     */
    public static int rank(String name, String typed) {
        if (typed.isEmpty() || name.equals(typed)) {
            return 0;
        }
        if (name.startsWith(typed)) {
            return 1;
        }
        int at = name.indexOf(typed);
        if (at >= 0) {
            for (; at >= 0; at = name.indexOf(typed, at + 1)) {
                if (!Character.isLetterOrDigit(name.charAt(at - 1))) {
                    return 2;
                }
            }
            return 3;
        }
        if (typed.indexOf(' ') < 0) {
            return -1;
        }
        for (String word : typed.split(" ")) {
            if (!name.contains(word)) {
                return -1;
            }
        }
        return 4;
    }
}
