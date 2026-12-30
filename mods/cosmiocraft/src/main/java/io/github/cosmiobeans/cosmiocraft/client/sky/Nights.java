package io.github.cosmiobeans.cosmiocraft.client.sky;

/**
 * What the Overworld's nights bring, told from the number of the day alone, so every player of a world has the same
 * night without a word from the server: an aurora over cold land in two of three nights, and a meteor shower in one
 * night of every eight. No Minecraft types here, so the plain unit tests cover it.
 */
final class Nights {
    private static final long DAY = 24000;
    /** Nights of which one has a meteor shower: as many as the moon has phases. */
    static final int SHOWER_EVERY = 8;
    /** The share of the nights that have no aurora, and the least light of one. */
    private static final double NO_AURORA = 1 / 3.0;
    private static final double FAINTEST = 0.6;

    private Nights() {
    }

    /** The night that belongs to a time of a world: it changes at noon, so no night is cut in two. */
    static long of(long dayTime) {
        return Math.floorDiv(dayTime - DAY / 4, DAY);
    }

    /** The light of a night's aurora against the brightest one, 0 for none. */
    static float aurora(long night) {
        double dealt = Aurora.dealt(night * 31 + 17);
        return dealt < NO_AURORA ? 0 : (float) (FAINTEST + (1 - FAINTEST) * (dealt - NO_AURORA) / (1 - NO_AURORA));
    }

    /** Whether a night has a meteor shower. */
    static boolean shower(long night) {
        long eight = Math.floorDiv(night, SHOWER_EVERY);
        return Math.floorMod(night, SHOWER_EVERY) == (int) (Aurora.dealt(eight * 53 + 5) * SHOWER_EVERY);
    }
}
