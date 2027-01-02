package io.github.cosmiobeans.cosmiocraft.guide;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.IntStream;

/**
 * The Guide's search: which pages answer a question best. It goes by words, and knows nothing of their meaning: a page
 * counts the more of the question's words it has, the rarer they are in all pages, and more for a word in its name or
 * among the words it was given than for one in its text. Every word of a question can be answered by another that
 * stands for it, by one that begins with it, and, if no page has it, by one that is written almost like it.
 *
 * <p>Built once from all pages and never changed after, so any thread may search. Needs nothing of the game.
 */
public final class GuideIndex {
    private static final float NAME = 2.4F;
    private static final float GIVEN = 2.1F;
    private static final float TEXT = 1;
    /** What a word is worth that stands for the one asked for, that begins with it, or is written almost like it. */
    private static final float OTHER = 0.62F;
    private static final float BEGINS = 0.8F;
    private static final float ALMOST = 0.6F;
    /** How many words that begin with the last one typed, or are almost like one, are looked up. */
    private static final int MOST_BEGINNINGS = 40;
    private static final int MOST_ALMOST = 6;
    /** From this length on a word may have one letter wrong, and from the other on, two. */
    private static final int ONE_WRONG = 4;
    private static final int TWO_WRONG = 8;
    /** A page asked for by its kind ("which key", "what eats") counts this much more. */
    private static final float ASKED_KIND = 1.9F;
    /** A page whose whole name is in the question, one the question is the name of, and one without a text. */
    private static final float NAMED = 1.5F;
    private static final float IS_NAME = 2.2F;
    private static final float NO_TEXT = 0.55F;
    /** How many of a question's words a page answers counts by this share; the rest of the points it has anyway. */
    private static final float BY_COVER = 0.7F;
    /** Of the results, so many at most are plain items: a wood has a door, a boat and a sign in every kind. */
    private static final int MOST_ITEMS = 8;
    private static final int COUNT_BITS = 3;
    private static final int COUNT_MOST = (1 << COUNT_BITS) - 1;

    /** A page found, and how well it answers. */
    public record Found(GuidePage page, float score) {
    }

    private final GuideWords words;
    private final GuidePage[] pages;
    private final String[] names;
    /** Every word of the pages, in order, and for each the pages that have it: page, then its counts in three fields. */
    private final String[] known;
    private final int[][] places;
    private final short[] nameLength;
    private final short[] textLength;
    private final float meanName;
    private final float meanText;

    public GuideIndex(List<GuidePage> all, GuideWords words) {
        this.words = words;
        pages = all.toArray(GuidePage[]::new);
        names = new String[pages.length];
        nameLength = new short[pages.length];
        textLength = new short[pages.length];
        if (pages.length >= 1 << 32 - 3 * COUNT_BITS) {
            throw new IllegalArgumentException("Too many pages: " + pages.length);
        }
        Map<String, Places> byWord = new HashMap<>();
        Map<String, int[]> counts = new HashMap<>();
        long name = 0;
        long text = 0;
        for (int i = 0; i < pages.length; i++) {
            GuidePage page = pages[i];
            counts.clear();
            List<String> title = words.split(page.title());
            names[i] = String.join(" ", title);
            nameLength[i] = (short) Math.min(title.size(), Short.MAX_VALUE);
            count(counts, title, 0);
            count(counts, words.split(page.source()), 1);
            for (String given : page.words()) {
                count(counts, words.split(given), 1);
            }
            List<String> body = words.split(page.read());
            textLength[i] = (short) Math.min(body.size(), Short.MAX_VALUE);
            count(counts, body, 2);
            name += nameLength[i];
            text += textLength[i];
            for (Map.Entry<String, int[]> entry : counts.entrySet()) {
                int packed = i;
                for (int field = 0; field < 3; field++) {
                    packed = packed << COUNT_BITS | Math.min(entry.getValue()[field], COUNT_MOST);
                }
                byWord.computeIfAbsent(entry.getKey(), key -> new Places()).add(packed);
            }
        }
        meanName = Math.max(1, (float) name / Math.max(1, pages.length));
        meanText = Math.max(1, (float) text / Math.max(1, pages.length));
        known = byWord.keySet().toArray(String[]::new);
        Arrays.sort(known);
        places = new int[known.length][];
        for (int i = 0; i < known.length; i++) {
            places[i] = byWord.get(known[i]).trimmed();
        }
    }

