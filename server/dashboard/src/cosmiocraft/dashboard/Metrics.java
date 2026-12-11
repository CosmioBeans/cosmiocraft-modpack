package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Once a minute while the server runs: how many are playing, the game's ticks per second and milliseconds per tick
 * overall and in each dimension (from NeoForge's "neoforge tps"), and the memory and processor its process takes. A
 * week of it is kept, in cosmiocraft/dashboard/metrics.tsv, so the history survives a restart of the dashboard.
 *
 * <p>The file's first line names its format. Format 2 (this one) has a seventh field, the tick time of each dimension;
 * a file from before, with six fields a line and no first line, still loads, and is written again as format 2.
 */
public final class Metrics {
    private static final long KEEP_MS = 7L * 24 * 3_600_000;
    static final String HEADER = "#metrics 2";
    private static final Pattern TPS = Pattern.compile("^(.*): ([\\d.,]+) TPS \\(([\\d.,]+) ms/tick\\)$");
    /** How far from a lag entry a sample may be to say which dimension took the time. */
    static final long NEAR_MS = 90_000;

    /**
     * One sample: -1 means not known. dims and dimMspt: the dimensions (their ids, or the server's name for one whose id
     * isn't known) and the milliseconds each one's tick took; empty in a sample from before format 2.
     */
    public record Sample(long time, int players, double tps, double mspt, long memory, double cpu, String[] dims,
                         double[] dimMspt) {
        public Sample(long time, int players, double tps, double mspt, long memory, double cpu) {
            this(time, players, tps, mspt, memory, cpu, new String[0], new double[0]);
        }

        /** The tick time of one dimension, or -1. */
        public double dim(String key) {
            for (int i = 0; i < dims.length; i++) if (dims[i].equals(key)) return dimMspt[i];
            return -1;
        }

        String tsv() {
            StringBuilder d = new StringBuilder();
            for (int i = 0; i < dims.length; i++) {
                if (i > 0) d.append(' ');
                d.append(escape(dims[i])).append('=').append(dimMspt[i]);
            }
            return time + "\t" + players + "\t" + tps + "\t" + mspt + "\t" + memory + "\t" + cpu + "\t" + d;
        }

        static Sample parse(String line) {
            if (line.startsWith("#")) return null;
            String[] f = line.split("\t", -1);
            if (f.length != 6 && f.length != 7) return null;
            try {
                List<String> dims = new ArrayList<>();
                List<Double> values = new ArrayList<>();
                if (f.length == 7 && !f[6].isEmpty()) {
                    for (String pair : f[6].split(" ")) {
                        int eq = pair.lastIndexOf('=');
                        if (eq <= 0) continue;
                        dims.add(unescape(pair.substring(0, eq)));
                        values.add(Double.parseDouble(pair.substring(eq + 1)));
                    }
                }
                double[] v = new double[values.size()];
                for (int i = 0; i < v.length; i++) v[i] = values.get(i);
                return new Sample(Long.parseLong(f[0]), Integer.parseInt(f[1]), Double.parseDouble(f[2]),
                    Double.parseDouble(f[3]), Long.parseLong(f[4]), Double.parseDouble(f[5]), dims.toArray(new String[0]), v);
            } catch (NumberFormatException e) {
                return null;
            }
        }
    }

    /** One line of "neoforge tps": the dimension as the server names it, or "Overall". */
    public record Tick(String where, double tps, double mspt) {}

    private final Path file;
    private final ArrayDeque<Sample> samples = new ArrayDeque<>();
    /** Arrays of dimension names already in use: most samples name the same dimensions, and share one array. */
    private final Map<List<String>, String[]> shared = new HashMap<>();
    private final long createdAt = System.currentTimeMillis();
    private volatile long historyStart;

    public Metrics(Path data) {
        this.file = data.resolve("metrics.tsv");
        load();
    }

    /** Leaves out samples from before this time (see {@link HistoryStart}); 0: none. */
    public void historyStart(long time) {
        historyStart = time;
    }

    private void load() {
        if (!Files.isRegularFile(file)) return;
        long oldest = System.currentTimeMillis() - KEEP_MS;
        try {
            for (String line : Files.readAllLines(file, StandardCharsets.UTF_8)) {
                Sample s = Sample.parse(line);
                if (s != null && s.time() >= oldest) samples.addLast(share(s));
            }
            // Written again without what's too old, in this format.
            StringBuilder out = new StringBuilder(HEADER).append('\n');
            for (Sample s : samples) out.append(s.tsv()).append('\n');
            Files.writeString(file, out.toString(), StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            // a new history, then
        }
    }

    private Sample share(Sample s) {
        String[] same = shared.computeIfAbsent(List.of(s.dims()), k -> s.dims());
        return same == s.dims() ? s : new Sample(s.time(), s.players(), s.tps(), s.mspt(), s.memory(), s.cpu(), same, s.dimMspt());
    }

    public synchronized void add(Sample s) {
        samples.addLast(share(s));
        long oldest = s.time() - KEEP_MS;
        while (!samples.isEmpty() && samples.peekFirst().time() < oldest) samples.pollFirst();
        try {
            Files.createDirectories(file.getParent());
            String line = s.tsv() + "\n";
            if (!Files.isRegularFile(file) || Files.size(file) == 0) line = HEADER + "\n" + line;
            Files.writeString(file, line, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException ignored) {
            // kept in memory
        }
    }

    /** The samples since a time, and not before the history start. */
    public synchronized List<Sample> since(long time) {
        long from = Math.max(time, historyStart);
        List<Sample> out = new ArrayList<>();
        for (Sample s : samples) if (s.time() >= from) out.add(s);
        return out;
    }

    public synchronized Sample latest() {
        return samples.peekLast();
    }

    /**
     * Since when the measurements reach back: the oldest sample kept, or when this run of the dashboard began when
     * there is none. dimensions: of the samples with tick times by dimension.
     */
    public synchronized long recordedFrom(boolean dimensions) {
        for (Sample s : samples) {
            if (!dimensions || s.dims().length > 0) return Math.min(s.time(), createdAt);
        }
        return createdAt;
    }

    /** The slowest tick time of each dimension in the samples since a time (and the history start). */
    public synchronized Map<String, Double> worst(long time) {
        Map<String, Double> out = new LinkedHashMap<>();
        for (Sample s : since(time)) {
            for (int i = 0; i < s.dims().length; i++) out.merge(s.dims()[i], s.dimMspt()[i], Math::max);
        }
        return out;
    }

    /**
     * The dimension that took most of the tick time around a moment, for a lag entry: from the first sample after it
     * (which covers the ticks it was about), else the last one before, within {@link #NEAR_MS}. Null when no sample is
     * that close, or when no dimension took at least half of the overall tick time.
     */
    public synchronized String costliestAround(long time) {
        Sample after = null;
        Sample before = null;
        for (Sample s : samples) {
            if (s.dims().length == 0) continue;
            if (s.time() >= time) {
                if (s.time() - time <= NEAR_MS) after = s;
                break;
            }
            if (time - s.time() <= NEAR_MS) before = s;
        }
        Sample s = after != null ? after : before;
        if (s == null) return null;
        int top = -1;
        for (int i = 0; i < s.dims().length; i++) if (top < 0 || s.dimMspt()[i] > s.dimMspt()[top]) top = i;
        if (top < 0 || s.dimMspt()[top] <= 0) return null;
        if (s.mspt() > 0 && s.dimMspt()[top] < s.mspt() / 2) return null;
        return s.dims()[top];
    }

    /** Reads the answer to "neoforge tps": one line per dimension, and "Overall" last. */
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

    /** The overall line of a "neoforge tps" answer, or null. */
    public static Tick overall(List<Tick> ticks) {
        for (Tick t : ticks) if (t.where().equalsIgnoreCase("Overall")) return t;
        return null;
    }

    /** A sample of the dimensions' tick times: keys from {@code key} (a line's dimension), the overall line left out. */
    public static Sample sample(long time, int players, List<Tick> ticks, java.util.function.UnaryOperator<String> key,
                                long memory, double cpu) {
        Tick all = overall(ticks);
        List<String> dims = new ArrayList<>();
        List<Double> values = new ArrayList<>();
        for (Tick t : ticks) {
            if (t == all) continue;
            String k = key.apply(t.where());
            if (dims.contains(k)) continue;
            dims.add(k);
            values.add(t.mspt());
        }
        double[] v = new double[values.size()];
        for (int i = 0; i < v.length; i++) v[i] = values.get(i);
        return new Sample(time, players, all == null ? -1 : all.tps(), all == null ? -1 : all.mspt(), memory, cpu,
            dims.toArray(new String[0]), v);
    }

    /** A dimension's key in the file: spaces, = and % (in a name the server gave) as %20, %3D and %25. */
    static String escape(String key) {
        StringBuilder out = new StringBuilder();
        for (char c : key.toCharArray()) {
            if (c == '%' || c == ' ' || c == '=' || c < 0x20) out.append('%').append(String.format("%02X", (int) c));
            else out.append(c);
        }
        return out.toString();
    }

    static String unescape(String key) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < key.length(); i++) {
            char c = key.charAt(i);
            if (c == '%' && i + 2 < key.length()) {
                try {
                    out.append((char) Integer.parseInt(key.substring(i + 1, i + 3), 16));
                    i += 2;
                    continue;
                } catch (NumberFormatException ignored) {
                    // as it is
                }
            }
            out.append(c);
        }
        return out.toString();
    }
}
