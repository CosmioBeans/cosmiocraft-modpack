package io.github.cosmiobeans.cosmiocraft.client.look;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The list of pictures that take the dark look.
 *
 * <p>An entry names pictures by their file in a resource pack: {@code namespace:path}, such as
 * {@code minecraft:textures/gui/container/furnace.png}. A {@code *} stands for any run of characters, folders
 * included, so {@code textures/gui/container/*} is every picture below that folder. An entry without a namespace
 * holds for every mod. A mark in front of an entry says what happens to its pictures:
 * <ul>
 * <li>none: they take the look;
 * <li>{@code ?}: each takes the look if it holds a window ({@link NightLook#isWindow});
 * <li>{@code +}: they take the look with their colors as well, for a picture whose colored parts are rows or buttons;
 * <li>{@code =}: they take the look as a bar over the world, such as the hotbar ({@link NightLook#bar});
 * <li>{@code ~}: they take the look as a window in a color of its own, or a part of one ({@link NightLook#own});
 * <li>{@code !}: they stay as they are.
 * </ul>
 * Entries are read in order and the last one that fits a picture decides, so a wide entry is narrowed by the ones
 * after it.
 */
public final class PictureList {
    /** What the list says of a picture. */
    public enum Answer {
        /** The picture stays as it is. */
        NO,
        /** The picture takes the look if it holds a window. */
        WINDOWS,
        /** The picture takes the look. */
        YES,
        /** The picture takes the look, its colors as well. */
        WHOLE,
        /** The picture takes the look as a bar over the world. */
        BAR,
        /** The picture takes the look as a window that is drawn in a color of its own, or as a part of one. */
        OWN
    }

    private final List<Entry> entries = new ArrayList<>();

    private record Entry(Answer answer, String namespace, Pattern path) {
    }

    public PictureList(List<String> lines) {
        for (String line : lines) {
            String text = line.strip();
            Answer answer = text.startsWith("!") ? Answer.NO : text.startsWith("?") ? Answer.WINDOWS
                    : text.startsWith("+") ? Answer.WHOLE : text.startsWith("=") ? Answer.BAR
                    : text.startsWith("~") ? Answer.OWN : Answer.YES;
            if (answer != Answer.YES) {
                text = text.substring(1);
            }
            int colon = text.indexOf(':');
            String namespace = colon < 0 ? null : text.substring(0, colon);
            String path = text.substring(colon + 1);
            if (path.isEmpty()) {
                continue;
            }
            StringBuilder regex = new StringBuilder();
            for (String piece : path.split("\\*", -1)) {
                if (!regex.isEmpty()) {
                    regex.append(".*");
                }
                regex.append(Pattern.quote(piece));
            }
            entries.add(new Entry(answer, namespace, Pattern.compile(regex.toString())));
        }
    }

    /** What the list says of the picture at {@code namespace:path}. */
    public Answer answer(String namespace, String path) {
        for (int i = entries.size() - 1; i >= 0; i--) {
            Entry entry = entries.get(i);
            if ((entry.namespace == null || entry.namespace.equals(namespace)) && entry.path.matcher(path).matches()) {
                return entry.answer;
            }
        }
        return Answer.NO;
    }

    public int size() {
        return entries.size();
    }
}
