package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Once a minute while the server runs: how many are playing, the game's ticks per second and milliseconds per tick
 * (from NeoForge's "neoforge tps"), and the memory and processor its process takes. A week of it is kept, in
 * cosmiocraft/dashboard/metrics.tsv, so the history survives a restart of the dashboard.
 */
public final class Metrics {
    private static final long KEEP_MS = 7L * 24 * 3_600_000;
    private static final Pattern TPS = Pattern.compile("^(.*): ([\\d.,]+) TPS \\(([\\d.,]+) ms/tick\\)$");

    /** One minute: -1 means not known. */
    public record Sample(long time, int players, double tps, double mspt, long memory, double cpu) {
        String tsv() {
            return time + "\t" + players + "\t" + tps + "\t" + mspt + "\t" + memory + "\t" + cpu;
        }

        static Sample parse(String line) {
            String[] f = line.split("\t");
            if (f.length != 6) return null;
            try {
                return new Sample(Long.parseLong(f[0]), Integer.parseInt(f[1]), Double.parseDouble(f[2]),
                    Double.parseDouble(f[3]), Long.parseLong(f[4]), Double.parseDouble(f[5]));
            } catch (NumberFormatException e) {
                return null;
            }
        }
    }

    public record Tick(String where, double tps, double mspt) {}

    private final Path file;
    private final ArrayDeque<Sample> samples = new ArrayDeque<>();

    public Metrics(Path data) {
        this.file = data.resolve("metrics.tsv");
        load();
    }

    private void load() {
        if (!Files.isRegularFile(file)) return;
        long oldest = System.currentTimeMillis() - KEEP_MS;
        try {
            for (String line : Files.readAllLines(file, StandardCharsets.UTF_8)) {
                Sample s = Sample.parse(line);
                if (s != null && s.time() >= oldest) samples.addLast(s);
            }
            // Written again without what's too old.
            StringBuilder out = new StringBuilder();
            for (Sample s : samples) out.append(s.tsv()).append('\n');
            Files.writeString(file, out.toString(), StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            // a new history, then
        }
    }

    public synchronized void add(Sample s) {
        samples.addLast(s);
        long oldest = s.time() - KEEP_MS;
        while (!samples.isEmpty() && samples.peekFirst().time() < oldest) samples.pollFirst();
        try {
            Files.createDirectories(file.getParent());
            Files.writeString(file, s.tsv() + "\n", StandardCharsets.UTF_8, StandardOpenOption.CREATE,
                StandardOpenOption.APPEND);
        } catch (IOException ignored) {
            // kept in memory
        }
    }

    public synchronized List<Sample> since(long time) {
        List<Sample> out = new ArrayList<>();
        for (Sample s : samples) if (s.time() >= time) out.add(s);
        return out;
    }

    public synchronized Sample latest() {
        return samples.peekLast();
    }

    /** Reads the answer to "neoforge tps": one line per world, and "Overall" last. */
    public static List<Tick> parseTps(String answer) {
        List<Tick> out = new ArrayList<>();
        for (String line : answer.split("\\R")) {
            Matcher m = TPS.matcher(line.strip());
            if (!m.matches()) continue;
            try {
                out.add(new Tick(m.group(1).strip(), Double.parseDouble(m.group(2).replace(',', '.')),
                    Double.parseDouble(m.group(3).replace(',', '.'))));
            } catch (NumberFormatException ignored) {
                // skipped
            }
        }
        return out;
    }

    static Map<String, Object> json(Sample s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("time", s.time());
        m.put("players", s.players());
        m.put("tps", s.tps());
        m.put("mspt", s.mspt());
        m.put("memory", s.memory());
        m.put("cpu", s.cpu());
        return m;
    }
}
