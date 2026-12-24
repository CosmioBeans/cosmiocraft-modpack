package io.github.cosmiobeans.cosmiocraft.session;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * The files of a play session: ids that are unique and sort in order, a write that replaces the whole file, pruning
 * that keeps the newest, live lines only on request, and the breadcrumb read back as written.
 */
class SessionFilesTest {
    private static final ZonedDateTime START = ZonedDateTime.of(2026, 12, 10, 14, 3, 5, 0, ZoneOffset.UTC);

    @TempDir
    Path folder;

    @Test
    void idsAreUniqueAndSortInOrder() throws IOException {
        SessionFiles files = new SessionFiles(folder);
        String first = files.newSessionId(START);
        assertEquals("session-20261210-140305", first);
        files.write(files.sessionFile(first), "{}\n");
        String second = files.newSessionId(START);
        assertEquals("session-20261210-140305-2", second);
        files.write(files.sessionFile(second), "{}\n");
        String earlier = files.newSessionId(START.minusDays(1));
        files.write(files.sessionFile(earlier), "{}\n");
        Files.writeString(folder.resolve("notes.json"), "{}");
        assertEquals(List.of(earlier + ".json", first + ".json", second + ".json"),
                files.sessionFiles().stream().map(p -> p.getFileName().toString()).toList());
    }

    @Test
    void writeReplacesTheWholeFile() throws IOException {
        SessionFiles files = new SessionFiles(folder.resolve("cosmiocraft/sessions"));
        Path file = files.sessionFile("session-20261210-140305");
        files.write(file, "{\"a\": 1}\n");
        files.write(file, "{}\n");
        assertEquals("{}\n", Files.readString(file));
        assertFalse(Files.exists(file.resolveSibling(file.getFileName() + ".tmp")));
    }

    @Test
    void pruneKeepsTheNewest() throws IOException {
        SessionFiles files = new SessionFiles(folder);
        for (int i = 0; i < 35; i++) {
            files.write(files.sessionFile(files.newSessionId(START.plusMinutes(i))), "{}\n");
        }
        files.prune(SessionFiles.KEEP);
        List<Path> left = files.sessionFiles();
        assertEquals(SessionFiles.KEEP, left.size());
        assertEquals("session-20261210-140805.json", left.get(0).getFileName().toString());
    }

    @Test
    void liveLinesOnlyOnRequest() throws IOException {
        SessionFiles files = new SessionFiles(folder);
        assertFalse(files.liveRequested());
        Files.writeString(folder.resolve(SessionFiles.LIVE_REQUEST), "");
        assertTrue(files.liveRequested());
        files.startLive();
        files.appendLive("{\"n\":1}\n");
        files.appendLive("{\"n\":2}\n");
        assertEquals("{\"n\":1}\n{\"n\":2}\n", Files.readString(folder.resolve(SessionFiles.LIVE)));
        Files.writeString(folder.resolve(SessionFiles.LIVE), "x".repeat((int) SessionFiles.LIVE_MAX_BYTES + 1));
        files.appendLive("{\"n\":3}\n");
        assertEquals("{\"n\":3}\n", Files.readString(folder.resolve(SessionFiles.LIVE)));
    }

    @Test
    void breadcrumbRoundTrip() throws IOException {
        SessionFiles files = new SessionFiles(folder);
        assertTrue(files.readBreadcrumb().isEmpty());
        files.writeBreadcrumb(SessionFiles.breadcrumb("session-20261210-140305.json", "in world", "CosmioCraft", START, 4242));
        JsonObject crumb = files.readBreadcrumb().orElseThrow();
        assertEquals("in world", crumb.get("phase").getAsString());
        assertEquals("CosmioCraft", crumb.get("where").getAsString());
        assertEquals("2026-12-10T14:03:05Z", crumb.get("since").getAsString());
        assertEquals(4242, crumb.get("pid").getAsLong());
        files.writeBreadcrumb(SessionFiles.breadcrumb("session-20261210-140305.json", "title screen", null, START, 4242));
        assertTrue(files.readBreadcrumb().orElseThrow().get("where").isJsonNull());
    }
}
