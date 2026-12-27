package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A release's notes as the Server page shows them. The notes are the release's section of CHANGELOG.md: an opening
 * paragraph, then headings ("For Players", "For Servers") over lists, an item's own list one level deep. They are
 * read into sections of paragraphs and lists, so the page draws headings and points and no Markdown.
 *
 * <p>A text is a list of runs: a string, or a map with {@code b} (bold) or {@code c} (code). A link is its text, as
 * a guide's address in the notes leads nowhere from the dashboard; the release's own page has the links.
 */
final class ReleaseNotes {
    private ReleaseNotes() {}

    private static final Pattern HEADING = Pattern.compile("^#{1,6}\\s+(.*?)\\s*#*$");
    private static final Pattern ITEM = Pattern.compile("^[-*]\\s+(.*)$");
    private static final Pattern POINT = Pattern.compile("^\\s{2,}[-*]\\s+(.*)$");
    private static final Pattern LINK_TARGET = Pattern.compile("^\\[[^\\]]+\\]:\\s+\\S+.*$");
    private static final Pattern LINK = Pattern.compile("\\[([^\\]]*)\\]\\([^)]*\\)");
    private static final Pattern MARKED = Pattern.compile("(\\*\\*|__)(.+?)\\1|`([^`]+)`");
    private static final Pattern EMPHASIS = Pattern.compile("(^|\\W)[*_]([^*_]+)[*_](?=\\W|$)");

    /** One list item while it is read: its text, and the texts of the points under it. */
    private static final class Item {
        final StringBuilder text = new StringBuilder();
        final List<StringBuilder> points = new ArrayList<>();
    }

    /**
     * The notes as sections: {@code title} (absent for what stands before the first heading) and {@code blocks}, each
     * either {@code text} (a paragraph) or {@code items} (a list; an item has {@code text} and {@code points}). Null
     * for notes without content.
     */
    static List<Map<String, Object>> parse(String markdown) {
        if (markdown == null || markdown.isBlank()) return null;
        List<Map<String, Object>> sections = new ArrayList<>();
        List<Object> blocks = new ArrayList<>();
        String title = null;
        StringBuilder paragraph = null;
        List<Item> list = null;
        for (String line : markdown.replace("\r\n", "\n").replace('\r', '\n').split("\n")) {
            Matcher m;
            if (line.isBlank()) {
                paragraph = close(blocks, paragraph);
                continue;
            }
            if (LINK_TARGET.matcher(line).matches()) continue;
            if ((m = HEADING.matcher(line)).matches()) {
                paragraph = close(blocks, paragraph);
                list = close(blocks, list);
                section(sections, title, blocks);
                blocks = new ArrayList<>();
                title = plain(m.group(1));
                continue;
            }
            if ((m = ITEM.matcher(line)).matches()) {
                paragraph = close(blocks, paragraph);
                if (list == null) list = new ArrayList<>();
                Item item = new Item();
                item.text.append(m.group(1));
                list.add(item);
                continue;
            }
            Item last = list == null ? null : list.get(list.size() - 1);
            if (last != null && paragraph == null && line.startsWith("  ")) {
                if ((m = POINT.matcher(line)).matches()) {
                    last.points.add(new StringBuilder(m.group(1)));
                } else if (!last.points.isEmpty() && line.startsWith("    ")) {
                    // A wrapped line goes on with the point above it, which is indented further than the item.
                    last.points.get(last.points.size() - 1).append(' ').append(line.strip());
                } else {
                    last.text.append(' ').append(line.strip());
                }
                continue;
            }
            list = close(blocks, list);
            if (paragraph == null) paragraph = new StringBuilder(line.strip());
            else paragraph.append(' ').append(line.strip());
        }
        close(blocks, paragraph);
        close(blocks, list);
        section(sections, title, blocks);
        return sections.isEmpty() ? null : sections;
    }

    private static StringBuilder close(List<Object> blocks, StringBuilder paragraph) {
        if (paragraph != null) blocks.add(Map.of("text", runs(paragraph.toString())));
        return null;
    }

    private static List<Item> close(List<Object> blocks, List<Item> list) {
        if (list == null) return null;
        List<Object> items = new ArrayList<>();
        for (Item item : list) {
            Map<String, Object> one = new LinkedHashMap<>();
            one.put("text", runs(item.text.toString()));
            List<Object> points = new ArrayList<>();
            for (StringBuilder point : item.points) points.add(runs(point.toString()));
            one.put("points", points);
            items.add(one);
        }
        blocks.add(Map.of("items", items));
        return null;
    }

    private static void section(List<Map<String, Object>> sections, String title, List<Object> blocks) {
        if (title == null && blocks.isEmpty()) return;
        Map<String, Object> section = new LinkedHashMap<>();
        if (title != null) section.put("title", title);
        section.put("blocks", blocks);
        sections.add(section);
    }

    /** A text's runs: bold and code marked, links and emphasis as their text. */
    static List<Object> runs(String markdown) {
        String text = LINK.matcher(markdown).replaceAll("$1").replaceAll("\\s+", " ").strip();
        List<Object> out = new ArrayList<>();
        Matcher m = MARKED.matcher(text);
        int at = 0;
        while (m.find()) {
            if (m.start() > at) out.add(unmarked(text.substring(at, m.start())));
            out.add(m.group(3) != null ? Map.of("c", m.group(3)) : Map.of("b", unmarked(m.group(2))));
            at = m.end();
        }
        if (at < text.length()) out.add(unmarked(text.substring(at)));
        return out;
    }

    /** A text without any marks, for a heading. */
    static String plain(String markdown) {
        StringBuilder out = new StringBuilder();
        for (Object run : runs(markdown)) {
            out.append(run instanceof Map<?, ?> marked ? String.valueOf(marked.values().iterator().next()) : run);
        }
        return out.toString();
    }

    private static String unmarked(String text) {
        return EMPHASIS.matcher(text).replaceAll("$1$2");
    }
}
