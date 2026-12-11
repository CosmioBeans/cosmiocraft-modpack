package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Where the dashboard's history starts: a time kept in cosmiocraft/dashboard/history-start. Every reader of history
 * leaves out what came before it: the logbook (built from the game's log archives and actions.tsv) and the health
 * measurements (metrics.tsv). No file is deleted or shortened, so moving the start back, or clearing it, shows the
 * earlier history again.
 */
public final class HistoryStart {
    private final Path file;
    private volatile long start;

    public HistoryStart(Path data) {
        this.file = data.resolve("history-start");
        this.start = read(file);
    }

    /** The start, in milliseconds since 1970; 0 when history isn't cut. */
    public long get() {
        return start;
    }

    /** Sets the start; 0 clears it. A start later than now is refused. */
    public synchronized void set(long time) throws IOException, RequestError {
        if (time < 0 || time > System.currentTimeMillis() + 60_000) {
            throw new RequestError("history.invalid", "The history start must be a moment in the past.");
        }
        Files.createDirectories(file.getParent());
        // An empty file is no start: the setting itself is kept, like every other file.
        Files.writeString(file, time == 0 ? "" : time + "\n", StandardCharsets.UTF_8);
        start = time;
    }

    static long read(Path file) {
        try {
            String text = Files.readString(file, StandardCharsets.UTF_8).strip();
            long t = text.isEmpty() ? 0 : Long.parseLong(text);
            return Math.max(0, t);
        } catch (IOException | NumberFormatException e) {
            return 0;
        }
    }
}
