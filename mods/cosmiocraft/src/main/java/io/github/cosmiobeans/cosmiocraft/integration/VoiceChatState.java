package io.github.cosmiobeans.cosmiocraft.integration;

/**
 * Whether Simple Voice Chat's connection in a player's game is up, as its {@link VoiceChatPlugin} last heard. Holds
 * no voice chat classes, so the rest of the mod can read it without the mod installed.
 */
public final class VoiceChatState {
    private static volatile boolean connected;
    private static volatile boolean disabled;
    private static volatile long changes;

    private VoiceChatState() {
    }

    static void connectionChanged(boolean isConnected, boolean isDisabled) {
        connected = isConnected;
        disabled = isDisabled;
        changes++;
    }

    public static boolean connected() {
        return connected;
    }

    /** The player turned voice chat off in its settings. */
    public static boolean disabled() {
        return disabled;
    }

    /** How many connection events arrived since the game started; 0 when the plugin never heard any. */
    public static long changes() {
        return changes;
    }

    /** Forgets the last connection, as a join starts. */
    public static void reset() {
        connected = false;
    }
}
