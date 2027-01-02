package io.github.cosmiobeans.cosmiocraft.guide;

import java.util.ArrayList;
import java.util.List;
import java.util.function.UnaryOperator;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * One page of a mod's manual, written in Markdown with tags of the mod's own, as plain paragraphs. Pictures, recipes and
 * scenes are left out: the Guide shows the words, and the manual itself the rest.
 *
 * @param title    the page's name, or empty
 * @param icon     the id of the item beside its name, or empty; an id of the manual's own mod has no namespace
 * @param sections the page's parts, each under a heading of the page; the first may have none
 */
public record ManualText(String title, String icon, List<Section> sections) {
    private static final Pattern FRONT = Pattern.compile("\\A\\s*---\\n(.*?)\\n---[ \\t]*(\\n|\\z)", Pattern.DOTALL);
    private static final Pattern TITLE = Pattern.compile("^\\s*title:\\s*(.+?)\\s*$", Pattern.MULTILINE);
    private static final Pattern ICON = Pattern.compile("^\\s*icon:\\s*(.+?)\\s*$", Pattern.MULTILINE);
    private static final Pattern LEFT_OUT = Pattern.compile("<!--.*?-->|\\{/\\*.*?\\*/}|```.*?```", Pattern.DOTALL);
    private static final Pattern ITEM = Pattern.compile("<ItemLink[^>]*?\\bid=\"([^\"]+)\"[^>]*>");
    private static final Pattern TAG = Pattern.compile("</?[A-Za-z][^>]*>");
    private static final Pattern PICTURE = Pattern.compile("!\\[[^\\]]*]\\([^)]*\\)");
    private static final Pattern LINK = Pattern.compile("\\[([^\\]]*)]\\([^)]*\\)");
    private static final Pattern STRONG = Pattern.compile("\\*{1,3}([^*\\n]+)\\*{1,3}|`([^`\\n]*)`");
    private static final Pattern HEADING = Pattern.compile("^(#{1,6})\\s+(.+?)\\s*#*$");
    private static final Pattern ITEM_OF_LIST = Pattern.compile("^\\s*([-*+]|\\d+[.)])\\s+(.*)$");
    private static final Pattern TABLE_LINE = Pattern.compile("^[\\s|:-]+$");
    /** A section with fewer words says nothing by itself: a heading over a picture or a recipe. */
    private static final int FEWEST_WORDS = 5;

    /** A part of the page: its heading, or empty, and its paragraphs parted by line feeds. */
    public record Section(String heading, String text) {
    }

    /** Reads a page; {@code nameOf} gives the name of an item by the id written in the page. */
    public static ManualText read(String source, UnaryOperator<String> nameOf) {
        String text = source.replace("\r", "");
        String title = "";
        String icon = "";
        Matcher front = FRONT.matcher(text);
        if (front.find()) {
            title = first(TITLE, front.group(1));
            icon = first(ICON, front.group(1));
            text = text.substring(front.end());
        }
        text = LEFT_OUT.matcher(text).replaceAll(" ");
        text = ITEM.matcher(text).replaceAll(found -> Matcher.quoteReplacement(nameOf.apply(found.group(1))));
        text = TAG.matcher(text).replaceAll(" ");
        text = PICTURE.matcher(text).replaceAll(" ");
        text = LINK.matcher(text).replaceAll("$1");
        List<Section> sections = new ArrayList<>();
        Paragraphs paragraphs = new Paragraphs();
        String heading = "";
        for (String line : text.split("\n")) {
            Matcher found = HEADING.matcher(line.strip());
            if (found.matches()) {
                paragraphs.into(sections, heading);
                heading = plain(found.group(2));
                if (found.group(1).length() == 1) {
                    // The page's own name over its first part.
                    title = title.isEmpty() ? heading : title;
                    heading = "";
                }
            } else {
                paragraphs.line(line);
            }
        }
        paragraphs.into(sections, heading);
        return new ManualText(title, icon, List.copyOf(sections));
    }

    private static String first(Pattern pattern, String front) {
        Matcher found = pattern.matcher(front);
        if (!found.find()) {
            return "";
        }
        String value = found.group(1);
        boolean quoted = value.length() > 1 && (value.startsWith("\"") && value.endsWith("\"")
                || value.startsWith("'") && value.endsWith("'"));
        return quoted ? value.substring(1, value.length() - 1) : value;
    }

    private static String plain(String line) {
        return PlainText.of(STRONG.matcher(line).replaceAll(found -> Matcher.quoteReplacement(
                found.group(1) != null ? found.group(1) : found.group(2))));
    }

    /** Puts lines that were broken for the file together again. */
    private static final class Paragraphs {
        private final List<String> done = new ArrayList<>();
        private final StringBuilder open = new StringBuilder();

        void line(String line) {
            String words = line.strip();
            Matcher item = ITEM_OF_LIST.matcher(line);
            if (words.isEmpty()) {
                end();
            } else if (words.startsWith("|")) {
                end();
                if (!TABLE_LINE.matcher(words).matches()) {
                    String cells = words.replaceAll("^\\|\\s*|\\s*\\|$", "").replaceAll("\\s*\\|\\s*", ", ");
                    open.append(cells);
                    end();
                }
            } else if (item.matches()) {
                end();
                String sign = item.group(1);
                open.append(Character.isDigit(sign.charAt(0)) ? sign : "\u2022").append(' ').append(item.group(2).strip());
            } else {
                open.append(open.isEmpty() ? "" : " ").append(words);
            }
        }

        private void end() {
            String paragraph = plain(open.toString());
            open.setLength(0);
            if (!paragraph.isEmpty() && !paragraph.equals("\u2022")) {
                done.add(paragraph);
            }
        }

        void into(List<Section> sections, String heading) {
            end();
            String text = String.join("\n", done);
            done.clear();
            if (text.split("\\s+").length >= FEWEST_WORDS) {
                sections.add(new Section(heading, text));
            }
        }
    }
}
