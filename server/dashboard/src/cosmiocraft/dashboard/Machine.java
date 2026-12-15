package cosmiocraft.dashboard;

import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.AccessDeniedException;
import java.nio.file.DirectoryStream;
import java.nio.file.FileStore;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.OpenOption;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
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

    /** Opens a file only while no program writes it (Windows; the JDK's own option, so it is asked for by name). */
    private static final OpenOption ALONE = alone();
    /** Writes a line for each Java program: its process id, a space and its command line. */
    private static final String JAVA_PROGRAMS = "$ProgressPreference = 'SilentlyContinue'; "
        + "Get-CimInstance Win32_Process -Filter \"Name='java.exe' or Name='javaw.exe'\" | "
        + "ForEach-Object { \"$($_.ProcessId) $($_.CommandLine)\" }";
    /** How long after asking Windows for the server's process, without finding it, until the next time. */
    private static final long LOOK_AGAIN_NS = 30_000_000_000L;

    private final Path server;
    /** The server's process on Windows, once found; and when it was last looked for. */
    private ProcessHandle found;
    private long lookedAt;
    private double lastCpuSeconds;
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
        if (WINDOWS) return windowsProcess();
        String folder = server.toString();
        return ProcessHandle.allProcesses().filter(h -> {
            if (h.pid() == ProcessHandle.current().pid()) return false;
            var info = h.info();
            String cmd = info.commandLine().orElse(info.command().orElse(""));
            String args = String.join(" ", info.arguments().orElse(new String[0]));
            return startsServer(cmd + " " + args, folder);
        }).findFirst();
    }

    /** Whether the server's program is there, answering or not: one that is still starting or stopping counts. */
    public boolean serverUp() {
        return WINDOWS ? logInUse(server) : serverProcess().isPresent();
    }

    /** Whether a command line starts a NeoForge server, in this folder or in one it doesn't name. */
    private static boolean startsServer(String command, String folder) {
        String all = command.toLowerCase(Locale.ROOT);
        return all.contains("java") && all.contains("user_jvm_args.txt")
            && (all.contains(folder.toLowerCase(Locale.ROOT)) || all.contains("@libraries/net/neoforged"));
    }

    private static OpenOption alone() {
        if (!WINDOWS) return null;
        try {
            return (OpenOption) Class.forName("com.sun.nio.file.ExtendedOpenOption").getField("NOSHARE_WRITE").get(null);
        } catch (ReflectiveOperationException e) {
            return null;
        }
    }

    /**
     * Whether a program has the server's log open for writing (Windows). The game opens it in its first second and
     * keeps it until it exits, so this tells a server that starts, runs or stops from one that isn't there. Windows
     * refuses to open a file without sharing it for writing while another program writes it.
     */
    static boolean logInUse(Path server) {
        Path log = server.resolve("logs").resolve("latest.log");
        if (!Files.isRegularFile(log)) return false;
        if (ALONE == null) return false;
        try {
            FileChannel.open(log, StandardOpenOption.READ, ALONE).close();
            return false;
        } catch (AccessDeniedException | NoSuchFileException e) {
            return false;
        } catch (IOException e) {
            return true;
        }
    }

    /**
     * The server's process on Windows, where Java can't read another program's arguments: Windows is asked for the
     * command lines of the Java programs once, and the one found is kept while it lives. With several servers whose
     * command lines name no folder, none: which one is this folder's isn't known.
     */
    private synchronized Optional<ProcessHandle> windowsProcess() {
        if (found != null && found.isAlive()) return Optional.of(found);
        found = null;
        long now = System.nanoTime();
        if (!logInUse(server) || (lookedAt != 0 && now - lookedAt < LOOK_AGAIN_NS)) return Optional.empty();
        lookedAt = now;
        // Encoded, so that the quotes reach PowerShell whole.
        Control.Result r = Control.run(List.of("powershell", "-NoProfile", "-NonInteractive", "-EncodedCommand",
            Base64.getEncoder().encodeToString(JAVA_PROGRAMS.getBytes(StandardCharsets.UTF_16LE))), 20);
        if (r.code() != 0) return Optional.empty();
        List<Long> named = new ArrayList<>();
        List<Long> others = new ArrayList<>();
        String folder = server.toString();
        for (String line : r.output().split("\\R")) {
            int space = line.indexOf(' ');
            if (space < 1 || !startsServer(line, folder)) continue;
            try {
                long pid = Long.parseLong(line.substring(0, space));
                (line.toLowerCase(Locale.ROOT).contains(folder.toLowerCase(Locale.ROOT)) ? named : others).add(pid);
            } catch (NumberFormatException ignored) {
                // not one of the lines asked for
            }
        }
        List<Long> one = named.isEmpty() ? others : named;
        if (one.size() != 1) return Optional.empty();
        found = ProcessHandle.of(one.get(0)).orElse(null);
        return Optional.ofNullable(found);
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

    /** How much memory a process takes from the machine, in bytes; 0 when it isn't known. */
    public long serverMemory(long pid) {
        String id = Long.toString(pid);
        Path status = Path.of("/proc", id, "status");
        if (Files.isRegularFile(status)) {
            try {
                for (String line : Files.readAllLines(status)) if (line.startsWith("VmRSS:")) return digits(line) * 1024;
            } catch (IOException ignored) {
                // it has just exited
            }
            return 0;
        }
        Control.Result r = WINDOWS
            ? Control.run(List.of("tasklist", "/FI", "PID eq " + id, "/FO", "CSV", "/NH"), 10)
            : Control.run(List.of("ps", "-o", "rss=", "-p", id), 10);
        if (r.code() != 0) return 0;
        return (WINDOWS ? tasklistMemory(r.output(), id) : digits(r.output())) * 1024;
    }

    /** The memory in KB of tasklist's CSV line for a process: "java.exe","14220","Console","1","1,234,567 K"; or 0. */
    static long tasklistMemory(String csv, String pid) {
        for (String line : csv.split("\\R")) {
            String[] fields = line.strip().split("\",\"");
            if (fields.length >= 5 && fields[1].equals(pid)) return digits(fields[fields.length - 1]);
        }
        return 0;
    }

    private static long digits(String text) {
        String only = text.replaceAll("[^0-9]", "");
        return only.isEmpty() || only.length() > 15 ? 0 : Long.parseLong(only);
    }

    /** A process's share of the whole machine's processor since the last call, 0 to 1, or -1 when it isn't known. */
    public synchronized double serverCpu(long pid) {
        Optional<Duration> used = ProcessHandle.of(pid).flatMap(h -> h.info().totalCpuDuration());
        if (used.isEmpty()) return -1;
        double seconds = used.get().toNanos() / 1e9;
        long now = System.nanoTime();
        double share = -1;
        if (pid == lastPid && now > lastCpuAt) {
            double elapsed = (now - lastCpuAt) / 1e9;
            share = Math.max(0, Math.min(1, (seconds - lastCpuSeconds) / elapsed / Runtime.getRuntime().availableProcessors()));
        }
        lastPid = pid;
        lastCpuSeconds = seconds;
        lastCpuAt = now;
        return share;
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
