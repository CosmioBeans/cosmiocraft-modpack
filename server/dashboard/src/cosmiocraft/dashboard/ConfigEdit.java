package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * One setting in a mod's config file, edited the way the app edits players' games (app/src/core/game/toml.ts,
 * json-config.ts and lines-config.ts): only the value's text changes, or one key, member or line is added, and the
 * rest of the file stays as written.
 *
 * <p>The texts are a file's bytes read as ISO-8859-1, one character per byte, so a file in any character set comes
 * through unchanged; the keys, sections and values from the release's lists are read the same way (see {@link
 * #bytes}). A name that is in a file twice means its first copy in TOML (as the game reads it) and its last copy in
 * JSON and plain files (as their mods read them).
 */
final class ConfigEdit {
    private ConfigEdit() {}

    /** A UTF-8 text as the byte-for-character form these edits work in. */
    static String bytes(String text) {
        return new String(text.getBytes(StandardCharsets.UTF_8), StandardCharsets.ISO_8859_1);
    }

    /** The byte-for-character form back as text, for messages. */
    static String shown(String bytes) {
        return new String(bytes.getBytes(StandardCharsets.ISO_8859_1), StandardCharsets.UTF_8);
    }

    /** A file in the byte-for-character form, or null when there is none. */
    static String read(Path file) throws IOException {
        if (!Files.isRegularFile(file)) return null;
        return new String(Files.readAllBytes(file), StandardCharsets.ISO_8859_1);
    }

    /** Writes the file whole, keeping its owner and permissions; makes it and its folders when missing. */
    static void write(Path file, String bytes) throws IOException {
        FileReplace.write(file, bytes.getBytes(StandardCharsets.ISO_8859_1));
    }

    // ---- lines --------------------------------------------------------------------------------------------------

    /** A text file as lines without their endings, and the ending it uses (CRLF when it has any). */
    static final class Lines {
        final List<String> lines = new ArrayList<>();
        final String nl;

        Lines(String text) {
            String t = text == null ? "" : text;
            nl = t.contains("\r\n") ? "\r\n" : "\n";
            if (!t.isEmpty()) {
                String[] parts = t.split("\n", -1);
                int count = parts.length;
                if (t.endsWith("\n")) count--;   // the empty piece after the last line ending
                for (int i = 0; i < count; i++) {
                    String l = parts[i];
                    lines.add(l.endsWith("\r") ? l.substring(0, l.length() - 1) : l);
                }
            }
        }

        String text() {
            return lines.isEmpty() ? "" : String.join(nl, lines) + nl;
        }
    }

    // ---- TOML: one key in one [section] -------------------------------------------------------------------------

    private static final Pattern HEADER = Pattern.compile("\\[([^\\]]+)\\]");

    private static String trimTabs(String s) {
        int a = 0;
        int b = s.length();
        while (a < b && (s.charAt(a) == ' ' || s.charAt(a) == '\t')) a++;
        while (b > a && (s.charAt(b - 1) == ' ' || s.charAt(b - 1) == '\t' || s.charAt(b - 1) == '\r')) b--;
        return s.substring(a, b);
    }

    private static String indent(String line) {
        int i = 0;
        while (i < line.length() && (line.charAt(i) == ' ' || line.charAt(i) == '\t')) i++;
        return line.substring(0, i);
    }

    /** The header's section name, or null when the line isn't a header. */
    private static String header(String trimmed) {
        Matcher m = HEADER.matcher(trimmed);
        return m.matches() ? trimTabs(m.group(1)) : null;
    }

    private static boolean isTomlKey(String trimmed, String key) {
        if (!trimmed.startsWith(key)) return false;
        int i = key.length();
        while (i < trimmed.length() && (trimmed.charAt(i) == ' ' || trimmed.charAt(i) == '\t')) i++;
        return i < trimmed.length() && trimmed.charAt(i) == '=';
    }

    /** {header line, key line}: the section's first header and the key's first line in it, each -1 when missing. */
    private static int[] findToml(List<String> lines, String section, String key) {
        boolean in = section.isEmpty();
        int head = -1;
        int line = -1;
        for (int i = 0; i < lines.size(); i++) {
            String t = trimTabs(lines.get(i));
            String h = header(t);
            if (h != null) {
                in = h.equals(section);
                if (in && head < 0) head = i;
                continue;
            }
            if (in && line < 0 && isTomlKey(t, key)) line = i;
        }
        return new int[] {head, line};
    }

