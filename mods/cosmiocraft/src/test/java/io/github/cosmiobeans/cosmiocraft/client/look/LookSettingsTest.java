package io.github.cosmiobeans.cosmiocraft.client.look;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The settings file of the dark look: written when missing, read leniently, its lists added to the pack's. */
class LookSettingsTest {
    @TempDir
    Path folder;

    private LookSettings read(String text) throws IOException {
        Files.writeString(folder.resolve(LookSettings.FILE), text);
        return LookSettings.read(folder);
    }

    @Test
    void aMissingFileIsWrittenWithTheLookOn() throws IOException {
        LookSettings settings = LookSettings.read(folder.resolve("config"));
        assertEquals(LookSettings.defaults(), settings);
        assertTrue(settings.dark());
        assertEquals(LookSettings.defaults(), LookSettings.read(folder.resolve("config")));
        // The switch is the mod's setting Dark Look: the written file has the two lists alone.
        assertFalse(Files.readString(folder.resolve("config").resolve(LookSettings.FILE)).contains("dark"));
    }

    @Test
    void theFileTurnsTheLookOff() throws IOException {
        assertFalse(read("{\"dark\": false}").dark());
        assertTrue(read("{\"dark\": \"no\"}").dark());
        assertTrue(read("{}").dark());
    }

    @Test
    void theFilesEntriesComeAfterThePacks() throws IOException {
        LookSettings settings = read("{\"pictures\": [\"!create:*\", 7, \"a:b.png\"], \"own_text\": [\"MyScreen\"]}");
        List<String> pictures = settings.pictures();
        assertEquals(LookSettings.PICTURES.size() + 2, pictures.size());
        assertEquals(List.of("!create:*", "a:b.png"), pictures.subList(LookSettings.PICTURES.size(), pictures.size()));
        assertTrue(settings.ownText().contains("MyScreen") && settings.ownText().contains("BookViewScreen"));
        assertEquals(LookSettings.PICTURES, read("{\"pictures\": \"all\"}").pictures());
    }

    @Test
    void aBrokenFileIsAnError() {
        assertThrows(IOException.class, () -> read("{\"dark\": tr"));
        assertThrows(IOException.class, () -> read("[]"));
    }
}
