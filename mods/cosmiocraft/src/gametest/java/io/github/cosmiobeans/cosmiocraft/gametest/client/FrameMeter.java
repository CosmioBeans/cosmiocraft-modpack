package io.github.cosmiobeans.cosmiocraft.gametest.client;

import com.mojang.logging.LogUtils;
import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;
import java.util.Arrays;
import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.client.server.IntegratedServer;
import net.neoforged.neoforge.client.event.RenderFrameEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * Development only: the frame times of a stretch of play, for the dev steps' {@code frames} step. It counts every
 * frame, focused or not (the session recorder counts only focused frames), so a run behind other windows can be
 * measured once Dynamic FPS leaves unfocused windows alone. One line in the log per stretch: frame rate, frame time
 * percentiles, long frames, garbage collection, memory, and, in single player, the built-in server's tick time.
 */
final class FrameMeter {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final long SECOND = 1_000_000_000L;
    private final long[] frames = new long[1 << 18];
    private int count;
    private long last;
    private long end;
    private String label;
    private long gcCount;
    private long gcMillis;

    FrameMeter() {
        NeoForge.EVENT_BUS.addListener(this::onFrame);
    }

    private void onFrame(RenderFrameEvent.Post event) {
        if (label == null) {
            return;
        }
        long now = System.nanoTime();
        if (last != 0 && count < frames.length) {
            frames[count++] = now - last;
        }
        last = now;
    }

    /** Starts a stretch called {@code name} on the first call; true, once logged, after {@code seconds}. */
    boolean measure(Minecraft minecraft, String name, int seconds, long now) {
        if (label == null) {
            begin(name, now + seconds * SECOND);
            return false;
        }
        if (now < end) {
            return false;
        }
        end(minecraft);
        return true;
    }

    /** Starts a stretch called {@code name} that lasts until {@link #end}, while other steps play. */
    void begin(String name) {
        begin(name, Long.MAX_VALUE);
    }

    private void begin(String name, long until) {
        label = name;
        count = 0;
        last = 0;
        end = until;
        long[] gc = gcTotals();
        gcCount = gc[0];
        gcMillis = gc[1];
    }

    /** Logs the stretch that is going on, if any, and stops it. */
    void end(Minecraft minecraft) {
        if (label == null) {
            return;
        }
        long[] gc = gcTotals();
        log(minecraft, gc[0] - gcCount, gc[1] - gcMillis);
        label = null;
    }

    private void log(Minecraft minecraft, long collections, long collectionMillis) {
        long[] sorted = Arrays.copyOf(frames, count);
        Arrays.sort(sorted);
        long total = 0;
        int longFrames = 0;
        int slowFrames = 0;
        for (long frame : sorted) {
            total += frame;
            if (frame > 50_000_000L) {
                longFrames++;
            }
            if (frame > 25_000_000L) {
                slowFrames++;
            }
        }
        // The average frame rate of the slowest 1% of frames, as benchmarks report it.
        int slowest = Math.max(1, count / 100);
        long slowTotal = 0;
        for (int i = count - slowest; i < count; i++) {
            slowTotal += sorted[Math.max(0, i)];
        }
        Runtime runtime = Runtime.getRuntime();
        long usedMb = (runtime.totalMemory() - runtime.freeMemory()) >> 20;
        IntegratedServer server = minecraft.getSingleplayerServer();
        String tick = server == null ? "-" : ms(server.getAverageTickTimeNanos());
        int entities = minecraft.level == null ? 0 : minecraft.level.getEntityCount();
        LOGGER.info(String.format(Locale.ROOT, "DevSteps: frames %s: %d frames, %.1f fps, 1%% low %.1f fps, "
                + "p50 %s ms, p99 %s ms, max %s ms, %d over 25 ms, %d over 50 ms; GC %d in %d ms; memory %d of %d MB; "
                + "server tick %s ms; %d entities shown", label, count,
                count == 0 ? 0.0 : count * (double) SECOND / total,
                slowTotal == 0 ? 0.0 : slowest * (double) SECOND / slowTotal,
                ms(at(sorted, 0.50)), ms(at(sorted, 0.99)), ms(count == 0 ? 0 : sorted[count - 1]), slowFrames, longFrames,
                collections, collectionMillis, usedMb, runtime.maxMemory() >> 20, tick, entities));
    }

    private static long at(long[] sorted, double share) {
        return sorted.length == 0 ? 0 : sorted[Math.min(sorted.length - 1, (int) (sorted.length * share))];
    }

    private static String ms(long nanos) {
        return String.format(Locale.ROOT, "%.1f", nanos / 1_000_000.0);
    }

    private static long[] gcTotals() {
        long collections = 0;
        long millis = 0;
        for (GarbageCollectorMXBean bean : ManagementFactory.getGarbageCollectorMXBeans()) {
            collections += Math.max(0, bean.getCollectionCount());
            millis += Math.max(0, bean.getCollectionTime());
        }
        return new long[] {collections, millis};
    }
}
