package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.StringReader;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;

/**
 * The game's server.properties, read the way the game reads it: as UTF-8, and as ISO-8859-1 when the file isn't valid
 * UTF-8. Read again when it is more than ten seconds old, so a changed world name or RCON setting is seen without a
 * restart of the dashboard.
 */
public final class ServerProperties {
    private static final long FRESH_MS = 10_000;

    private final Path server;
    private final Path file;
    private volatile Properties properties = new Properties();
    private volatile long readAt;

    public ServerProperties(Path server) {
        this.server = server;
        this.file = server.resolve("server.properties");
    }

    public Properties get() {
        if (System.currentTimeMillis() - readAt > FRESH_MS) {
            properties = read(file);
            readAt = System.currentTimeMillis();
        }
        return properties;
    }

    public String get(String name, String otherwise) {
        return get().getProperty(name, otherwise);
    }

    /** Reads server.properties now, as the game does; empty when it's missing or unreadable. */
    static Properties read(Path file) {
        Properties p = new Properties();
        byte[] bytes;
        try {
            bytes = Files.readAllBytes(file);
        } catch (IOException e) {
            return p;
        }
        String text;
        try {
            text = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) {
            text = new String(bytes, StandardCharsets.ISO_8859_1);
        }
        try (var reader = new StringReader(text)) {
            p.load(reader);
        } catch (IOException | IllegalArgumentException ignored) {
            // what was read
        }
        return p;
    }

    /** The world's folder name (level-name), or "world" when it is missing or names anything outside the folder. */
    public String worldName() {
        String name = get("level-name", "world").strip();
        return name.isEmpty() || name.contains("..") || name.contains("/") || name.contains("\\") ? "world" : name;
    }

    /** The world's folder, by the current level-name. */
    public Path world() {
        return server.resolve(worldName());
    }

    /** The server list's message (motd), without color codes, as raw text with its line break. */
    public String motd() {
        return Rcon.strip(get("motd", ""));
    }

    /** Sets properties in the file (see {@link #write}) and reads it again at the next question. */
    public synchronized void set(Map<String, String> changes) throws IOException {
        write(file, changes);
        readAt = 0;
    }

    /** Reads the file again at the next question: the game has just changed it. */
    public void forget() {
        readAt = 0;
    }

    // ---- writing ------------------------------------------------------------------------------------------------

    /**
     * Sets properties in a server.properties file and keeps everything else as it is: comments, blank lines, the
     * order, the other lines byte for byte, the line endings, and the encoding the game reads it in (UTF-8, or
     * ISO-8859-1 when it isn't valid UTF-8). A property's line is changed where it is (its last line, which is the one
     * the game uses, when it has several); a new one goes at the end. Values are written as Java's own writer writes
     * them, so every character outside ASCII becomes a \\uXXXX escape and the line reads back the same in either
     * encoding. The file is replaced in one step, keeping its permissions.
     */
    static void write(Path file, Map<String, String> changes) throws IOException {
        byte[] bytes = Files.isRegularFile(file) ? Files.readAllBytes(file) : new byte[0];
        Charset charset = StandardCharsets.UTF_8;
        String text;
        try {
            text = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) {
            charset = StandardCharsets.ISO_8859_1;
            text = new String(bytes, StandardCharsets.ISO_8859_1);
        }
        String newline = text.contains("\r\n") ? "\r\n" : "\n";
        List<String> lines = new ArrayList<>(List.of(text.split("\r?\n", -1)));
        if (!lines.isEmpty() && lines.get(lines.size() - 1).isEmpty()) lines.remove(lines.size() - 1);

        Map<String, String> left = new LinkedHashMap<>(changes);
        // From the end: the last line of a property is the one the game reads.
        List<int[]> logical = logicalLines(lines);
        for (int i = logical.size() - 1; i >= 0 && !left.isEmpty(); i--) {
            int[] range = logical.get(i);
            String key = keyOf(lines, range[0], range[1]);
            if (key == null || !left.containsKey(key)) continue;
            String value = left.remove(key);
            for (int k = range[1] - 1; k > range[0]; k--) lines.remove(k);
            lines.set(range[0], escape(key, true) + "=" + escape(value, false));
        }
        for (Map.Entry<String, String> e : left.entrySet()) lines.add(escape(e.getKey(), true) + "=" + escape(e.getValue(), false));

        String out = String.join(newline, lines) + newline;
        Path temp = file.resolveSibling(file.getFileName() + ".dashboard");
        // The file may hold the RCON password: private from its first byte, then with the old file's permissions.
        FileReplace.createPrivate(temp);
        Files.write(temp, out.getBytes(charset));
        try {
            Files.setPosixFilePermissions(temp, Files.getPosixFilePermissions(file));
        } catch (UnsupportedOperationException | IOException ignored) {
            // Windows, or a new file, which stays private
        }
        FileReplace.move(temp, file);
    }

