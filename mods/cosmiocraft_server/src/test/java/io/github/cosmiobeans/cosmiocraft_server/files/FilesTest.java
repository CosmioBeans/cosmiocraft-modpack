package io.github.cosmiobeans.cosmiocraft_server.files;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonObject;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The JSON writer, the event files, atomic writes and the writer thread. */
class FilesTest {
    private static final ZoneId ZONE = ZoneOffset.ofHours(-3);
    private static final Instant T0 = Instant.parse("2026-12-01T12:00:00.250Z");

    @Test
    void anEventStartsWithVersionTimeAndType() {
        String line = Event.of("join", T0).put("name", "Steve").put("players", 3).put("address", null)
                .toLine(ZONE);
        assertEquals("{\"v\":1,\"time\":\"2026-12-01T09:00:00.250-03:00\",\"type\":\"join\",\"name\":\"Steve\","
                + "\"players\":3,\"address\":null}", line);
    }

    @Test
    void anEventIsOneLineWhateverItsText() {
        String line = Event.of("refused", T0).put("text", "two\nlines <b>&</b> \"quoted\"").toLine(ZONE);
        assertFalse(line.contains("\n"));
        assertTrue(line.contains("<b>&</b>"), "no HTML escaping");
        assertEquals("two\nlines <b>&</b> \"quoted\"", Json.parseObject(line).get("text").getAsString());
    }

    @Test
    void reservedFieldsAreRefused() {
        assertThrows(IllegalArgumentException.class, () -> Event.of("x").put("type", "y"));
        assertThrows(IllegalArgumentException.class, () -> Event.of("x").put("v", 2));
        assertThrows(IllegalArgumentException.class, () -> Event.of("x").put("time", "now"));
    }

    @Test
    void valuesBecomeJson() {
        JsonObject object = Event.of("x", T0).put("list", List.of("a", "b")).put("map", Map.of("k", 1))
                .put("flag", true).toJson(ZONE);
        assertEquals("[\"a\",\"b\"]", object.get("list").toString());
        assertEquals("{\"k\":1}", object.get("map").toString());
        assertTrue(object.get("flag").getAsBoolean());
    }

    @Test
    void timesReadBackAsTheSameInstant() {
        assertEquals(T0, Json.parseTime(Json.time(T0, ZONE)));
        assertNull(Json.parseTime("yesterday"));
        assertNull(Json.parseTime(null));
        assertNull(Json.time(null));
    }

    @Test
    void eventsGoToOneFilePerDay(@TempDir Path folder) throws IOException {
        EventLog log = new EventLog(folder, ZONE, () -> 60);
        log.append(Event.of("a", Instant.parse("2026-12-01T02:59:00Z")));
        log.append(Event.of("b", Instant.parse("2026-12-01T03:00:00Z")));
        log.append(Event.of("c", Instant.parse("2026-12-01T04:00:00Z")));
        log.close();
        List<String> first = Files.readAllLines(folder.resolve("events-2026-11-30.jsonl"));
        List<String> second = Files.readAllLines(folder.resolve("events-2026-12-01.jsonl"));
        assertEquals(1, first.size());
        assertEquals(2, second.size());
        assertTrue(second.get(1).contains("\"type\":\"c\""));
    }

    @Test
    void oldEventFilesAreDeleted(@TempDir Path folder) throws IOException {
        LocalDate today = LocalDate.of(2026, 12, 10);
        Files.writeString(folder.resolve(EventLog.fileName(today.minusDays(59))), "{}\n");
        Files.writeString(folder.resolve(EventLog.fileName(today.minusDays(60))), "{}\n");
        Files.writeString(folder.resolve(EventLog.fileName(today.minusDays(400))), "{}\n");
        Files.writeString(folder.resolve("events-notes.jsonl"), "{}\n");
        Files.writeString(folder.resolve("state.json"), "{}\n");
        List<String> deleted = EventLog.prune(folder, today, 60);
        assertEquals(2, deleted.size());
        assertTrue(Files.exists(folder.resolve(EventLog.fileName(today.minusDays(59)))));
        assertFalse(Files.exists(folder.resolve(EventLog.fileName(today.minusDays(60)))));
        assertTrue(Files.exists(folder.resolve("events-notes.jsonl")));
        assertTrue(Files.exists(folder.resolve("state.json")));
    }

