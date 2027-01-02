package io.github.cosmiobeans.cosmiocraft.guide;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * The words of a text, as the Guide's search compares them: lower case, without accents, and in English and Spanish
 * without their endings, so that "crystals growing" finds "a crystal grows". Chinese, Japanese and Korean write no
 * spaces between words, or long ones: there each pair of signs is a word.
 *
 * <p>With the words of a language come three lists from the pack's own file ({@code pack/guide/words.toml}): the words
 * a question is made of and that say nothing ("how", "the"), words that stand for each other ("teleport" and
 * "waystone"), and words that ask for a kind of page ("key", "tame"). Works on plain strings and needs nothing of the
 * game.
 */
public final class GuideWords {
    /** Words that end like another form of a word and are none: a bearing is no bear. */
    private static final Set<String> WHOLE = Set.of("bearing");
    private static final String[] SPANISH = {"aciones", "acion", "mente", "iendo", "ando", "ados", "adas", "idos", "idas",
        "ado", "ada", "ido", "ida", "ar", "er", "ir", "as", "os", "es", "a", "o", "e", "s"};

    private final String language;
    private final Set<String> empty;
    private final Map<String, List<String>> same;
    private final Map<String, GuidePage.Kind> asksFor;

    /** What a question asks with: its words, and the kinds of page some of them ask for. */
    record Question(List<String> words, Set<GuidePage.Kind> kinds) {
    }

    private GuideWords(String language, Set<String> empty, Map<String, List<String>> same,
            Map<String, GuidePage.Kind> asksFor) {
        this.language = language;
        this.empty = empty;
        this.same = same;
        this.asksFor = asksFor;
    }

    /**
     * The words of a language, by the game's code for it ("es_mx").
     *
     * @param empty   words that say nothing in a question
     * @param same    words, each with those a page may use in its place
     * @param asksFor words, each with the kind of page it asks for
     */
    public static GuideWords of(String code, List<String> empty, Map<String, List<String>> same,
            Map<String, GuidePage.Kind> asksFor) {
        String language = code.length() < 2 ? "" : code.substring(0, 2).toLowerCase(Locale.ROOT);
        GuideWords plain = new GuideWords(language, Set.of(), Map.of(), Map.of());
        Set<String> nothing = new HashSet<>();
        empty.forEach(word -> nothing.addAll(raw(word)));
        Map<String, List<String>> others = new HashMap<>();
        same.forEach((word, meant) -> {
            List<String> stems = new ArrayList<>();
            meant.forEach(other -> stems.addAll(plain.split(other)));
            others.put(plain.stem(fold(word)), List.copyOf(stems));
        });
        Map<String, GuidePage.Kind> kinds = new HashMap<>();
        asksFor.forEach((word, kind) -> kinds.put(plain.stem(fold(word)), kind));
        return new GuideWords(language, nothing, others, kinds);
    }

    /** The words of a text, in order. */
    public List<String> split(String text) {
        List<String> words = raw(text);
        words.replaceAll(this::stem);
        return words;
    }

    /** The words of a question, without those that say nothing; all of them when none of them says anything. */
    Question question(String text) {
        List<String> all = raw(text);
        List<String> words = new ArrayList<>();
        Set<GuidePage.Kind> kinds = new HashSet<>();
        for (String word : all) {
            String stem = stem(word);
            GuidePage.Kind kind = asksFor.get(stem);
            if (kind != null) {
                kinds.add(kind);
            }
            if (!empty.contains(word) && !words.contains(stem)) {
                words.add(stem);
            }
        }
        if (words.isEmpty()) {
            all.forEach(word -> words.add(stem(word)));
        }
        return new Question(words, kinds);
    }

    /** The words a page may use in place of this one. */
    List<String> others(String word) {
        return same.getOrDefault(word, List.of());
    }

    /** A text for comparing: lower case and without accents. */
    public static String fold(String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        boolean plain = true;
        for (int i = 0; i < lower.length() && plain; i++) {
            plain = lower.charAt(i) < 0x80;
        }
        if (plain) {
            return lower;
        }
        String split = Normalizer.normalize(lower, Normalizer.Form.NFKD);
        StringBuilder folded = new StringBuilder(split.length());
        for (int i = 0; i < split.length(); i++) {
            if (Character.getType(split.charAt(i)) != Character.NON_SPACING_MARK) {
                folded.append(split.charAt(i));
            }
        }
        // Korean syllables come apart above as accents do, and go together again here.
        return Normalizer.normalize(folded, Normalizer.Form.NFC);
    }