    /** The key's value as written ("text" with its quotes, true, 16), or null when the file or the key is missing. */
    static String tomlGet(String text, String section, String key) {
        if (text == null) return null;
        Lines f = new Lines(text);
        int line = findToml(f.lines, section, key)[1];
        if (line < 0) return null;
        String t = trimTabs(f.lines.get(line)).substring(key.length());
        int i = 0;
        while (i < t.length() && (t.charAt(i) == ' ' || t.charAt(i) == '\t')) i++;
        i++;   // the '='
        while (i < t.length() && (t.charAt(i) == ' ' || t.charAt(i) == '\t')) i++;
        return t.substring(i);
    }

    /** The text with the key set in its section, adding the key, the section, or (text null) the whole file. */
    static String tomlSet(String text, String section, String key, String value) {
        if (text == null) {
            return section.isEmpty() ? key + " = " + value + "\n" : "[" + section + "]\n\t" + key + " = " + value + "\n";
        }
        Lines f = new Lines(text);
        int[] at = findToml(f.lines, section, key);
        if (at[1] >= 0) {
            f.lines.set(at[1], indent(f.lines.get(at[1])) + key + " = " + value);
        } else if (at[0] >= 0) {
            f.lines.add(at[0] + 1, indent(f.lines.get(at[0])) + "\t" + key + " = " + value);
        } else {
            if (!f.lines.isEmpty() && !trimTabs(f.lines.get(f.lines.size() - 1)).isEmpty()) f.lines.add("");
            if (!section.isEmpty()) f.lines.add("[" + section + "]");
            f.lines.add(key + " = " + value);
        }
        return f.text();
    }

    // ---- plain files: "key<separator>value" lines ----------------------------------------------------------------

    /** {line, length of what comes before the value}: the last line that sets the key, or null. */
    private static int[] findLine(List<String> lines, String key) {
        for (int i = lines.size() - 1; i >= 0; i--) {
            String l = lines.get(i);
            int p = indent(l).length();
            if (!l.startsWith(key, p)) continue;
            p += key.length();
            while (p < l.length() && (l.charAt(p) == ' ' || l.charAt(p) == '\t')) p++;
            if (p >= l.length() || (l.charAt(p) != ':' && l.charAt(p) != '=')) continue;
            p++;
            while (p < l.length() && (l.charAt(p) == ' ' || l.charAt(p) == '\t')) p++;
            return new int[] {i, p};
        }
        return null;
    }

    /** The value after the key and its separator, without spaces at its end; null when the file or key is missing. */
    static String lineGet(String text, String key) {
        if (text == null) return null;
        List<String> lines = new Lines(text).lines;
        int[] at = findLine(lines, key);
        if (at == null) return null;
        String v = lines.get(at[0]).substring(at[1]);
        int end = v.length();
        while (end > 0 && (v.charAt(end - 1) == ' ' || v.charAt(end - 1) == '\t')) end--;
        return v.substring(0, end);
    }

    /** Sets the value on the key's last line, keeping its indent and separator, or adds "key separator value". */
    static String lineSet(String text, String key, String separator, String value) {
        if (text == null) return key + separator + value + "\n";
        Lines f = new Lines(text);
        int[] at = findLine(f.lines, key);
        if (at != null) f.lines.set(at[0], f.lines.get(at[0]).substring(0, at[1]) + value);
        else f.lines.add(key + separator + value);
        return f.text();
    }

    // ---- JSON: one value, found by the member names that lead to it ----------------------------------------------

    enum JsonState { FOUND, MISSING, EMPTY, BLOCKED, INVALID }

    static final class JsonException extends Exception {
        final JsonState state;

        JsonException(JsonState state, String message) {
            super(message);
            this.state = state;
        }
    }

    /** Where the value at a path is in a JSON text, and what the objects on the way look like. */
    private static final class JsonScan {
        private static final RuntimeException BAD = new IllegalStateException("not JSON");
        final String t;
        final String[] path;
        final int n;
        int p;
        final boolean[] exists;
        final boolean[] has;
        final int[] open;
        final int[] close;
        final int[] lastKey;
        final int[] lastEnd;
        boolean found;
        boolean blocked;
        int start = -1;
        int end = -1;
        JsonState state;

