package io.github.cosmiobeans.cosmiocraft.guide;

import java.util.List;
import java.util.function.UnaryOperator;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * One page of the Guide: what the search looks through, and what the window shows of it at once. The rest of a page
 * (the picture, the items beside it) is looked up when it is opened.
 *
 * @param kind    where the page comes from
 * @param id      the page's own id within its kind: a note's key, a quest's number, an item's or a mob's id
 * @param title   the name over the page
 * @param source  the line under the name, and under it in the list: the chapter of a quest, the mod of an item
 * @param text    what the page says, its paragraphs parted by line feeds; may be empty for an item. {@code {key:<id>}}
 *                in it stands for the key the player has that on
 * @param more    what the page says in another form, as pictures of items; only the search reads it
 * @param words   other words the page is found by and does not show
 * @param picture the item or the mob shown large ("minecraft:bone", or "entity/minecraft:wolf"), or empty
 */
public record GuidePage(Kind kind, String id, String title, String source, String text, String more,
        List<String> words, String picture) {
    /** How a picture's name begins when it is a mob. */
    public static final String MOB = "entity/";
    /** How it begins when it is an effect's sign. */
    public static final String EFFECT = "effect/";
    private static final Pattern KEY = Pattern.compile("\\{key:([^{}]+)}");

    /**
     * The kinds of pages, and how far a page of each goes up in the results: a text written for this pack answers a
     * question better than an item that has its words in its name.
     */
    public enum Kind {
        NOTE(1.7F),
        QUEST(1.3F),
        MANUAL(1.3F),
        MOB(1.15F),
        SCENE(1.05F),
        ITEM(0.95F),
        EFFECT(0.9F),
        MOD(0.9F),
        KEY(0.8F);

        final float weight;

        Kind(float weight) {
            this.weight = weight;
        }
    }

    public GuidePage {
        words = List.copyOf(words);
    }

    /** The text with each key's place filled in. */
    public String text(UnaryOperator<String> keyName) {
        return text.indexOf('{') < 0 ? text
                : KEY.matcher(text).replaceAll(found -> Matcher.quoteReplacement(keyName.apply(found.group(1))));
    }

    /** All the words the search reads: the text without the keys' places, and the rest. */
    String read() {
        String plain = text(key -> "");
        return more.isEmpty() ? plain : plain.isEmpty() ? more : plain + "\n" + more;
    }
}