    /** The words of a text as written, but for capitals and accents: runs of letters and figures. */
    private static List<String> raw(String text) {
        List<String> words = new ArrayList<>();
        String folded = fold(text);
        int start = -1;
        boolean signs = false;
        for (int i = 0; i <= folded.length(); i++) {
            char c = i < folded.length() ? folded.charAt(i) : ' ';
            if (isQuote(c) && start >= 0 && i + 1 < folded.length() && Character.isLetter(folded.charAt(i + 1))) {
                // "player's" is one word, and its ending goes with the others; "don't" is "dont".
                continue;
            }
            boolean letter = Character.isLetterOrDigit(c);
            if (start >= 0 && (!letter || isSign(c) != signs)) {
                add(words, folded.substring(start, i), signs);
                start = -1;
            }
            if (letter && start < 0) {
                start = i;
                signs = isSign(c);
            }
        }
        return words;
    }

    private static void add(List<String> words, String run, boolean signs) {
        if (!signs) {
            words.add(clean(run));
        } else if (run.length() < 3) {
            words.add(run);
        } else {
            for (int i = 0; i + 1 < run.length(); i++) {
                words.add(run.substring(i, i + 2));
            }
        }
    }

    private static String clean(String run) {
        StringBuilder word = new StringBuilder(run.length());
        for (int i = 0; i < run.length(); i++) {
            if (!isQuote(run.charAt(i))) {
                word.append(run.charAt(i));
            }
        }
        return word.toString();
    }

    private static boolean isQuote(char c) {
        return c == '\'' || c == '\u2019';
    }

    /** Whether the character is one of a script whose words are not parted by spaces, or that joins many into one. */
    private static boolean isSign(char c) {
        if (c < 0x1100) {
            return false;
        }
        Character.UnicodeScript script = Character.UnicodeScript.of(c);
        return script == Character.UnicodeScript.HAN || script == Character.UnicodeScript.HIRAGANA
                || script == Character.UnicodeScript.KATAKANA || script == Character.UnicodeScript.HANGUL;
    }

    /** A word without its ending. */
    String stem(String word) {
        if (language.equals("en")) {
            return english(word);
        }
        if (language.equals("es")) {
            for (String ending : SPANISH) {
                if (word.endsWith(ending) && word.length() - ending.length() >= 3) {
                    return word.substring(0, word.length() - ending.length());
                }
            }
        }
        return word;
    }

    private static String english(String word) {
        String one = singular(word);
        if (WHOLE.contains(one)) {
            return one;
        }
        String stem = one;
        for (String ending : new String[] {"ing", "ed"}) {
            String rest = one.endsWith(ending) ? one.substring(0, one.length() - ending.length()) : "";
            // "string" and "breed" only look like other forms of a word.
            if (rest.length() >= 3 && !one.endsWith("eed") && rest.chars().anyMatch(GuideWords::isVowel)) {
                stem = withoutForm(rest);
                break;
            }
        }
        if (stem.length() > 4 && stem.endsWith("e")) {
            stem = stem.substring(0, stem.length() - 1);
        }
        // "berry" and "berries", "zombie" and "zombies".
        return stem.length() > 3 && stem.endsWith("y") && !isVowel(stem.charAt(stem.length() - 2))
                ? stem.substring(0, stem.length() - 1) + "i" : stem;
    }

    /** One of what an English word names several of. */
    private static String singular(String word) {
        int length = word.length();
        if (length < 4 || !word.endsWith("s") || word.endsWith("ss")) {
            return word;
        }
        if (length > 4 && word.endsWith("ies")) {
            return word.substring(0, length - 2);
        }
        for (String ending : new String[] {"sses", "xes", "ches", "shes"}) {
            if (length > 4 && word.endsWith(ending)) {
                return word.substring(0, length - 2);
            }
        }
        return word.substring(0, length - 1);
    }

    /** The word that is left of "digging" or "tamed" without the ending: "dig", with one g, and "tame", with its e. */
    private static String withoutForm(String rest) {
        int length = rest.length();
        char last = rest.charAt(length - 1);
        char before = rest.charAt(length - 2);
        if (last == before && length > 3 && "sl".indexOf(last) < 0 && !isVowel(last)) {
            return rest.substring(0, length - 1);
        }
        boolean short3 = length == 3 && !isVowel(rest.charAt(0)) && isVowel(before) && !isVowel(last);
        return short3 && "wx".indexOf(last) < 0 ? rest + "e" : rest;
    }

    private static boolean isVowel(int c) {
        return "aeiouy".indexOf(c) >= 0;
    }
}