        JsonScan(String text, String[] path) {
            this.t = text;
            this.path = path;
            this.n = text.length();
            int size = path.length + 1;
            exists = new boolean[size];
            has = new boolean[size];
            open = new int[size];
            close = new int[size];
            lastKey = new int[size];
            lastEnd = new int[size];
            if (text.startsWith("ï»¿")) p = 3;   // a UTF-8 byte order mark, byte for byte
            else if (text.startsWith("﻿")) p = 1;
            try {
                ws();
                if (p >= n) {
                    state = JsonState.EMPTY;
                    return;
                }
                boolean object = t.charAt(p) == '{';
                value(0, object);
                ws();
                if (p < n) throw BAD;
                state = !object || blocked ? JsonState.BLOCKED : found ? JsonState.FOUND : JsonState.MISSING;
            } catch (IllegalStateException | StringIndexOutOfBoundsException e) {
                state = JsonState.INVALID;
            }
        }

        private void ws() {
            while (p < n && " \t\r\n".indexOf(t.charAt(p)) >= 0) p++;
        }

        private String string() {
            p++;
            int s = p;
            while (p < n) {
                char c = t.charAt(p);
                if (c == '\\') {
                    p += 2;
                    continue;
                }
                if (c == '"') {
                    p++;
                    return t.substring(s, p - 1);
                }
                if (c < 32) throw BAD;
                p++;
            }
            throw BAD;
        }

        private void literal() {
            int s = p;
            while (p < n && "-+.0123456789eEtrufalsn".indexOf(t.charAt(p)) >= 0) p++;
            if (!LITERAL.matcher(t.substring(s, p)).matches()) throw BAD;
        }

        /** Reads the value at p; returns whether it is an object. onPath: the path goes on through its members. */
        private boolean value(int k, boolean onPath) {
            ws();
            if (p >= n) throw BAD;
            char c = t.charAt(p);
            if (c == '{') {
                object(k, onPath);
                return true;
            }
            if (c == '[') {
                p++;
                ws();
                if (p < n && t.charAt(p) == ']') {
                    p++;
                    return false;
                }
                while (true) {
                    value(0, false);
                    ws();
                    if (p >= n) throw BAD;
                    c = t.charAt(p++);
                    if (c == ']') return false;
                    if (c != ',') throw BAD;
                }
            }
            if (c == '"') {
                string();
                return false;
            }
            literal();
            return false;
        }

        /**
         * Reads the object at p, member by member. onPath: this object is level k of the path. Then where it opens and
         * closes and where its last member ends are noted, and the member named path[k] is followed: its value is
         * what the edit looks for (found, start, end), or what stands in the way when it is no object (blocked).
         */
        private void object(int k, boolean onPath) {
            int last = path.length;
            if (onPath) {
                exists[k] = true;
                has[k] = false;
                open[k] = p;
            }
            p++;
            ws();
            if (p < n && t.charAt(p) == '}') {
                if (onPath) close[k] = p;
                p++;
                return;
            }
            while (true) {
                ws();
                if (p >= n || t.charAt(p) != '"') throw BAD;
                int keyAt = p;
                String name = string();
                ws();
                if (p >= n || t.charAt(p) != ':') throw BAD;
                p++;
                boolean child = onPath && name.equals(path[k]);
                if (child) {
                    for (int j = k + 1; j <= last; j++) exists[j] = false;
                    found = false;
                    blocked = false;
                }
                ws();
                int valueStart = p;
                boolean isObject = value(k + 1, child && k + 1 < last);
                if (child) {
                    if (k + 1 == last) {
                        found = true;
                        start = valueStart;
                        end = p;
                    } else if (!isObject) {
                        blocked = true;
                    }
                }
                if (onPath) {
                    has[k] = true;
                    lastKey[k] = keyAt;
                    lastEnd[k] = p;
                }
                ws();
                if (p >= n) throw BAD;
                char c = t.charAt(p++);
                if (c == '}') {
                    if (onPath) close[k] = p - 1;
                    return;
                }
                if (c != ',') throw BAD;
            }
        }
    }

