package io.github.cosmiobeans.cosmiocraft.integration;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import net.minecraft.server.MinecraftServer;
import net.neoforged.fml.ModList;
import net.neoforged.fml.loading.FMLPaths;

/** The UDP port of Simple Voice Chat on this server, from its own settings file. */
public final class VoiceChatServerPort {
    /** Simple Voice Chat's own default. */
    public static final int DEFAULT_PORT = 24454;

    private VoiceChatServerPort() {
    }

    /** The port, or -1 when Simple Voice Chat is not installed. */
    public static int read(MinecraftServer server) {
        if (!ModList.get().isLoaded("voicechat")) {
            return -1;
        }
        Path file = FMLPaths.CONFIGDIR.get().resolve("voicechat").resolve("voicechat-server.properties");
        return fromFile(file, server.getPort());
    }

    /**
     * The "port" setting of voicechat-server.properties: -1 there means the game's own port. Without the file or the
     * setting, Simple Voice Chat uses {@link #DEFAULT_PORT}.
     */
    static int fromFile(Path file, int gamePort) {
        if (!Files.isRegularFile(file)) {
            return DEFAULT_PORT;
        }
        Properties properties = new Properties();
        try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            properties.load(reader);
        } catch (IOException | IllegalArgumentException e) {
            return DEFAULT_PORT;
        }
        try {
            int port = Integer.parseInt(properties.getProperty("port", String.valueOf(DEFAULT_PORT)).trim());
            if (port == -1) {
                return gamePort;
            }
            return port > 0 && port < 65536 ? port : DEFAULT_PORT;
        } catch (NumberFormatException e) {
            return DEFAULT_PORT;
        }
    }
}
