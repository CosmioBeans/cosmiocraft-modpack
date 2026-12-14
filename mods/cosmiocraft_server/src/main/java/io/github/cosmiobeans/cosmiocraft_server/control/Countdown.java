package io.github.cosmiobeans.cosmiocraft_server.control;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * When to warn the players before a stop or restart ({@link ControlFile#target}). The marks are 10 and 5 minutes,
 * 1 minute, 30 and 10 seconds before. Each shows once per stop or restart, within its own stretch of time (down to the
 * next mark), since control.json is read only every five seconds. A stop or restart first seen less than ten minutes
 * ahead, between marks, is shown at once with the time left. When it leaves control.json before its time, after the
 * players were told of it, the call-off is shown. The mod never stops or restarts the server itself.
 */
public final class Countdown {
    /** Seconds before the stop or restart. */
    public static final List<Integer> MARKS = List.of(600, 300, 60, 30, 10);
    /**
     * A planned restart and the warning that begins it are a few seconds apart (the dashboard checks the plan every
     * five seconds): times this close are the same restart, so no mark shows twice.
     */
    static final long SAME_SECONDS = 30;

    /** A stop or restart: kind "stop" or "restart", at in epoch seconds. */
    public record Target(String kind, long at) {
    }

    /** What to tell the players: the time left in seconds, or that the stop or restart was called off. */
    public record Notice(String kind, long seconds, boolean calledOff) {
        /** A notice the logbook records: those a minute or more ahead. */
        public boolean minutes() {
            return !calledOff && seconds >= 55;
        }

        /** The time left in whole minutes, as the texts say it. */
        public long roundedMinutes() {
            return Math.max(1, Math.round(seconds / 60.0));
        }
    }

    private Target current;
    private final Set<Integer> shown = new HashSet<>();
    private boolean fresh;
    private boolean told;

    /** The notice due now, or null. */
    public Notice due(Target target, long nowSeconds) {
        if (target == null) {
            Target was = current;
            boolean calledOff = was != null && told && nowSeconds < was.at() - 2;
            reset();
            return calledOff ? new Notice(was.kind(), 0, true) : null;
        }
        if (current == null || !current.kind().equals(target.kind())
                || Math.abs(current.at() - target.at()) > SAME_SECONDS) {
            reset();
            fresh = true;
        }
        current = target;
        long left = target.at() - nowSeconds;
        if (left <= 0) {
            return null;
        }
        for (int i = 0; i < MARKS.size(); i++) {
            int mark = MARKS.get(i);
            int next = i + 1 < MARKS.size() ? MARKS.get(i + 1) : 0;
            if (left <= mark && left > Math.max(next, mark - 60) && shown.add(mark)) {
                fresh = false;
                told = true;
                // Seen at the mark's moment, give the mark itself rather than a second or two less.
                return new Notice(target.kind(), mark - left <= 5 ? mark : left, false);
            }
        }
        if (fresh) {
            fresh = false;
            if (left <= MARKS.get(0) && left > MARKS.get(MARKS.size() - 1)) {
                told = true;
                return new Notice(target.kind(), left, false);
            }
        }
        return null;
    }

    private void reset() {
        current = null;
        shown.clear();
        fresh = false;
        told = false;
    }
}