    /**
     * The file's logical lines, as {first, end} line indexes: a line that ends in an odd number of backslashes goes on
     * on the next one. Comment and blank lines stand alone.
     */
    static List<int[]> logicalLines(List<String> lines) {
        List<int[]> out = new ArrayList<>();
        int i = 0;
        while (i < lines.size()) {
            int first = i;
            String start = lines.get(i).stripLeading();
            boolean comment = start.isEmpty() || start.startsWith("#") || start.startsWith("!");
            while (!comment && i < lines.size() - 1 && continues(lines.get(i))) i++;
            i++;
            out.add(new int[] {first, i});
        }
        return out;
    }

    private static boolean continues(String line) {
        int slashes = 0;
        for (int k = line.length() - 1; k >= 0 && line.charAt(k) == '\\'; k--) slashes++;
        return slashes % 2 == 1;
    }

    /** The key of the logical line lines[first..end), as Properties reads it, or null for a comment or blank line. */
    static String keyOf(List<String> lines, int first, int end) {
        String line = lines.get(first);
        int i = 0;
        while (i < line.length() && (line.charAt(i) == ' ' || line.charAt(i) == '\t' || line.charAt(i) == '\f')) i++;
        if (i == line.length() || line.charAt(i) == '#' || line.charAt(i) == '!') return null;
        // The key alone, read with Properties: everything up to the first unescaped separator.
        StringBuilder key = new StringBuilder();
        boolean escaped = false;
        for (; i < line.length(); i++) {
            char c = line.charAt(i);
            if (!escaped && (c == '=' || c == ':' || c == ' ' || c == '\t' || c == '\f')) break;
            escaped = !escaped && c == '\\';
            key.append(c);
        }
        Properties p = new Properties();
        try (var reader = new StringReader(key + "=")) {
            p.load(reader);
        } catch (IOException | IllegalArgumentException e) {
            return null;
        }
        return p.stringPropertyNames().stream().findFirst().orElse(null);
    }

    /**
     * A key or value as Properties.store writes it: \\, tabs and line breaks escaped, =, :, # and ! escaped, a leading
     * space (or, in a key, every space) escaped, and every character outside printable ASCII as \\uXXXX.
     */
    static String escape(String s, boolean key) {
        StringBuilder out = new StringBuilder(s.length() + 8);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c > 61 && c < 127) {
                out.append(c == '\\' ? "\\\\" : String.valueOf(c));
                continue;
            }
            switch (c) {
                case ' ' -> out.append(i == 0 || key ? "\\ " : " ");
                case '\t' -> out.append("\\t");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\f' -> out.append("\\f");
                case '=', ':', '#', '!' -> out.append('\\').append(c);
                default -> {
                    if (c < 0x20 || c > 0x7e) out.append(String.format("\\u%04X", (int) c));
                    else out.append(c);
                }
            }
        }
        return out.toString();
    }
}