    private static final class Places {
        private int[] list = new int[2];
        private int size;

        void add(int place) {
            if (size == list.length) {
                list = Arrays.copyOf(list, size * 2);
            }
            list[size++] = place;
        }

        int[] trimmed() {
            return Arrays.copyOf(list, size);
        }
    }

    private static void count(Map<String, int[]> counts, List<String> words, int field) {
        for (String word : words) {
            counts.computeIfAbsent(word, key -> new int[3])[field]++;
        }
    }

    public int size() {
        return pages.length;
    }

    /** All pages, in the order they were given. */
    public List<GuidePage> pages() {
        return List.of(pages);
    }

    /** How many different words the pages have. */
    public int wordCount() {
        return known.length;
    }

    /** The pages that answer a question best, best first, {@code most} of them at most. */
    public List<Found> search(String question, int most) {
        GuideWords.Question asked = words.question(question);
        if (asked.words().isEmpty()) {
            return List.of();
        }
        boolean typing = !question.isEmpty() && Character.isLetterOrDigit(question.charAt(question.length() - 1));
        float[] score = new float[pages.length];
        float[] cover = new float[pages.length];
        float[] best = new float[pages.length];
        float total = 0;
        for (int i = 0; i < asked.words().size(); i++) {
            String word = asked.words().get(i);
            Map<Integer, Float> meant = meant(word, typing && i == asked.words().size() - 1);
            // A word no page has makes the question harder to answer, but no page worse than another.
            float rare = meant.isEmpty() ? 0 : rarity(meant);
            total += rare;
            Arrays.fill(best, 0);
            for (Map.Entry<Integer, Float> one : meant.entrySet()) {
                float worth = one.getValue();
                for (int place : places[one.getKey()]) {
                    int page = place >>> 3 * COUNT_BITS;
                    float points = worth * points(place, page);
                    if (points > best[page]) {
                        best[page] = points;
                    }
                }
            }
            for (int page = 0; page < best.length; page++) {
                if (best[page] > 0) {
                    score[page] += rare * best[page];
                    cover[page] += rare * Math.min(1, best[page] / TEXT + 0.25F);
                }
            }
        }
        if (total == 0) {
            return List.of();
        }
        String whole = String.join(" ", words.split(question));
        String plain = String.join(" ", asked.words());
        for (int page = 0; page < score.length; page++) {
            if (score[page] > 0) {
                score[page] *= rank(page, Math.min(1, cover[page] / total), asked, whole, plain);
            }
        }
        return best(score, most);
    }

    /** What a page's points are multiplied by: its kind, how much of the question it answers, and its name. */
    private float rank(int page, float cover, GuideWords.Question asked, String whole, String plain) {
        float by = 1 - BY_COVER + BY_COVER * cover * cover;
        by *= pages[page].kind().weight;
        if (asked.kinds().contains(pages[page].kind())) {
            by *= ASKED_KIND;
        }
        if (textLength[page] == 0) {
            by *= NO_TEXT;
        }
        String name = names[page];
        if (name.equals(whole) || name.equals(plain)) {
            by *= IS_NAME;
        } else if (!name.isEmpty() && (" " + whole + " ").contains(" " + name + " ")) {
            by *= name.indexOf(' ') > 0 ? NAMED : (1 + NAMED) / 2;
        }
        return by;
    }

    /** What a word is worth on a page: most in its name, and the less the longer the field is that holds it. */
    private float points(int place, int page) {
        int inName = place >>> 2 * COUNT_BITS & COUNT_MOST;
        int given = place >>> COUNT_BITS & COUNT_MOST;
        int inText = place & COUNT_MOST;
        float points = 0;
        if (inName > 0) {
            points += NAME * 2.2F * inName / (inName + 1.2F * (0.4F + 0.6F * nameLength[page] / meanName));
        }
        if (given > 0) {
            points += GIVEN * 2 * given / (given + 1F);
        }
        if (inText > 0) {
            points += TEXT * 2.2F * inText / (inText + 1.2F * (0.5F + 0.5F * textLength[page] / meanText));
        }
        return points;
    }

