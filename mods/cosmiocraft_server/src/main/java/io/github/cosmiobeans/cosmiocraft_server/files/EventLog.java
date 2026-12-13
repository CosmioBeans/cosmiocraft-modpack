package io.github.cosmiobeans.cosmiocraft_server.files;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.function.IntSupplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Appends events to {@code events-YYYY-MM-DD.jsonl}, one file per day in the server's zone, and deletes files older
 * than the days to keep. Used only on the writer thread.
 */
public final class EventLog implements AutoCloseable {
    private static final Pattern NAME = Pattern.compile("events-(\\d{4}-\\d{2}-\\d{2})\\.jsonl");

    private final Path folder;
    private final ZoneId zone;
    private final IntSupplier keepDays;
    private LocalDate openDate;
    private BufferedWriter out;

    public EventLog(Path folder, ZoneId zone, IntSupplier keepDays) {
        this.folder = folder;
        this.zone = zone;
        this.keepDays = keepDays;
    }

    public static String fileName(LocalDate date) {
        return "events-" + date + ".jsonl";
    }

    public void append(Event event) throws IOException {
        LocalDate date = LocalDate.ofInstant(event.time(), zone);
        if (out == null || !date.equals(openDate)) {
            roll(date);
        }
        out.write(event.toLine(zone));
        out.write('\n');
        // Flushed at once: the dashboard tails these files.
        out.flush();
    }

    private void roll(LocalDate date) throws IOException {
        close();
        Files.createDirectories(folder);
        out = Files.newBufferedWriter(folder.resolve(fileName(date)), StandardCharsets.UTF_8,
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        openDate = date;
        prune(folder, date, keepDays.getAsInt());
    }

    /** Deletes event files dated more than keepDays days before today; returns their names. */
    public static List<String> prune(Path folder, LocalDate today, int keepDays) throws IOException {
        List<String> deleted = new ArrayList<>();
        if (!Files.isDirectory(folder)) {
            return deleted;
        }
        LocalDate oldest = today.minusDays(keepDays - 1L);
        try (DirectoryStream<Path> files = Files.newDirectoryStream(folder, "events-*.jsonl")) {
            for (Path file : files) {
                Matcher matcher = NAME.matcher(file.getFileName().toString());
                if (!matcher.matches()) {
                    continue;
                }
                try {
                    if (LocalDate.parse(matcher.group(1)).isBefore(oldest)) {
                        Files.deleteIfExists(file);
                        deleted.add(file.getFileName().toString());
                    }
                } catch (DateTimeParseException e) {
                    // not one of ours
                }
            }
        }
        return deleted;
    }

    @Override
    public void close() throws IOException {
        if (out != null) {
            try {
                out.close();
            } finally {
                out = null;
                openDate = null;
            }
        }
    }
}
