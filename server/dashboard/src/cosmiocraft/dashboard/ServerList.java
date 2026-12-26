package cosmiocraft.dashboard;

import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.CRC32;

/**
 * The server's line in players' server lists: its message (motd in server.properties, two lines with § formatting
 * codes) and its icon (server-icon.png, a 64 × 64 PNG). The game reads both when it starts. Before either file is
 * replaced, the old one is copied to the updater's backup folder.
 */
public final class ServerList {
    /** Past this many characters on a line, the Minecraft Wiki says the server list may show a communication error. */
    public static final int LINE_WARNING = 59;
    /** The most a line may hold here, codes included: a long line only gets cut off in the list. */
    public static final int LINE_MAX = 256;
    public static final int ICON_SIZE = 64;
    /** The largest icon file taken: a 64 × 64 PNG is a few kilobytes. */
    public static final int ICON_MAX_BYTES = 256 * 1024;
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'};

    private final Config config;
    private final ServerProperties properties;

    public ServerList(Config config, ServerProperties properties) {
        this.config = config;
        this.properties = properties;
    }

    public Path icon() {
        return config.server.resolve("server-icon.png");
    }

    /** The message as it is in server.properties, with its codes and line break. */
    public String motd() {
        return properties.get("motd", "A Minecraft Server");
    }

    /**
     * The message a new server of the installed release starts with: the line in the release's own
     * pack/server.properties, with the release's versions in it. Null where the release has none that can be saved.
     */
    public String defaultMotd(Map<String, Object> release) {
        Path file = config.server.resolve("cosmiocraft").resolve("release").resolve("pack").resolve("server.properties");
        if (!Files.isRegularFile(file)) return null;
        String motd = ServerProperties.read(file).getProperty("motd");
        if (motd == null || motd.isBlank()) return null;
        try {
            return checkMotd(MotdVersions.stamp(motd, MotdVersions.Versions.of(release), null));
        } catch (RequestError e) {
            return null;
        }
    }

    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("motd", motd());
        m.put("lineWarning", LINE_WARNING);
        m.put("lineMax", LINE_MAX);
        Path icon = icon();
        if (Files.isRegularFile(icon)) {
            try {
                m.put("icon", Files.getLastModifiedTime(icon).toMillis());
            } catch (IOException ignored) {
                // no icon shown
            }
        }
        return m;
    }

    /** Checks a message: at most two lines, each at most {@link #LINE_MAX} characters, no other control characters. */
    static String checkMotd(String motd) throws RequestError {
        if (motd == null) throw new RequestError("motd.invalid", "The message is missing.");
        String m = motd.replace("\r\n", "\n");
        String[] lines = m.split("\n", -1);
        if (lines.length > 2) throw new RequestError("motd.lines", "The server list shows two lines at most.");
        for (String line : lines) {
            if (line.length() > LINE_MAX) {
                throw new RequestError("motd.long", "A line is longer than " + LINE_MAX + " characters.", "max", LINE_MAX);
            }
            for (int i = 0; i < line.length(); i++) {
                if (Character.isISOControl(line.charAt(i))) {
                    throw new RequestError("motd.invalid", "The message holds a control character.");
                }
            }
        }
        // A second line left empty is no second line.
        return lines.length == 2 && lines[1].isEmpty() ? lines[0] : m;
    }

    /** Writes a new message into server.properties, after copying the file to the backup folder. */
    public void setMotd(String motd) throws RequestError {
        String clean = checkMotd(motd);
        Path file = config.server.resolve("server.properties");
        try {
            backUp(file);
            properties.set(Map.of("motd", clean));
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing server.properties failed: " + e.getMessage(),
                "file", "server.properties", "detail", String.valueOf(e.getMessage()));
        }
    }

    /** Replaces server-icon.png with a checked 64 × 64 PNG, after copying the old one to the backup folder. */
    public void setIcon(byte[] png) throws RequestError {
        checkIcon(png);
        Path icon = icon();
        try {
            backUp(icon);
            Path temp = icon.resolveSibling("server-icon.png.dashboard");
            Files.write(temp, png);
            FileReplace.move(temp, icon);
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing server-icon.png failed: " + e.getMessage(),
                "file", "server-icon.png", "detail", String.valueOf(e.getMessage()));
        }
    }

    /**
     * Whether bytes are a whole PNG of 64 × 64 pixels: the signature, the header chunk first with that size, every
     * chunk's checksum right, and the end chunk last.
     */
    static void checkIcon(byte[] png) throws RequestError {
        RequestError notPng = new RequestError("icon.notPng", "The file is not a PNG image.");
        if (png == null || png.length < PNG.length + 25 || !Arrays.equals(Arrays.copyOf(png, PNG.length), PNG)) throw notPng;
        if (png.length > ICON_MAX_BYTES) {
            throw new RequestError("icon.large", "The file is larger than " + ICON_MAX_BYTES / 1024 + " KB.",
                "max", ICON_MAX_BYTES / 1024);
        }
        try (DataInputStream in = new DataInputStream(new ByteArrayInputStream(png, PNG.length, png.length - PNG.length))) {
            boolean first = true;
            while (true) {
                int length = in.readInt();
                if (length < 0 || length > png.length) throw notPng;
                byte[] type = in.readNBytes(4);
                byte[] data = in.readNBytes(length);
                if (type.length < 4 || data.length < length) throw notPng;
                CRC32 crc = new CRC32();
                crc.update(type);
                crc.update(data);
                if ((int) crc.getValue() != in.readInt()) throw notPng;
                String name = new String(type, StandardCharsets.US_ASCII);
                if (first) {
                    if (!name.equals("IHDR") || length != 13) throw notPng;
                    int width = ((data[0] & 0xff) << 24) | ((data[1] & 0xff) << 16) | ((data[2] & 0xff) << 8) | (data[3] & 0xff);
                    int height = ((data[4] & 0xff) << 24) | ((data[5] & 0xff) << 16) | ((data[6] & 0xff) << 8) | (data[7] & 0xff);
                    if (width != ICON_SIZE || height != ICON_SIZE) {
                        throw new RequestError("icon.size", "The image is " + width + " × " + height + " pixels; the server "
                            + "list needs 64 × 64.", "width", width, "height", height);
                    }
                    first = false;
                }
                if (name.equals("IEND")) {
                    if (in.available() > 0) throw notPng;
                    return;
                }
            }
        } catch (IOException e) {
            throw notPng;
        }
    }

    private void backUp(Path file) throws IOException {
        if (!Files.isRegularFile(file)) return;
        Files.createDirectories(config.updateBackups);
        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss"));
        Path to = config.updateBackups.resolve(file.getFileName() + "-" + stamp);
        Files.copy(file, to, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.COPY_ATTRIBUTES);
    }
}
