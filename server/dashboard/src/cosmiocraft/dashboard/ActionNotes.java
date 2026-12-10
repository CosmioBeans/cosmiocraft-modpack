package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * What was done through the dashboard: sign-ins, Console commands, starts and stops, backups, player changes. Each is
 * an event in the logbook and a line in cosmiocraft/dashboard/actions.tsv, so the record survives a restart of the
 * dashboard. A line is: time, player (or empty), the detail as JSON (with "what", the code the page words it by),
 * and the English text.
 */
public final class ActionNotes {
    private static final long KEEP_MS = 60L * 24 * 3_600_000;

    private final Path file;
    private final LogBook log;

    public ActionNotes(Path data, LogBook log) {
        this.file = data.resolve("actions.tsv");
        this.log = log;
    }

    /** Records one action. what: the page's code for it; text: the English kept in the file. */
    public void note(String player, String what, String text, Map<String, Object> detail) {
        Map<String, Object> d = new LinkedHashMap<>(detail);
        d.put("what", what);
        log.note(LogBook.DASHBOARD, player, text, d);
        String line = System.currentTimeMillis() + "\t" + (player == null ? "" : clean(player)) + "\t" + Json.write(d) + "\t"
            + clean(text) + "\n";
        synchronized (this) {
            try {
                Files.writeString(file, line, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
            } catch (IOException ignored) {
                // in the logbook until the dashboard restarts
            }
        }
    }

    private static String clean(String s) {
        return s.replace('\t', ' ').replace('\n', ' ').replace('\r', ' ');
    }

    /** Puts the last two months of recorded actions into the logbook, in their place in time. */
    public void load() {
        log.addPast(read(file, System.currentTimeMillis() - KEEP_MS));
    }

    static List<LogBook.Event> read(Path file, long oldest) {
        List<LogBook.Event> out = new ArrayList<>();
        if (!Files.isRegularFile(file)) return out;
        try {
            for (String line : Files.readAllLines(file, StandardCharsets.UTF_8)) {
                String[] f = line.split("\t", 4);
                if (f.length != 4) continue;
                try {
                    long time = Long.parseLong(f[0]);
                    if (time < oldest) continue;
                    out.add(new LogBook.Event(0, time, LogBook.DASHBOARD, f[1].isEmpty() ? null : f[1], f[3],
                        Json.object(Json.parse(f[2]))));
                } catch (RuntimeException ignored) {
                    // a damaged line
                }
            }
        } catch (IOException ignored) {
            // without them
        }
        return out;
    }
}
