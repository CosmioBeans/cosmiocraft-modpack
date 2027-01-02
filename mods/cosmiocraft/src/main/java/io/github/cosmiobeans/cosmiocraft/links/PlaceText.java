package io.github.cosmiobeans.cosmiocraft.links;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.annotation.Nullable;

/**
 * The text side of place links: coordinates stand in a chat message in curly brackets, {@code base at {120 64 -340}},
 * and the server makes a link of them. Between the brackets are two numbers (X and Z) or three (X, Y and Z), with
 * spaces, commas or slashes between them and, if wanted, their letters, so what the game's own screens write can be
 * copied as it is. A dimension's id may follow, {@code {15 70 -42 the_nether}}; without one the place is in the
 * sender's. This class works on plain strings and needs nothing of the game.
 */
public final class PlaceText {
    /** The furthest a world reaches from its middle, in blocks. */
    private static final int FURTHEST = 30_000_000;
    /** The lowest and the highest block a dimension can have. */
    private static final int LOWEST = -2032;
    private static final int HIGHEST = 2031;
    private static final String NUMBER = "(-?\\d{1,8}(?:\\.\\d{1,20})?)";
    private static final String BETWEEN = "[\\s,/]+";
    private static final Pattern PLACE = Pattern.compile("\\{\\s*" + letter('x') + NUMBER + BETWEEN
            + "(?:" + letter('y') + NUMBER + BETWEEN + ")?" + letter('z') + NUMBER
            + "(?:" + BETWEEN + "((?:[a-z0-9_.-]+:)?[a-z0-9_./-]*[a-z_][a-z0-9_./-]*))?\\s*\\}");

    private PlaceText() {
    }

    private static String letter(char axis) {
        return "(?:[" + axis + Character.toUpperCase(axis) + "]\\s*[:=]?\\s*)?";
    }

    /** A place as it was written: {@code y} and {@code dimension} are null where the text has none. */
    public record Place(int x, @Nullable Integer y, int z, @Nullable String dimension) {
        /** The numbers, with that text between them. */
        public String numbers(String between) {
            return x + between + (y == null ? "" : y + between) + z;
        }

        /** The place as a player writes it, with its dimension where it has one. */
        public String written() {
            return "{" + numbers(" ") + (dimension == null ? "" : " " + dimension) + "}";
        }
    }

    /** A place in a message: {@code start} is the place of its opening bracket, {@code end} the one after its closing one. */
    public record Token(int start, int end, Place place) {
    }

    /** The places in a message, in their order. A command (a message that starts with a slash) has none. */
    public static List<Token> tokens(String message) {
        List<Token> tokens = new ArrayList<>();
        if (message.startsWith("/") || message.indexOf('}') < 0) {
            return tokens;
        }
        Matcher matcher = PLACE.matcher(message);
        while (tokens.size() < LinkText.MOST && matcher.find()) {
            Integer x = block(matcher.group(1), -FURTHEST, FURTHEST);
            Integer y = matcher.group(2) == null ? null : block(matcher.group(2), LOWEST, HIGHEST);
            Integer z = block(matcher.group(3), -FURTHEST, FURTHEST);
            if (x != null && z != null && (y != null || matcher.group(2) == null)) {
                tokens.add(new Token(matcher.start(), matcher.end(), new Place(x, y, z, matcher.group(4))));
            }
        }
        return tokens;
    }

    /** The place a text is, from its first character to its last, or null. */
    @Nullable
    public static Place only(@Nullable String text) {
        List<Token> tokens = text == null ? List.of() : tokens(text);
        return tokens.size() == 1 && tokens.get(0).start() == 0 && tokens.get(0).end() == text.length()
                ? tokens.get(0).place() : null;
    }

    /** The block a number is in, or null for one outside what there is. */
    @Nullable
    private static Integer block(String number, int least, int most) {
        double block = Math.floor(Double.parseDouble(number));
        return block < least || block > most ? null : (Integer) (int) block;
    }
}
