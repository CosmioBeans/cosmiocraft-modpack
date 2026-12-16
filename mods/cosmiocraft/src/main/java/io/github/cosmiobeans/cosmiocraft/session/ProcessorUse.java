package io.github.cosmiobeans.cosmiocraft.session;

/**
 * A share of all processors, 0 to 100, from times that only ever grow: the processor time something has used, and the
 * time that could have been used. Each call gives the share since the one before. Java has calls that answer this
 * themselves, but its {@code getProcessCpuLoad} takes about 30 ms on Windows, longer than a frame.
 */
public final class ProcessorUse {
    private long lastUsed = -1;
    private long lastPossible;

    /** The share since the last call; -1 at the first one, and when {@code used} is unknown (negative). */
    public double percent(long used, long possible) {
        long before = lastUsed;
        long span = possible - lastPossible;
        lastUsed = used;
        lastPossible = possible;
        if (used < 0 || before < 0 || span <= 0) {
            return -1;
        }
        return Math.clamp((used - before) * 100.0 / span, 0.0, 100.0);
    }
}
