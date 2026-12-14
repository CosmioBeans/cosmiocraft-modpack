package io.github.cosmiobeans.cosmiocraft_server.control;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * When to show the restart countdown titles: 10, 5 and 1 minutes before the restart the dashboard planned. Each
 * mark shows once per planned time, and only within a minute of its moment, so a restart planned late skips the
 * marks already past. The mod never restarts the server itself.
 */
public final class Countdown {
    public static final List<Integer> MINUTES = List.of(10, 5, 1);

    private Long restartAt;
    private final Set<Integer> shown = new HashSet<>();

    /** The mark due now, in minutes, or null. */
    public Integer due(Long plannedRestart, long nowSeconds) {
        if (plannedRestart == null) {
            restartAt = null;
            shown.clear();
            return null;
        }
        if (!plannedRestart.equals(restartAt)) {
            restartAt = plannedRestart;
            shown.clear();
        }
        for (int minutes : MINUTES) {
            long start = plannedRestart - minutes * 60L;
            if (nowSeconds >= start && nowSeconds < start + 60 && shown.add(minutes)) {
                return minutes;
            }
        }
        return null;
    }
}
