package io.github.cosmiobeans.cosmiocraft.guide;

import java.util.regex.Pattern;

/** Takes the signs out of a text that mods write for their own windows, so that the Guide shows words only. */
public final class PlainText {
    /** The game's own format codes, places for a value, and the codes of guide books. */
    private static final Pattern CODES = Pattern.compile("\u00a7.|%(\\d+\\$)?[sd]|\\$\\([^)]*\\)");
    /** Create marks the words it highlights in a description with a line on each side. */
    private static final Pattern MARKED = Pattern.compile("(?<![\\p{L}\\p{N}])_([^_\\n]+)_(?![\\p{L}\\p{N}])");
    private static final Pattern SPACES = Pattern.compile("[ \\t\\u00a0]+");
    private static final Pattern AROUND_LINES = Pattern.compile(" ?\\n ?");
    private static final Pattern LINES = Pattern.compile("\\n{2,}");

    private PlainText() {
    }

    public static String of(String text) {
        String plain = CODES.matcher(text.replace("\r", "").replace("\\n", "\n")).replaceAll("");
        plain = MARKED.matcher(plain).replaceAll("$1");
        plain = SPACES.matcher(plain).replaceAll(" ");
        plain = AROUND_LINES.matcher(plain).replaceAll("\n");
        return LINES.matcher(plain).replaceAll("\n").strip();
    }
}
