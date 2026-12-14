package io.github.cosmiobeans.cosmiocraft_server.health;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Decides when a dimension lags: its mean tick time stays above the threshold for the hold time. Reports the start
 * once, then the end when the mean drops below the threshold again. Server thread only.
 */
public final class LagWatch {
    /** A lag that started ({@code lagging} true) or ended. {@code seconds} counts from the first slow reading. */
    public record Change(String dimension, boolean lagging, double meanMs, double worstMs, long seconds) {
    }

    private static final class State {
        Instant since;
        boolean reported;
        double worst;
    }

    private final Map<String, State> states = new HashMap<>();

    /** Feeds one reading; returns a change when a lag starts or ends, else null. */
    public Change update(String dimension, double meanMs, double worstMs, Instant now, double thresholdMs,
            Duration hold) {
        State state = states.computeIfAbsent(dimension, key -> new State());
        if (meanMs > thresholdMs) {
            if (state.since == null) {
                state.since = now;
                state.worst = 0;
            }
            state.worst = Math.max(state.worst, worstMs);
            long seconds = Duration.between(state.since, now).toSeconds();
            if (!state.reported && Duration.between(state.since, now).compareTo(hold) >= 0) {
                state.reported = true;
                return new Change(dimension, true, meanMs, state.worst, seconds);
            }
            return null;
        }
        Change change = null;
        if (state.reported) {
            change = new Change(dimension, false, meanMs, state.worst, Duration.between(state.since, now).toSeconds());
        }
        state.since = null;
        state.reported = false;
        return change;
    }

    public boolean lagging(String dimension) {
        State state = states.get(dimension);
        return state != null && state.reported;
    }
}
