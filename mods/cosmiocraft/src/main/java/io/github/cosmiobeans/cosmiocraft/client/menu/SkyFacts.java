package io.github.cosmiobeans.cosmiocraft.client.menu;

/**
 * The sky's line of the pause menu, as plain numbers: the weather's text, the moon's, and how long until the night
 * or the day. It is shown in the Overworld, whose day has 24000 ticks and whose moon has the game's eight phases.
 *
 * <p>The night counts from the tick a bed can be slept in under a clear sky to the tick a sleeper wakes: it is the
 * time monsters come out, which is what a player plans by. The time left is in real minutes, 1200 ticks each, as the
 * game runs when nothing slows it or holds the sun.
 */
final class SkyFacts {
    static final long DAY = 24000;
    /** From this tick of a day a bed can be slept in under a clear sky, and at {@link #DAYBREAK} a sleeper wakes. */
    static final long NIGHTFALL = 12542;
    static final long DAYBREAK = 23460;
    static final long MINUTE = 1200;
    /** The game counts the moon's phases from the full moon: this many of them. */
    static final int PHASES = 8;

    /** The next change of day and night: which one comes, and in how many minutes, never fewer than 1. */
    record Turn(boolean toNight, long minutes) {
    }

    private SkyFacts() {
    }

    static Turn turn(long dayTime) {
        long ticks = Math.floorMod(dayTime, DAY);
        boolean night = night(dayTime);
        long left = night ? DAYBREAK - ticks : Math.floorMod(NIGHTFALL - ticks, DAY);
        return new Turn(!night, Math.max(1, (left + MINUTE - 1) / MINUTE));
    }

    /** The text of the weather: {@code falls} is what the place gets from a rainy sky, "rain", "snow" or neither. */
    static String weather(boolean raining, boolean thundering, String falls) {
        String kind = !raining ? "clear" : thundering ? "thunder" : switch (falls) {
            case "rain", "snow" -> falls;
            default -> "overcast";
        };
        return "cosmiocraft.pause.weather." + kind;
    }

    /** The kind of weather a text of {@link #weather} names: its last word. */
    static String kind(String weatherText) {
        return weatherText.substring(weatherText.lastIndexOf('.') + 1);
    }

    /** The text of the moon's phase, the game's number 0 being the full moon. */
    static String moon(int phase) {
        return "cosmiocraft.pause.moon." + Math.floorMod(phase, PHASES);
    }

    /** The lit columns of a square moon, from the left: the first one, and the one after the last. */
    record Lit(int from, int to) {
    }

    /**
     * Which columns of a square moon {@code side} wide are lit in a phase of the game's count: all of them at the
     * full moon (0), none at the new moon (4), the left ones while the moon wanes and the right ones while it waxes,
     * half of them, rounded up, at a quarter.
     */
    static Lit lit(int phase, int side) {
        int half = (side + 1) / 2;
        int sliver = Math.max(1, side / 4 + 1);
        return switch (Math.floorMod(phase, PHASES)) {
            case 0 -> new Lit(0, side);
            case 1 -> new Lit(0, side - sliver);
            case 2 -> new Lit(0, half);
            case 3 -> new Lit(0, sliver);
            case 4 -> new Lit(0, 0);
            case 5 -> new Lit(side - sliver, side);
            case 6 -> new Lit(side - half, side);
            default -> new Lit(sliver, side);
        };
    }

    /** Whether a tick of a day is in its night, between {@link #NIGHTFALL} and {@link #DAYBREAK}. */
    static boolean night(long dayTime) {
        long ticks = Math.floorMod(dayTime, DAY);
        return ticks >= NIGHTFALL && ticks < DAYBREAK;
    }
}
