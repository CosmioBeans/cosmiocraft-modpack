package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.StringReader;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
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

    /** The server list's message (motd), without colour codes, as raw text with its line break. */
    public String motd() {
        return Rcon.strip(get("motd", ""));
    }
}
