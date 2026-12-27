package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * The free room on the server's disk, noted once a day in cosmiocraft/dashboard/disk.tsv: what says how many days are
 * left at the pace the world and its backups grow. Sixty days are kept. A line is the time, the free bytes and the
 * disk's size, with tabs between.
 */
final class DiskHistory {
    private static final long DAY = 86_400_000L;
    /** A note is due this long after the last one: an hour under a day, as the timer that asks runs every hour. */
    private static final long DUE = DAY - 3_600_000L;
    private static final int KEEP = 60;
    /** Notes that span less than this say nothing about a pace. */
    static final int LEAST_DAYS = 7;
    /** A disk that lasts longer than this is not worth a figure. */
    static final int MOST_DAYS = 730;

    /** A day's note: when, the free bytes and the disk's size. */
    record Note(long time, long free, long total) {}

    private final Path file;
    private final List<Note> notes = new ArrayList<>();

    DiskHistory(Path data) {
        this.file = data.resolve("disk.tsv");
        if (!Files.isRegularFile(file)) return;
        try {
            for (String line : Files.readAllLines(file, StandardCharsets.UTF_8)) {
                String[] f = line.split("\t");
                if (f.length != 3) continue;
                try {
                    notes.add(new Note(Long.parseLong(f[0]), Long.parseLong(f[1]), Long.parseLong(f[2])));
                } catch (NumberFormatException e) {
                    // a damaged line
                }
            }
        } catch (IOException e) {
            // the history starts anew
        }
    }

    /** Notes the disk's room, when the last note is a day old. */
    synchronized void note(long now, long free, long total) throws IOException {
        if (total <= 0 || free < 0) return;
        if (!notes.isEmpty() && now - notes.get(notes.size() - 1).time() < DUE) return;
        notes.add(new Note(now, free, total));
        while (notes.size() > KEEP) notes.remove(0);
        StringBuilder out = new StringBuilder();
        for (Note n : notes) out.append(n.time()).append('\t').append(n.free()).append('\t').append(n.total()).append('\n');
        FileReplace.write(file, out.toString());
    }

    /** {@link #daysLeft(List, long)} from the kept notes. */
    synchronized long daysLeft(long free) {
        return daysLeft(notes, free);
    }

    /**
     * How many days the free room lasts at the pace of the notes: the slope of a line through them by least squares,
     * so one day's backup or one cleanup doesn't set the pace. Notes of a disk of another size (a disk made larger)
     * are left out. -1 where nothing can be said: the notes span fewer than {@link #LEAST_DAYS} days, the free room
     * does not shrink, or it lasts longer than {@link #MOST_DAYS} days.
     */
    static long daysLeft(List<Note> notes, long free) {
        if (notes.isEmpty()) return -1;
        long total = notes.get(notes.size() - 1).total();
        List<Note> same = new ArrayList<>();
        for (Note n : notes) if (n.total() == total) same.add(n);
        long first = same.get(0).time();
        if (same.get(same.size() - 1).time() - first < LEAST_DAYS * DAY) return -1;
        double meanDay = 0;
        double meanFree = 0;
        for (Note n : same) {
            meanDay += (double) (n.time() - first) / DAY;
            meanFree += n.free();
        }
        meanDay /= same.size();
        meanFree /= same.size();
        double over = 0;
        double under = 0;
        for (Note n : same) {
            double day = (double) (n.time() - first) / DAY - meanDay;
            over += day * (n.free() - meanFree);
            under += day * day;
        }
        double perDay = under == 0 ? 0 : over / under;
        if (perDay >= 0) return -1;
        double days = free / -perDay;
        return days > MOST_DAYS ? -1 : Math.round(days);
    }
}
