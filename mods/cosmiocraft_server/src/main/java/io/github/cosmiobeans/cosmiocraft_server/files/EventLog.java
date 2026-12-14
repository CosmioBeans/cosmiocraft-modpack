package io.github.cosmiobeans.cosmiocraft_server.files;

import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.SeekableByteChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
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
        try {
            if (out == null || !date.equals(openDate)) {
                roll(date);
            }
            out.write(event.toLine(zone));
            out.write('\n');
            // Flushed at once: the dashboard tails these files.
            out.flush();
        } catch (IOException e) {
            // A write that failed partway (a full disk) may have left part of a line in the file. The next append
            // opens the file again and starts a new line, so the part never joins the next event.
            try {
                close();
            } catch (IOException ignored) {
                // close() lets go of the writer either way
            }
            throw e;
        }
    }

    private void roll(LocalDate date) throws IOException {
        close();
        Files.createDirectories(folder);
        Path file = folder.resolve(fileName(date));
        boolean midLine = endsMidLine(file);
        out = Files.newBufferedWriter(file, StandardCharsets.UTF_8, StandardOpenOption.CREATE,
                StandardOpenOption.APPEND);
        openDate = date;
        if (midLine) {
            out.write('\n');
        }
        prune(folder, date, keepDays.getAsInt());
    }

    /** Whether the file ends inside a line: a write that failed partway. */
    static boolean endsMidLine(Path file) throws IOException {
        try (SeekableByteChannel channel = Files.newByteChannel(file, StandardOpenOption.READ)) {
            long size = channel.size();
            if (size == 0) {
                return false;
            }
            channel.position(size - 1);
            ByteBuffer last = ByteBuffer.allocate(1);
            return channel.read(last) == 1 && last.get(0) != '\n';
        } catch (NoSuchFileException e) {
            return false;
        }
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
