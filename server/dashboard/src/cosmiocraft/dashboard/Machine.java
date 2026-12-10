package cosmiocraft.dashboard;

import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.FileStore;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The machine and the server's process: memory, processor, disk. On Linux the server's process is the Java program
 * whose working folder is the server folder, as the updater finds it; elsewhere, the Java program that was started
 * with the server's user_jvm_args.txt.
 */
public final class Machine {
    /** Whether the dashboard runs on Windows: the commands it names and runs differ there. */
    public static final boolean WINDOWS = System.getProperty("os.name").toLowerCase(Locale.ROOT).startsWith("windows");

    private static final Pattern XMX = Pattern.compile("-Xmx(\\d+)([kKmMgGtT]?)");

    private final Path server;
    private long lastCpuTicks = -1;
    private long lastCpuAt;
    private long lastPid = -1;

    public Machine(Path server) {
        Path real;
        try {
            real = server.toRealPath();
        } catch (IOException e) {
            real = server;
        }
        this.server = real;
    }

    /** The server's Java process, if it's running. */
    public Optional<ProcessHandle> serverProcess() {
        Path proc = Path.of("/proc");
        if (Files.isDirectory(proc.resolve("self"))) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(proc)) {
                for (Path p : dir) {
                    String name = p.getFileName().toString();
                    if (!name.chars().allMatch(Character::isDigit)) continue;
                    long pid = Long.parseLong(name);
                    if (pid == ProcessHandle.current().pid()) continue;
                    try {
                        if (!Files.readSymbolicLink(p.resolve("cwd")).equals(server)) continue;
                        String comm = Files.readString(p.resolve("comm"), StandardCharsets.UTF_8).strip();
                        if (comm.startsWith("java")) return ProcessHandle.of(pid);
                    } catch (IOException | SecurityException ignored) {
                        // someone else's process
                    }
                }
            } catch (IOException ignored) {
                // fall through
            }
            return Optional.empty();
        }
        String folder = server.toString();
        return ProcessHandle.allProcesses().filter(h -> {
            if (h.pid() == ProcessHandle.current().pid()) return false;
            var info = h.info();
            String cmd = info.commandLine().orElse(info.command().orElse(""));
            String args = String.join(" ", info.arguments().orElse(new String[0]));
            String all = (cmd + " " + args).toLowerCase(Locale.ROOT);
            return all.contains("java") && all.contains("user_jvm_args.txt")
                && (all.contains(folder.toLowerCase(Locale.ROOT)) || all.contains("@libraries/net/neoforged"));
        }).findFirst();
    }

    /** The memory the server may use at most, from user_jvm_args.txt, in bytes; 0 when it doesn't say. */
    public long maxHeap() {
        Path args = server.resolve("user_jvm_args.txt");
        if (!Files.isRegularFile(args)) return 0;
        try {
            long found = 0;
            for (String line : Files.readAllLines(args, StandardCharsets.UTF_8)) {
                if (line.strip().startsWith("#")) continue;
                Matcher m = XMX.matcher(line);
                while (m.find()) {
                    long n = Long.parseLong(m.group(1));
                    found = switch (m.group(2).toLowerCase(Locale.ROOT)) {
                        case "k" -> n << 10;
                        case "m" -> n << 20;
                        case "g" -> n << 30;
                        case "t" -> n << 40;
                        default -> n;
                    };
                }
            }
            return found;
        } catch (IOException | NumberFormatException e) {
            return 0;
        }
    }

    /** How much memory the server's process takes from the machine (Linux), in bytes. */
    public long serverMemory(long pid) {
        try {
            for (String line : Files.readAllLines(Path.of("/proc", Long.toString(pid), "status"))) {
                if (line.startsWith("VmRSS:")) {
                    return Long.parseLong(line.replaceAll("[^0-9]", "")) * 1024;
                }
            }
        } catch (IOException | NumberFormatException ignored) {
            // not Linux
        }
        return 0;
    }

    /** The server's share of the whole machine's processor since the last call, 0 to 1 (Linux), or -1. */
    public synchronized double serverCpu(long pid) {
        try {
            String stat = Files.readString(Path.of("/proc", Long.toString(pid), "stat"));
            String[] f = stat.substring(stat.lastIndexOf(')') + 2).split(" ");
            long ticks = Long.parseLong(f[11]) + Long.parseLong(f[12]);
            long now = System.nanoTime();
            double share = -1;
            if (pid == lastPid && lastCpuTicks >= 0 && now > lastCpuAt) {
                double seconds = (ticks - lastCpuTicks) / 100.0;
                double elapsed = (now - lastCpuAt) / 1e9;
                share = Math.max(0, Math.min(1, seconds / elapsed / Runtime.getRuntime().availableProcessors()));
            }
            lastPid = pid;
            lastCpuTicks = ticks;
            lastCpuAt = now;
            return share;
        } catch (IOException | RuntimeException e) {
            return -1;
        }
    }

    /** MemAvailable from /proc/meminfo, in bytes; -1 without it (not Linux, or a kernel older than 3.14). */
    static long memAvailable(Path meminfo) {
        try {
            for (String line : Files.readAllLines(meminfo, StandardCharsets.US_ASCII)) {
                if (line.startsWith("MemAvailable:")) {
                    return Long.parseLong(line.substring(13).replace("kB", "").strip()) * 1024;
                }
            }
        } catch (IOException | NumberFormatException ignored) {
            // not Linux
        }
        return -1;
    }

    public Map<String, Object> snapshot() {
        Map<String, Object> m = new LinkedHashMap<>();
        var os = ManagementFactory.getOperatingSystemMXBean();
        if (os instanceof com.sun.management.OperatingSystemMXBean sun) {
            m.put("memoryTotal", sun.getTotalMemorySize());
            // On Linux, free memory leaves out the file cache the system hands back when asked: MemAvailable counts it.
            long available = memAvailable(Path.of("/proc/meminfo"));
            m.put("memoryFree", available >= 0 ? available : sun.getFreeMemorySize());
            m.put("cpu", sun.getCpuLoad());
        }
        m.put("cores", Runtime.getRuntime().availableProcessors());
        m.put("system", System.getProperty("os.name") + " " + System.getProperty("os.version"));
        try {
            FileStore store = Files.getFileStore(server);
            m.put("diskTotal", store.getTotalSpace());
            m.put("diskFree", store.getUsableSpace());
        } catch (IOException ignored) {
            // unknown
        }
        Optional<ProcessHandle> process = serverProcess();
        if (process.isPresent()) {
            long pid = process.get().pid();
            long rss = serverMemory(pid);
            if (rss > 0) m.put("serverMemory", rss);
            process.get().info().startInstant().ifPresent(t -> m.put("serverStarted", t.toEpochMilli()));
        }
        long heap = maxHeap();
        if (heap > 0) m.put("serverMaxHeap", heap);
        return m;
    }
}