    /** The words of the pages that answer a word of the question, by their place, each with what it is worth. */
    private Map<Integer, Float> meant(String word, boolean typing) {
        Map<Integer, Float> meant = new HashMap<>();
        int exact = Arrays.binarySearch(known, word);
        if (exact >= 0) {
            meant.put(exact, 1F);
        }
        for (String other : words.others(word)) {
            int at = Arrays.binarySearch(known, other);
            if (at >= 0) {
                meant.merge(at, OTHER, Math::max);
            }
        }
        if (word.length() >= 2 && (typing || exact < 0)) {
            int at = exact >= 0 ? exact + 1 : -exact - 1;
            for (int i = 0; i < MOST_BEGINNINGS && at < known.length && known[at].startsWith(word); i++, at++) {
                meant.merge(at, BEGINS, Math::max);
            }
        }
        if (meant.isEmpty() && word.length() >= ONE_WRONG) {
            int wrong = word.length() >= TWO_WRONG ? 2 : 1;
            int[] almost = IntStream.range(0, known.length)
                    .filter(i -> Math.abs(known[i].length() - word.length()) <= wrong
                            && known[i].charAt(0) == word.charAt(0) && distance(known[i], word, wrong) <= wrong)
                    .boxed().sorted((a, b) -> Integer.compare(places[b].length, places[a].length))
                    .limit(MOST_ALMOST).mapToInt(Integer::intValue).toArray();
            for (int at : almost) {
                meant.put(at, ALMOST);
            }
        }
        return meant;
    }

    /** How rare a word of the question is: by the one it is answered with best, or the most common of those. */
    private float rarity(Map<Integer, Float> meant) {
        float worth = meant.values().stream().max(Float::compare).orElse(0F);
        int most = meant.entrySet().stream().filter(entry -> entry.getValue() == worth)
                .mapToInt(entry -> places[entry.getKey()].length).max().orElse(0);
        return (float) Math.log(1 + (pages.length - most + 0.5) / (most + 0.5));
    }

    private List<Found> best(float[] score, int most) {
        int[] order = IntStream.range(0, score.length).filter(page -> score[page] > 0).boxed()
                .sorted((a, b) -> Float.compare(score[b], score[a])).mapToInt(Integer::intValue).toArray();
        List<Found> found = new ArrayList<>();
        int items = 0;
        Set<String> names = new HashSet<>();
        for (int page : order) {
            if (found.size() == most) {
                break;
            }
            // Every music disc is called "Music Disc", and a manual has several parts of one name: the best one stands
            // for the others.
            if (!names.add(pages[page].kind() + "\n" + pages[page].title() + "\n" + pages[page].source())
                    || pages[page].kind() == GuidePage.Kind.ITEM && ++items > MOST_ITEMS) {
                continue;
            }
            found.add(new Found(pages[page], score[page]));
        }
        return found;
    }

    /** How many letters have to be changed, added, left out or swapped to make one word of the other. */
    static int distance(String one, String other, int most) {
        int[] before = new int[other.length() + 1];
        int[] last = new int[other.length() + 1];
        int[] now = new int[other.length() + 1];
        for (int j = 0; j <= other.length(); j++) {
            last[j] = j;
        }
        for (int i = 1; i <= one.length(); i++) {
            now[0] = i;
            int least = i;
            for (int j = 1; j <= other.length(); j++) {
                int cost = one.charAt(i - 1) == other.charAt(j - 1) ? 0 : 1;
                now[j] = Math.min(Math.min(now[j - 1], last[j]) + 1, last[j - 1] + cost);
                if (i > 1 && j > 1 && one.charAt(i - 1) == other.charAt(j - 2) && one.charAt(i - 2) == other.charAt(j - 1)) {
                    now[j] = Math.min(now[j], before[j - 2] + 1);
                }
                least = Math.min(least, now[j]);
            }
            if (least > most) {
                return most + 1;
            }
            int[] spare = before;
            before = last;
            last = now;
            now = spare;
        }
        return last[other.length()];
    }
}