    private static final Pattern LITERAL =
        Pattern.compile("-?(0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?|true|false|null");
    private static final Pattern STEP = Pattern.compile("\n([ \t]+)[^ \t\r\n]");

    /** The value at the path as written, or null when it isn't there; throws for a text that isn't usable JSON. */
    static String jsonGet(String text, List<String> path) throws JsonException {
        if (text == null) return null;
        JsonScan s = new JsonScan(text, path.toArray(new String[0]));
        return switch (s.state) {
            case FOUND -> text.substring(s.start, s.end);
            case MISSING, EMPTY -> null;
            case BLOCKED -> throw new JsonException(s.state, "something on the way isn't a JSON object");
            case INVALID -> throw new JsonException(s.state, "it isn't valid JSON");
        };
    }

    /**
     * The text with the value at the path set (value: JSON text), adding the members it needs; a missing or empty file
     * becomes a new document. nl: the line ending for what goes on lines of its own.
     */
    static String jsonSet(String text, List<String> pathList, String value, String nl) throws JsonException {
        String[] path = pathList.toArray(new String[0]);
        String t = text == null ? "" : text;
        JsonScan f = new JsonScan(t, path);
        if (f.state == JsonState.FOUND) return t.substring(0, f.start) + value + t.substring(f.end);
        if (f.state == JsonState.EMPTY) {
            String doc = value;
            for (int i = path.length - 1; i >= 0; i--) {
                doc = "{" + nl + "  ".repeat(i + 1) + "\"" + path[i] + "\": " + doc + nl + "  ".repeat(i) + "}";
            }
            return doc + nl;
        }
        if (f.state == JsonState.BLOCKED) throw new JsonException(f.state, "something on the way isn't a JSON object");
        if (f.state == JsonState.INVALID) throw new JsonException(f.state, "it isn't valid JSON");
        int d = 0;
        while (d + 1 < path.length && f.exists[d + 1]) d++;
        String inner = value;
        for (int i = path.length - 1; i > d; i--) inner = "{\"" + path[i] + "\": " + inner + "}";
        String member = "\"" + path[d] + "\": " + inner;
        if (f.has[d]) {
            String sep = t.substring(f.open[d], f.lastKey[d]).contains("\n") ? "," + nl + lineIndent(t, f.lastKey[d]) : ", ";
            return t.substring(0, f.lastEnd[d]) + sep + member + t.substring(f.lastEnd[d]);
        }
        if (!t.contains("\n")) return t.substring(0, f.open[d]) + "{" + member + "}" + t.substring(f.close[d] + 1);
        String outer = lineIndent(t, f.open[d]);
        Matcher m = STEP.matcher(t);
        String step = m.find() ? m.group(1) : "  ";
        return t.substring(0, f.open[d]) + "{" + nl + outer + step + member + nl + outer + "}" + t.substring(f.close[d] + 1);
    }

    /** The indent of the line that has the character at the given place. */
    private static String lineIndent(String t, int at) {
        int from = at == 0 ? 0 : t.lastIndexOf('\n', at - 1) + 1;
        return indent(t.substring(from));
    }

    /** Whether two JSON values are the same, whatever their spacing; numbers compare as numbers. */
    static boolean sameJson(String a, String b) {
        String x = squeeze(a);
        String y = squeeze(b);
        if (x.equals(y)) return true;
        if (NUMBER.matcher(x).matches() && NUMBER.matcher(y).matches()) {
            return Double.parseDouble(x) == Double.parseDouble(y);
        }
        return false;
    }

    private static final Pattern NUMBER = Pattern.compile("-?[0-9]+(\\.[0-9]+)?([eE][+-]?[0-9]+)?");

    private static String squeeze(String t) {
        StringBuilder sb = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < t.length(); i++) {
            char c = t.charAt(i);
            if (quoted) {
                sb.append(c);
                if (c == '\\' && i + 1 < t.length()) sb.append(t.charAt(++i));
                else if (c == '"') quoted = false;
            } else if (c == '"') {
                quoted = true;
                sb.append(c);
            } else if (" \t\r\n".indexOf(c) < 0) {
                sb.append(c);
            }
        }
        return sb.toString();
    }
}
