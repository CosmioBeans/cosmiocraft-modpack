package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The text NBT that FTB Quests and FTB Teams write: compounds and lists whose items are separated by commas or new
 * lines, names that may go without quotes, and numbers with a type letter (1L, 0b, 2.5d). Read into the same maps,
 * lists, strings, numbers and booleans as {@link Json}.
 */
public final class Snbt {
    private Snbt() {}

    public static final class SnbtException extends RuntimeException {
        SnbtException(String message) {
            super(message);
        }
    }

    public static Object parse(String text) {
        Parser p = new Parser(text);
        p.space();
        Object value = p.value(0);
        p.space();
        if (p.at < text.length()) throw new SnbtException("Unexpected text after the value at " + p.at);
        return value;
    }

    private static final class Parser {
        private static final int MAX_DEPTH = 512;
        final String text;
        int at;

        Parser(String text) {
            this.text = text;
        }

        /** Skips spaces, new lines and the commas between items. */
        void space() {
            while (at < text.length()) {
                char c = text.charAt(at);
                if (c != ' ' && c != '\n' && c != '\r' && c != '\t' && c != ',' && c != '﻿') return;
                at++;
            }
        }

        char peek() {
            if (at >= text.length()) throw new SnbtException("The text ends too soon");
            return text.charAt(at);
        }

        Object value(int depth) {
            if (depth > MAX_DEPTH) throw new SnbtException("Nested too deep");
            char c = peek();
            if (c == '{') return compound(depth);
            if (c == '[') return list(depth);
            if (c == '"' || c == '\'') return quoted();
            return token(bare());
        }

        Map<String, Object> compound(int depth) {
            Map<String, Object> map = new LinkedHashMap<>();
            at++;
            while (true) {
                space();
                if (peek() == '}') {
                    at++;
                    return map;
                }
                String key = peek() == '"' || peek() == '\'' ? quoted() : bare();
                if (key.isEmpty()) throw new SnbtException("Expected a name at " + at);
                space();
                if (peek() != ':') throw new SnbtException("Expected ':' at " + at);
                at++;
                space();
                map.put(key, value(depth + 1));
            }
        }

        List<Object> list(int depth) {
            List<Object> list = new ArrayList<>();
            at++;
            // A typed array: [I; 1, 2], [L; ...], [B; ...].
            if (at + 1 < text.length() && "BIL".indexOf(text.charAt(at)) >= 0 && text.charAt(at + 1) == ';') at += 2;
            while (true) {
                space();
                if (peek() == ']') {
                    at++;
                    return list;
                }
                list.add(value(depth + 1));
            }
        }

        String quoted() {
            char quote = peek();
            StringBuilder out = new StringBuilder();
            at++;
            while (true) {
                char c = peek();
                at++;
                if (c == quote) return out.toString();
                if (c == '\\') {
                    char e = peek();
                    at++;
                    switch (e) {
                        case 'n' -> out.append('\n');
                        case 't' -> out.append('\t');
                        case 'r' -> out.append('\r');
                        case 'u' -> {
                            if (at + 4 > text.length()) throw new SnbtException("The text ends too soon");
                            try {
                                out.append((char) Integer.parseInt(text.substring(at, at + 4), 16));
                            } catch (NumberFormatException ex) {
                                throw new SnbtException("A bad \\u escape at " + at);
                            }
                            at += 4;
                        }
                        default -> out.append(e);
                    }
                } else {
                    out.append(c);
                }
            }
        }

        String bare() {
            int start = at;
            while (at < text.length()) {
                char c = text.charAt(at);
                if (Character.isLetterOrDigit(c) || c == '_' || c == '-' || c == '.' || c == '+') at++;
                else break;
            }
            return text.substring(start, at);
        }

        Object token(String word) {
            if (word.isEmpty()) throw new SnbtException("Unexpected '" + peek() + "' at " + at);
            if (word.equals("true")) return Boolean.TRUE;
            if (word.equals("false")) return Boolean.FALSE;
            char last = Character.toLowerCase(word.charAt(word.length() - 1));
            String digits = "bslfd".indexOf(last) >= 0 ? word.substring(0, word.length() - 1) : word;
            if (digits.matches("[-+]?(\\d+\\.?\\d*|\\.\\d+)([eE][-+]?\\d+)?")) {
                try {
                    if (last == 'f' || last == 'd' || digits.contains(".") || digits.contains("e") || digits.contains("E")) {
                        return Double.parseDouble(digits);
                    }
                    return Long.parseLong(digits.startsWith("+") ? digits.substring(1) : digits);
                } catch (NumberFormatException e) {
                    return word;
                }
            }
            return word;
        }
    }
}
