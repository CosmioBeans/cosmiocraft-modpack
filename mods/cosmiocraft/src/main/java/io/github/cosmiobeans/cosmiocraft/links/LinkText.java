package io.github.cosmiobeans.cosmiocraft.links;

import java.util.ArrayList;
import java.util.List;

/**
 * The text side of item links: a link stands in a chat message as the item's name in square brackets,
 * {@code look at [Diamond Pickaxe]}, and the server puts the item in its place. This class finds those names and
 * cuts a message into its text and its links. It works on plain strings and needs nothing of the game.
 */
public final class LinkText {
    /** The most links one message carries. */
    public static final int MOST = 8;
    /** The longest name between a link's brackets, in characters. */
    public static final int LONGEST = 48;

    private LinkText() {
    }

    /** A name in brackets in a message: {@code start} is the place of its opening bracket, {@code end} the place after its closing one. */
    public record Token(int start, int end, String name) {
    }

    /** A piece of a message: some text, or the link with that number in the list the message came with ({@code text} is null then). */
    public record Piece(String text, int link) {
    }

    /**
     * An item's name as it stands between a link's brackets: without brackets, without the characters a chat message
     * may not hold (the game's color sign with its letter, line breaks), with single spaces as the game leaves them in
     * a message, and no longer than {@link #LONGEST}.
     */
    public static String name(String itemName) {
        StringBuilder name = new StringBuilder();
        boolean space = false;
        for (int i = 0; i < itemName.length() && name.length() < LONGEST; i++) {
            char c = itemName.charAt(i);
            if (c == '\u00A7') {
                i++;
            } else if (c == '[' || c == ']' || c == 127 || c < ' ' && !Character.isWhitespace(c)) {
                continue;
            } else if (Character.isWhitespace(c) || c == '\u00A0') {
                space = name.length() > 0;
            } else {
                if (space) {
                    name.append(' ');
                    space = false;
                }
                name.append(c);
            }
        }
        return name.length() > LONGEST ? name.substring(0, LONGEST).stripTrailing() : name.toString();
    }

    /** The names in brackets in a message, in their order. A command (a message that starts with a slash) has none. */
    public static List<Token> tokens(String message) {
        List<Token> tokens = new ArrayList<>();
        if (message.startsWith("/")) {
            return tokens;
        }
        int from = 0;
        while (true) {
            int end = message.indexOf(']', from);
            if (end < 0) {
                return tokens;
            }
            int start = message.lastIndexOf('[', end);
            if (start >= from && end - start - 1 >= 1 && end - start - 1 <= LONGEST) {
                String name = message.substring(start + 1, end);
                if (name.equals(name(name))) {
                    tokens.add(new Token(start, end + 1, name));
                }
            }
            from = end + 1;
        }
    }

    /**
     * Where the bracket of a link being written is, for a text and the place of its cursor: the last opening bracket
     * before the cursor with no closing one between the two and no more than {@link #LONGEST} characters after it.
     * -1 when the cursor is in no such link, or the text is a command.
     */
    public static int open(String text, int cursor) {
        return open(text, cursor, '[', ']');
    }

    /** The same for a pair of other brackets. */
    public static int open(String text, int cursor, char opening, char closing) {
        if (text.startsWith("/") || cursor <= 0 || cursor > text.length()) {
            return -1;
        }
        int start = text.lastIndexOf(opening, cursor - 1);
        if (start < 0 || cursor - start - 1 > LONGEST) {
            return -1;
        }
        int closed = text.indexOf(closing, start);
        return closed >= 0 && closed < cursor ? -1 : start;
    }

    /**
     * A message cut into text and links. Each name in brackets takes the first link of that name not yet taken, so
     * two links of one name keep their order; a name with no link stays text. Null when the message has no link.
     */
    public static List<Piece> pieces(String message, List<String> names) {
        boolean[] taken = new boolean[names.size()];
        List<Piece> pieces = new ArrayList<>();
        int textFrom = 0;
        boolean linked = false;
        for (Token token : tokens(message)) {
            int link = -1;
            for (int i = 0; i < names.size(); i++) {
                if (!taken[i] && names.get(i).equals(token.name())) {
                    link = i;
                    break;
                }
            }
            if (link < 0) {
                continue;
            }
            taken[link] = true;
            linked = true;
            if (token.start() > textFrom) {
                pieces.add(new Piece(message.substring(textFrom, token.start()), -1));
            }
            pieces.add(new Piece(null, link));
            textFrom = token.end();
        }
        if (!linked) {
            return null;
        }
        if (textFrom < message.length()) {
            pieces.add(new Piece(message.substring(textFrom), -1));
        }
        return pieces;
    }
}
