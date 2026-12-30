package io.github.cosmiobeans.cosmiocraft.pack;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.PackVersion;
import io.github.cosmiobeans.cosmiocraft.session.SessionFiles;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** When a join tells of a pack update, the record it keeps, and the page its link opens. */
class SeenVersionTest {
    @TempDir
    Path game;

    private static SeenVersion.Answer answer(String current, String seen, boolean playedBefore) {
        return SeenVersion.answer(Optional.ofNullable(current), Optional.ofNullable(seen), playedBefore);
    }

    @Test
    void aNewerPackThanTheRecordedOneIsToldOnce() {
        assertEquals(SeenVersion.Answer.SHOW, answer("1.9.0", "1.8.1", true));
        assertEquals(SeenVersion.Answer.SHOW, answer("1.10.0", "1.9.3", false));
        assertEquals(SeenVersion.Answer.NOTHING, answer("1.9.0", "1.9.0", true));
    }

    @Test
    void anEarlierPackPutBackOnlyMovesTheRecord() {
        assertEquals(SeenVersion.Answer.RECORD, answer("1.8.1", "1.9.0", true));
    }

    @Test
    void withoutARecordOnlyAGamePlayedBeforeIsTold() {
        assertEquals(SeenVersion.Answer.SHOW, answer("1.9.0", null, true));
        assertEquals(SeenVersion.Answer.WELCOME, answer("1.9.0", null, false));
        assertEquals(SeenVersion.Answer.SHOW, answer("1.9.0", "not a version", true));
    }

    @Test
    void aGameThatDoesNotKnowItsVersionSaysNothing() {
        assertEquals(SeenVersion.Answer.NOTHING, answer(null, "1.8.1", true));
        assertEquals(SeenVersion.Answer.NOTHING, answer("dev", null, true));
    }

    @Test
    void theRecordIsReadBackAndReplaced() throws IOException {
        assertEquals(Optional.empty(), SeenVersion.read(game));
        SeenVersion.write(game, "1.8.1");
        SeenVersion.write(game, "1.9.0");
        assertEquals(Optional.of("1.9.0"), SeenVersion.read(game));
        assertEquals("{\"version\":\"1.9.0\"}\n", Files.readString(game.resolve(SeenVersion.FILE)));
    }

    @Test
    void aSessionFileFromBeforeThisGameMeansTheFolderWasPlayed() throws IOException {
        Instant start = Instant.parse("2026-12-25T10:00:00Z");
        assertFalse(SeenVersion.playedBefore(game, start));
        Path sessions = Files.createDirectories(game.resolve(SessionFiles.FOLDER));
        Path own = Files.writeString(sessions.resolve("session-20261225-100005.json"), "{}");
        Files.setLastModifiedTime(own, FileTime.from(start.plusSeconds(5)));
        Files.writeString(sessions.resolve("breadcrumb.json"), "{}");
        assertFalse(SeenVersion.playedBefore(game, start));
        Path earlier = Files.writeString(sessions.resolve("session-20261224-200000.json"), "{}");
        Files.setLastModifiedTime(earlier, FileTime.from(start.minusSeconds(3600)));
        assertTrue(SeenVersion.playedBefore(game, start));
    }

    @Test
    void theLinkOpensTheReleasesPageOfTheInstalledRepository() throws IOException {
        PackVersion version = PackVersion.parse("1.9.0").orElseThrow();
        assertEquals(SeenVersion.HOME, SeenVersion.repository(game));
        Path release = Files.createDirectories(game.resolve(PackRelease.FOLDER));
        Files.writeString(release.resolve("release.json"), "{\"version\": \"1.9.0\", \"repository\": \"someone/a-fork\"}");
        assertEquals("https://github.com/someone/a-fork/releases/tag/v1.9.0",
                SeenVersion.page(SeenVersion.repository(game), version));
        Files.writeString(release.resolve("release.json"), "{\"repository\": \"evil.example/x?y=/../..\"}");
        assertEquals(SeenVersion.HOME, SeenVersion.repository(game));
        assertEquals("https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.9.0",
                SeenVersion.page(SeenVersion.HOME, version));
    }
}
