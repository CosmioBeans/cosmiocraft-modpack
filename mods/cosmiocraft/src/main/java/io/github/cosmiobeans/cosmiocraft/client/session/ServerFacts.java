package io.github.cosmiobeans.cosmiocraft.client.session;

import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.network.ServerTickPayload;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.OptionalLong;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * What the server last told this game of itself, for the pause menu: the pack it runs, how much of a tick's time its
 * ticks take, and how long until its planned restart and its next scheduled backup. The pack comes once at the join,
 * the others every 5 s; news older than {@link #FRESH_NANOS} is none. A server without the pack's mod tells nothing,
 * and one without the pack's server tools and dashboard tells of no restart and no backup.
 */
public final class ServerFacts {
    /** A tick of the game has 50 ms; a server whose ticks take longer runs slow. */
    static final double TICK_MS = 50;
    static final long FRESH_NANOS = 20_000_000_000L;

    /** A tick message and when it came. */
    private record Told(ServerTickPayload message, long atNanos) {
    }

    private static volatile Optional<String> pack = Optional.empty();
    private static volatile Told told;

    private ServerFacts() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingOut event) -> {
            pack = Optional.empty();
            told = null;
        });
    }

    public static void onPack(PackPayload payload) {
        pack = payload.pack();
    }

    public static void onServerTick(ServerTickPayload payload) {
        told = new Told(payload, System.nanoTime());
    }

    /** The server's pack version, where it told one. */
    public static Optional<String> pack() {
        return pack;
    }

    /** The share of a tick's time that the server's ticks take, in percent; over 100 the server runs slow. */
    public static OptionalInt load() {
        Told last = fresh();
        return last == null ? OptionalInt.empty() : OptionalInt.of(load(last.message().averageMs()));
    }

    public static OptionalLong restartInSeconds() {
        Told last = fresh();
        return last == null ? OptionalLong.empty()
                : left(last.message().restartInSeconds(), System.nanoTime() - last.atNanos());
    }

    public static OptionalLong backupInSeconds() {
        Told last = fresh();
        return last == null ? OptionalLong.empty()
                : left(last.message().backupInSeconds(), System.nanoTime() - last.atNanos());
    }

    private static Told fresh() {
        Told last = told;
        return last != null && System.nanoTime() - last.atNanos() <= FRESH_NANOS ? last : null;
    }

    static int load(double averageMs) {
        return (int) Math.round(Math.max(0, averageMs) / TICK_MS * 100);
    }

    /** What is left of a time that was {@code seconds} away {@code agoNanos} ago; empty once it has come. */
    static OptionalLong left(OptionalLong seconds, long agoNanos) {
        if (seconds.isEmpty()) {
            return seconds;
        }
        long left = seconds.getAsLong() - Math.max(0, agoNanos) / 1_000_000_000L;
        return left > 0 ? OptionalLong.of(left) : OptionalLong.empty();
    }
}
