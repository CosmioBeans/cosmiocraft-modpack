package io.github.cosmiobeans.cosmiocraft.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * Reading the port from Simple Voice Chat's server settings.
 */
class VoiceChatServerPortTest {
    @TempDir
    Path folder;

    private int port(String properties) throws IOException {
        Path file = folder.resolve("voicechat-server.properties");
        Files.writeString(file, properties);
        return VoiceChatServerPort.fromFile(file, 25565);
    }

    @Test
    void readsThePortSetting() throws IOException {
        assertEquals(24460, port("# Simple Voice Chat server config\nport=24460\nbind_address=\n"));
        assertEquals(25565, port("port=-1\n"));
        assertEquals(VoiceChatServerPort.DEFAULT_PORT, port("max_voice_distance=48\n"));
        assertEquals(VoiceChatServerPort.DEFAULT_PORT, port("port=abc\n"));
        assertEquals(VoiceChatServerPort.DEFAULT_PORT, port("port=70000\n"));
        assertEquals(VoiceChatServerPort.DEFAULT_PORT, VoiceChatServerPort.fromFile(folder.resolve("none.properties"), 25565));
    }
}