    @Test
    void atomicWritesReplaceTheWholeFile(@TempDir Path folder) throws IOException {
        Path file = folder.resolve("sub").resolve("state.json");
        assertNull(AtomicFiles.read(file));
        AtomicFiles.write(file, "{\"a\":1}\n");
        AtomicFiles.write(file, "{\"b\":2}\n");
        assertEquals("{\"b\":2}\n", AtomicFiles.read(file));
        assertEquals("{\"b\":2}\n", Files.readString(file, StandardCharsets.UTF_8));
        try (Stream<Path> files = Files.list(file.getParent())) {
            assertEquals(List.of(file), files.toList(), "no temporary file is left");
        }
    }

    @Test
    void theWriterRunsTasksInOrderAndDropsWhenFull() throws InterruptedException {
        Writer writer = new Writer("test writer", 3);
        try {
            CountDownLatch gate = new CountDownLatch(1);
            List<Integer> order = new ArrayList<>();
            assertTrue(writer.submit(() -> {
                try {
                    gate.await(5, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }));
            assertTrue(writer.submit(() -> order.add(1)));
            assertTrue(writer.submit(() -> order.add(2)));
            assertFalse(writer.submit(() -> order.add(3)), "the queue holds three tasks");
            assertEquals(1, writer.dropped());
            gate.countDown();
            assertTrue(writer.awaitIdle(5000));
            assertEquals(List.of(1, 2), order);
            assertEquals(0, writer.pending());
        } finally {
            writer.close(5000);
        }
    }

    @Test
    void anEventAfterAPartWrittenLineStartsANewLine(@TempDir Path folder) throws IOException {
        LocalDate day = LocalDate.ofInstant(T0, ZONE);
        Path file = folder.resolve(EventLog.fileName(day));
        Files.writeString(file, "{\"v\":1,\"type\":\"join\"}\n{\"v\":1,\"ty", StandardCharsets.UTF_8);
        try (EventLog log = new EventLog(folder, ZONE, () -> 30)) {
            log.append(Event.of("leave", T0));
        }
        List<String> lines = Files.readAllLines(file, StandardCharsets.UTF_8);
        assertEquals(3, lines.size());
        assertEquals("{\"v\":1,\"ty", lines.get(1));
        assertTrue(lines.get(2).startsWith("{\"v\":1,") && lines.get(2).contains("\"type\":\"leave\""));
        assertFalse(EventLog.endsMidLine(file));
    }

    @Test
    void aStoredFileIsReadWhenItsFormatIsKnown(@TempDir Path folder) throws IOException {
        Path file = folder.resolve("records.json");
        Files.writeString(file, "{\"v\":1,\"a\":2}", StandardCharsets.UTF_8);
        List<JsonObject> read = new ArrayList<>();
        assertTrue(StoredFile.read(file, 1, read::add));
        assertEquals(2, read.get(0).get("a").getAsInt());
        assertTrue(StoredFile.read(folder.resolve("missing.json"), 1, read::add), "a missing file may be written");
        assertEquals(1, read.size());
    }

    @Test
    void aStoredFileOfALaterVersionIsKeptAsItIs(@TempDir Path folder) throws IOException {
        Path file = folder.resolve("records.json");
        Files.writeString(file, "{\"v\":2}", StandardCharsets.UTF_8);
        assertFalse(StoredFile.read(file, 1, root -> { }));
        assertEquals("{\"v\":2}", Files.readString(file, StandardCharsets.UTF_8));
        assertFalse(Files.exists(folder.resolve("records.json.damaged")));
    }

    @Test
    void aDamagedStoredFileIsSetAside(@TempDir Path folder) throws IOException {
        Path file = folder.resolve("addresses.json");
        for (String damaged : List.of("", "{\"v\":1,", "[1,2]")) {
            Files.writeString(file, damaged, StandardCharsets.UTF_8);
            assertTrue(StoredFile.read(file, 1, root -> { }), "may be written afresh: " + damaged);
            assertFalse(Files.exists(file));
            assertEquals(damaged, Files.readString(folder.resolve("addresses.json.damaged"), StandardCharsets.UTF_8));
        }
        Files.writeString(file, "{\"v\":1,\"approved\":null}", StandardCharsets.UTF_8);
        assertTrue(StoredFile.read(file, 1, root -> root.get("approved").getAsBoolean()),
                "a value the reader cannot take");
        assertFalse(Files.exists(file));
    }
}
