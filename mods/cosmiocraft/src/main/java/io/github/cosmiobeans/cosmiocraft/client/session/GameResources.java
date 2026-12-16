package io.github.cosmiobeans.cosmiocraft.client.session;

import com.sun.jna.platform.win32.Kernel32;
import com.sun.jna.platform.win32.WinBase;
import io.github.cosmiobeans.cosmiocraft.session.ProcessorUse;
import java.io.IOException;
import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * The figures of the computer and of Java that the session files use. Most are read on the render thread, so each takes
 * well under a millisecond: on Windows that rules out Java's {@code getProcessCpuLoad}, which takes about 30 ms.
 */
final class GameResources {
    private static final double MB = 1024.0 * 1024.0;
    private static final String SYSTEM = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
    private static final boolean WINDOWS = SYSTEM.startsWith("windows");
    private static final boolean LINUX = SYSTEM.startsWith("linux");
    private static final Path MEMINFO = Path.of("/proc/meminfo");
    private static final List<GarbageCollectorMXBean> COLLECTORS = ManagementFactory.getGarbageCollectorMXBeans();
    private static final com.sun.management.OperatingSystemMXBean COMPUTER =
            ManagementFactory.getOperatingSystemMXBean() instanceof com.sun.management.OperatingSystemMXBean bean ? bean : null;

    /** The collectors that clean all of the heap at once, with the game stopped for all of it. */
    private static final Set<String> FULL = Set.of("G1 Old Generation", "PS MarkSweep", "MarkSweepCompact");
    private static final ProcessorUse GAME = new ProcessorUse();
    private static final ProcessorUse ALL_PROGRAMS = new ProcessorUse();

    private GameResources() {
    }

    /** Time the game stood still for garbage collection since it started, in ms. ZGC's cycles run beside the game. */
    static long collectionMs() {
        long ms = 0;
        for (GarbageCollectorMXBean collector : COLLECTORS) {
            if (!collector.getName().endsWith(" Cycles")) {
                ms += Math.max(0, collector.getCollectionTime());
            }
        }
        return ms;
    }

    static long collections() {
        long count = 0;
        for (GarbageCollectorMXBean collector : COLLECTORS) {
            if (!collector.getName().endsWith(" Cycles")) {
                count += Math.max(0, collector.getCollectionCount());
            }
        }
        return count;
    }

    /** The full collections since the game started: the heap was too full for the short ones. */
    static long fullCollections() {
        long count = 0;
        for (GarbageCollectorMXBean collector : COLLECTORS) {
            if (FULL.contains(collector.getName())) {
                count += Math.max(0, collector.getCollectionCount());
            }
        }
        return count;
    }

    /**
     * The memory programs can still get, in MB; -1 when unknown. Java counts the file cache as used on Linux and macOS:
     * Linux says itself what is available, macOS has no such figure here.
     */
    static double freeMemoryMb() {
        if (WINDOWS && COMPUTER != null) {
            return COMPUTER.getFreeMemorySize() / MB;
        }
        if (LINUX) {
            try {
                for (String line : Files.readAllLines(MEMINFO)) {
                    if (line.startsWith("MemAvailable:")) {
                        return Long.parseLong(line.replaceAll("[^0-9]", "")) / 1024.0;
                    }
                }
            } catch (IOException | NumberFormatException e) {
                return -1;
            }
        }
        return -1;
    }

    static double totalMemoryMb() {
        return COMPUTER == null ? -1 : COMPUTER.getTotalMemorySize() / MB;
    }

    /** The memory the whole game has asked the system for, beyond the Java heap too; -1 when unknown. */
    static double processMemoryMb() {
        long bytes = COMPUTER == null || !WINDOWS ? -1 : COMPUTER.getCommittedVirtualMemorySize();
        return bytes < 0 ? -1 : bytes / MB;
    }

    /** The game's share of all processors since the last call, 0 to 100; -1 when unknown. Render thread only. */
    static double processCpuPercent() {
        return GAME.percent(COMPUTER == null ? -1 : COMPUTER.getProcessCpuTime(),
                System.nanoTime() * Runtime.getRuntime().availableProcessors());
    }

    /**
     * All programs' share of all processors since the last call, 0 to 100; -1 when unknown. Windows is asked for its
     * own totals: Java reads them from the performance counters, which don't answer on every computer.
     */
    static synchronized double computerCpuPercent() {
        if (WINDOWS) {
            WinBase.FILETIME idle = new WinBase.FILETIME();
            // Windows counts the idle time as part of the kernel's.
            WinBase.FILETIME kernel = new WinBase.FILETIME();
            WinBase.FILETIME user = new WinBase.FILETIME();
            boolean known = Kernel32.INSTANCE.GetSystemTimes(idle, kernel, user);
            long possible = ticks(kernel) + ticks(user);
            return ALL_PROGRAMS.percent(known ? possible - ticks(idle) : -1, possible);
        }
        double load = COMPUTER == null ? -1 : COMPUTER.getCpuLoad();
        return load < 0 ? -1 : load * 100;
    }

    private static long ticks(WinBase.FILETIME time) {
        return time.toDWordLong().longValue();
    }
}
