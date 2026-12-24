package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * JSON, read into maps, lists, strings, doubles, booleans and null, and written from the same (plus any Number and
 * records the caller has turned into maps). The game's own JSON files and the dashboard's API are both small.
 */
public final class Json {
    private Json() {}

    public static final class JsonException extends RuntimeException {
        JsonException(String message) {
            super(message);
        }
    }

    public static Object parse(String text) {
        Parser p = new Parser(text);
        p.space();
        Object value = p.value(0);
        p.space();
        if (p.at < text.length()) throw new JsonException("Unexpected text after the value at " + p.at);
        return value;
    }

    public static String write(Object value) {
        StringBuilder out = new StringBuilder();
        write(value, out, null, "");
        return out.toString();
    }

    /** Written with two-space indents and a newline at the end, the way the game writes whitelist.json. */
    public static String pretty(Object value) {
        StringBuilder out = new StringBuilder();
        write(value, out, "  ", "");
        return out.append('\n').toString();
    }

    /**
     * Appends a value as JSON. current is the indent of the line the value starts on; a map's or a list's members
     * go one indent deeper, one a line, or all on one line when indent is null. A number that is whole is written
     * without a fraction, and one that JSON cannot hold (not a number, infinite) as null.
     */
    private static void write(Object value, StringBuilder out, String indent, String current) {
        if (value == null) {
            out.append("null");
        } else if (value instanceof String s) {
            quote(s, out);
        } else if (value instanceof Boolean b) {
            out.append(b);
        } else if (value instanceof Double d && (d.isNaN() || d.isInfinite())) {
            out.append("null");
        } else if (value instanceof Double d && d == Math.rint(d) && Math.abs(d) < 1e15) {
            out.append(d.longValue());
        } else if (value instanceof Number n) {
            out.append(n);
        } else if (value instanceof Map<?, ?> map) {
            if (map.isEmpty()) {
                out.append("{}");
                return;
            }
            String inner = indent == null ? null : current + indent;
            out.append('{');
            Iterator<? extends Map.Entry<?, ?>> it = map.entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<?, ?> e = it.next();
                if (inner != null) out.append('\n').append(inner);
                quote(String.valueOf(e.getKey()), out);
                out.append(inner == null ? ":" : ": ");
                write(e.getValue(), out, indent, inner == null ? "" : inner);
                if (it.hasNext()) out.append(',');
            }
            if (inner != null) out.append('\n').append(current);
            out.append('}');
        } else if (value instanceof Iterable<?> list) {
            Iterator<?> it = list.iterator();
            if (!it.hasNext()) {
                out.append("[]");
                return;
            }
            String inner = indent == null ? null : current + indent;
            out.append('[');
            while (it.hasNext()) {
                if (inner != null) out.append('\n').append(inner);
                write(it.next(), out, indent, inner == null ? "" : inner);
                if (it.hasNext()) out.append(',');
            }
            if (inner != null) out.append('\n').append(current);
            out.append(']');
        } else {
            throw new JsonException("Can't write a " + value.getClass().getSimpleName() + " as JSON");
        }
    }

    private static void quote(String s, StringBuilder out) {
        out.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                // Kept out so the text is safe inside a <script> or an HTML comment, wherever it ends up.
                case '<' -> out.append("\\u003c");
                case '>' -> out.append("\\u003e");
                case '&' -> out.append("\\u0026");
                case ' ' -> out.append("\\u2028");
                case ' ' -> out.append("\\u2029");
                default -> {
                    if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
                }
            }
        }
        out.append('"');
    }

    // ---- reading helpers for the game's files -------------------------------------------------------------------

    @SuppressWarnings("unchecked")
    public static Map<String, Object> object(Object value) {
        return value instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
    }

    @SuppressWarnings("unchecked")
    public static List<Object> array(Object value) {
        return value instanceof List<?> l ? (List<Object>) l : List.of();
    }

    public static String string(Object value) {
        return value instanceof String s ? s : null;
    }

    public static long number(Object value) {
        return value instanceof Number n ? n.longValue() : 0;
    }

    private static final class Parser {
        private static final int MAX_DEPTH = 256;
        final String text;
        int at;

        Parser(String text) {
            this.text = text;
        }

        void space() {
            while (at < text.length()) {
                char c = text.charAt(at);
                if (c != ' ' && c != '\n' && c != '\r' && c != '\t') return;
                at++;
            }
        }

        char peek() {
            if (at >= text.length()) throw new JsonException("The text ends too soon");
            return text.charAt(at);
        }

        Object value(int depth) {
            if (depth > MAX_DEPTH) throw new JsonException("Nested too deep");
            char c = peek();
            return switch (c) {
                case '{' -> object(depth);
                case '[' -> array(depth);
                case '"' -> string();
                case 't' -> literal("true", Boolean.TRUE);
                case 'f' -> literal("false", Boolean.FALSE);
                case 'n' -> literal("null", null);
                default -> {
                    if (c == '-' || (c >= '0' && c <= '9')) yield number();
                    throw new JsonException("Unexpected '" + c + "' at " + at);
                }
            };
        }

        Object literal(String word, Object value) {
            if (!text.startsWith(word, at)) throw new JsonException("Unexpected text at " + at);
            at += word.length();
            return value;
        }

        Map<String, Object> object(int depth) {
            Map<String, Object> map = new LinkedHashMap<>();
            at++;
            space();
            if (peek() == '}') {
                at++;
                return map;
            }
            while (true) {
                space();
                if (peek() != '"') throw new JsonException("Expected a name at " + at);
                String key = string();
                space();
                if (peek() != ':') throw new JsonException("Expected ':' at " + at);
                at++;
                space();
                map.put(key, value(depth + 1));
                space();
                char c = peek();
                at++;
                if (c == '}') return map;
                if (c != ',') throw new JsonException("Expected ',' or '}' at " + (at - 1));
            }
        }

        List<Object> array(int depth) {
            List<Object> list = new ArrayList<>();
            at++;
            space();
            if (peek() == ']') {
                at++;
                return list;
            }
            while (true) {
                space();
                list.add(value(depth + 1));
                space();
                char c = peek();
                at++;
                if (c == ']') return list;
                if (c != ',') throw new JsonException("Expected ',' or ']' at " + (at - 1));
            }
        }

        String string() {
            StringBuilder out = new StringBuilder();
            at++;
            while (true) {
                char c = peek();
                at++;
                if (c == '"') return out.toString();
                if (c == '\\') {
                    char e = peek();
                    at++;
                    switch (e) {
                        case '"', '\\', '/' -> out.append(e);
                        case 'b' -> out.append('\b');
                        case 'f' -> out.append('\f');
                        case 'n' -> out.append('\n');
                        case 'r' -> out.append('\r');
                        case 't' -> out.append('\t');
                        case 'u' -> {
                            if (at + 4 > text.length()) throw new JsonException("The text ends too soon");
                            try {
                                out.append((char) Integer.parseInt(text.substring(at, at + 4), 16));
                            } catch (NumberFormatException ex) {
                                throw new JsonException("A bad \\u escape at " + at);
                            }
                            at += 4;
                        }
                        default -> throw new JsonException("A bad escape at " + at);
                    }
                } else if (c < 0x20) {
                    throw new JsonException("A control character in a string at " + (at - 1));
                } else {
                    out.append(c);
                }
            }
        }

        Double number() {
            int start = at;
            if (peek() == '-') at++;
            while (at < text.length() && "0123456789.eE+-".indexOf(text.charAt(at)) >= 0) at++;
            try {
                return Double.parseDouble(text.substring(start, at));
            } catch (NumberFormatException e) {
                throw new JsonException("A bad number at " + start);
            }
        }
    }
}
