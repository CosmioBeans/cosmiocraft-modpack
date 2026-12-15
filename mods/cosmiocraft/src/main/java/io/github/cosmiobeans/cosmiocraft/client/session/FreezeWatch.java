package io.github.cosmiobeans.cosmiocraft.client.session;

import io.github.cosmiobeans.cosmiocraft.session.Freeze;
import io.github.cosmiobeans.cosmiocraft.session.StackSamples;
import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import net.neoforged.fml.ModList;

/**
 * Watches the render thread from a thread of its own, so a long frame can be explained: while a frame lasts, it reads
 * what the render thread is doing, how much processor time it gets and how much memory the computer has left. Its own
 * standstills show that all of the game was stopped. It looks every 50 ms and reads a stack only once a frame is long.
 */
final class FreezeWatch {
    private static final long LOOK_MS = 50;
    /** A frame this old is read: shorter than a freeze, so every freeze has been looked at. */
    private static final long READ_AFTER_NANOS = TimeUnit.MILLISECONDS.toNanos(150);
    /** A look this late is a standstill of this thread. */
    private static final long LATE_NANOS = TimeUnit.MILLISECONDS.toNanos(LOOK_MS + 100);
    /** The first looks read the stack each time, later ones less and less often. */
    private static final int CLOSE_SAMPLES = 20;
    private static final int MOST_SAMPLES = 120;
    private static final Set<String> NOT_MODS = Set.of("minecraft", "neoforge");

    /** What was measured while a frame lasted. */
    record Watched(double gcMs, double renderCpuMs, double stoppedMs, double memoryFreeMb, StackSamples.Result where) {
    }

    /** The thread that draws the frames. The watch is made while mods load, on another thread; the first frame tells. */
    private volatile Thread render;
    private final ThreadMXBean threads = ManagementFactory.getThreadMXBean();
    private final boolean cpuTimes = threads.isThreadCpuTimeSupported() && threads.isThreadCpuTimeEnabled();
    /** When the current frame started; 0 while frames aren't watched. */
    private volatile long frameStart;

    // Guarded by this.
    private long watching;
    private long baseGcMs;
    private long baseCpuNanos = -1;
    private long stoppedNanos;
    private double lowestFreeMb = -1;
    private StackSamples samples;
    private long nextSample;
    private long lastLook = System.nanoTime();

    FreezeWatch() {
        Thread thread = new Thread(this::run, "CosmioCraft freeze watch");
        thread.setDaemon(true);
        thread.setPriority(Thread.MAX_PRIORITY);
        thread.start();
    }

    /** A frame starts now; 0 says that frames aren't watched until the next call. Render thread only. */
    void frame(long now) {
        if (render == null) {
            render = Thread.currentThread();
        }
        frameStart = now;
    }

    /** What was measured during the frame that started at {@code start}; call it before {@link #frame} for the next. */
    synchronized Watched explain(long start) {
        // The watch may not have looked once since the frame started, as after a standstill of the whole game.
        double gcMs = Math.max(0, GameResources.collectionMs() - baseGcMs);
        long cpu = cpuNanos();
        double cpuMs = cpu < 0 || baseCpuNanos < 0 ? -1 : (cpu - baseCpuNanos) / 1e6;
        double free = GameResources.freeMemoryMb();
        if (watching == start) {
            double lowest = lowestFreeMb < 0 ? free : free < 0 ? lowestFreeMb : Math.min(lowestFreeMb, free);
            return new Watched(gcMs, cpuMs, (stoppedNanos + standstill(System.nanoTime())) / 1e6, lowest, samples.result());
        }
        return new Watched(gcMs, cpuMs, standstill(System.nanoTime()) / 1e6, free, StackSamples.Result.NONE);
    }

    /** How long this thread hasn't looked by now, when that is longer than it waits between two looks. */
    private long standstill(long now) {
        long since = now - lastLook;
        return since > LATE_NANOS ? since : 0;
    }

    private void run() {
        while (true) {
            try {
                Thread.sleep(LOOK_MS);
            } catch (InterruptedException e) {
                return;
            }
            look();
        }
    }

    private synchronized void look() {
        long now = System.nanoTime();
        long late = standstill(now);
        lastLook = now;
        long start = frameStart;
        if (start == 0 || now - start < READ_AFTER_NANOS) {
            // Frames come: the figures a freeze is measured from.
            watching = 0;
            baseGcMs = GameResources.collectionMs();
            baseCpuNanos = cpuNanos();
            return;
        }
        if (watching != start) {
            watching = start;
            stoppedNanos = 0;
            lowestFreeMb = -1;
            samples = new StackSamples(FreezeWatch::isMod);
            nextSample = now;
        }
        stoppedNanos += late;
        double free = GameResources.freeMemoryMb();
        if (free >= 0 && (lowestFreeMb < 0 || free < lowestFreeMb)) {
            lowestFreeMb = free;
        }
        if (now >= nextSample && samples.samples() < MOST_SAMPLES) {
            samples.add(render.getStackTrace());
            int taken = samples.samples();
            nextSample = now + TimeUnit.MILLISECONDS.toNanos(taken < CLOSE_SAMPLES ? 0 : taken < CLOSE_SAMPLES * 2 ? 250 : 1000);
        }
    }

    private long cpuNanos() {
        Thread thread = render;
        return cpuTimes && thread != null ? threads.getThreadCpuTime(thread.threadId()) : -1;
    }

    private static boolean isMod(String id) {
        return !NOT_MODS.contains(id) && ModList.get().isLoaded(id);
    }

    /** A freeze of {@code ms} is worth explaining. */
    static boolean isFreeze(double ms) {
        return ms >= Freeze.THRESHOLD_MS;
    }
}
