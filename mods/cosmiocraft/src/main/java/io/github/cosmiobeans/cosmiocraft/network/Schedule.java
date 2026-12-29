package io.github.cosmiobeans.cosmiocraft.network;

import java.util.Map;
import java.util.OptionalLong;
import java.util.function.Supplier;

/**
 * The server's planned restart and its next scheduled backup, which the pause menu of each player's game shows. This
 * mod knows neither: the pack's server tools do, from the dashboard. They hand a way to ask over by NeoForge's
 * messages between mods, under the name {@link #MESSAGE}: a {@link Supplier} of a map from {@link #RESTART_AT} and
 * {@link #BACKUP_AT} to times in epoch seconds, a time that isn't known left out. Nothing but the JDK's own types
 * passes between the two mods, so neither needs the other to build or to run.
 *
 * <p>The times go to the players as seconds from now, so a player's clock that is wrong changes nothing.
 */
public final class Schedule {
    public static final String MESSAGE = "schedule";
    public static final String RESTART_AT = "restart_at";
    public static final String BACKUP_AT = "backup_at";

    private Schedule() {
    }

    /** What another mod's message holds, as a way to ask: a supplier, or nothing to ask for anything else. */
    static Supplier<?> asker(Object message) {
        return message instanceof Supplier<?> asker ? asker : () -> null;
    }

    /**
     * The seconds from {@code nowSeconds} until the time the answer names under {@code name}; empty for an answer
     * that is no map, lacks the name, holds no number there, or names a time that has come.
     */
    static OptionalLong until(Object answer, String name, long nowSeconds) {
        if (answer instanceof Map<?, ?> times && times.get(name) instanceof Number at && at.longValue() > nowSeconds) {
            return OptionalLong.of(at.longValue() - nowSeconds);
        }
        return OptionalLong.empty();
    }
}
