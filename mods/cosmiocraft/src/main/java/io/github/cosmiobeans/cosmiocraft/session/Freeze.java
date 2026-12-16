package io.github.cosmiobeans.cosmiocraft.session;

import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * One frame that took {@link #THRESHOLD_MS} or longer while a world showed and the window had the focus, with what was
 * measured while it lasted. {@link #cause()} turns the figures into one word; docs/session-files.md describes both.
 *
 * @param time           when the frame started
 * @param ms             how long it took
 * @param gcMs           garbage collection in that time
 * @param renderCpuMs    processor time the render thread used in it; -1 when Java can't say
 * @param stoppedMs      how long the mod's own watching thread stood still too: then all of the game was stopped
 * @param memoryFreeMb   the computer's free memory at the lowest; -1 when unknown
 * @param memoryTotalMb  the computer's memory; -1 when unknown
 * @param screen         the open screen's class, or null without one
 * @param loading        {@link #JOIN}, {@link #DIMENSION}, {@link #RESOURCES}, or null
 * @param where          what the render thread was doing
 */
public record Freeze(ZonedDateTime time, double ms, double gcMs, double renderCpuMs, double stoppedMs,
        double memoryFreeMb, double memoryTotalMb, String dimension, String screen, String loading,
        StackSamples.Result where) {
    /** A frame this long is a freeze: a quarter of a second without a new picture. */
    public static final double THRESHOLD_MS = 250;

    /** The world showed less than {@link #LOADING_SECONDS} ago. */
    public static final String JOIN = "join";
    /** The dimension changed less than {@link #LOADING_SECONDS} ago. */
    public static final String DIMENSION = "dimension";
    /** The game reloaded its resource packs. */
    public static final String RESOURCES = "resources";
    public static final int LOADING_SECONDS = 30;

    private static final double MEMORY_SHORT_MB = 0.7 * 1024;
    private static final double MEMORY_SHORT_SHARE = 0.06;

    /** Less than 0.7 GB, or 6% of the computer's memory, was free: the limit the CosmioCraft app uses too. */
    public boolean memoryShort() {
        return memoryFreeMb >= 0 && memoryFreeMb < Math.max(MEMORY_SHORT_MB, memoryTotalMb * MEMORY_SHORT_SHARE);
    }

    /**
     * The likely cause.
     * <ul>
     * <li>{@code "memory"}: the computer was out of free memory and the game stood still.</li>
     * <li>{@code "paused"}: all of the game stood still for another reason, such as a sleeping computer.</li>
     * <li>{@code "garbage collection"}: Java cleaned its memory for at least half of the time.</li>
     * <li>{@code "window"}: the system held the window, as while it is dragged.</li>
     * <li>{@code "graphics driver"}: the render thread was in the graphics driver.</li>
     * <li>{@code "waiting"}: the render thread waited for something else, such as the disk or another thread.</li>
     * <li>{@code "loading"}: it worked, right after a join or a dimension change or during a resource reload.</li>
     * <li>{@code "game"}: it worked.</li>
     * </ul>
     */
    public String cause() {
        boolean collecting = gcMs >= ms * 0.5;
        boolean stopped = stoppedMs >= ms * 0.6;
        boolean waited = renderCpuMs >= 0 && renderCpuMs < ms * 0.3;
        if (memoryShort() && ms >= 1000 && (stopped || collecting || waited)) {
            return "memory";
        }
        if (collecting) {
            return "garbage collection";
        }
        if (stopped) {
            return "paused";
        }
        if (where.window()) {
            return "window";
        }
        if (where.driver()) {
            return "graphics driver";
        }
        if (waited) {
            return "waiting";
        }
        return loading != null ? "loading" : "game";
    }

    /** How many freezes had one cause, and how long they took together. */
    public record Total(int count, double seconds) {
        private static Total add(Total one, Total other) {
            return new Total(one.count + other.count, one.seconds + other.seconds);
        }
    }

    /** The freezes of a session: how many, how long together, by cause, and the longest ones. */
    public static final class Log {
        /** At most this many are listed, the longest. */
        public static final int LISTED = 20;
        private final List<Freeze> longest = new ArrayList<>();
        private final Map<String, Total> causes = new LinkedHashMap<>();
        private int count;
        private double totalMs;

        public void add(Freeze freeze) {
            count++;
            totalMs += freeze.ms();
            causes.merge(freeze.cause(), new Total(1, freeze.ms() / 1000), Total::add);
            longest.add(freeze);
            if (longest.size() > LISTED) {
                Freeze shortest = longest.getFirst();
                for (Freeze candidate : longest) {
                    if (candidate.ms() < shortest.ms()) {
                        shortest = candidate;
                    }
                }
                longest.remove(shortest);
            }
        }

        public int count() {
            return count;
        }

        public double seconds() {
            return totalMs / 1000;
        }

        /** All of the freezes by cause, in the order the causes first came. */
        public Map<String, Total> causes() {
            return Collections.unmodifiableMap(causes);
        }

        /** The longest freezes, in the order they happened. */
        public List<Freeze> longest() {
            return List.copyOf(longest);
        }
    }
}
