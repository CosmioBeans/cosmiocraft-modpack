package io.github.cosmiobeans.cosmiocraft.client;

/**
 * How long the game keeps answering the server's keepalive while its window is stuck. Everything a click or a key
 * press sets off runs while the game reads the window's input, so a shader pack applied from its screen holds the
 * window until it is built, 20 seconds or more. Minecraft holds its answer back for that time, and a server drops a
 * player 15 seconds after an unanswered keepalive.
 */
public final class FrozenWindow {
    /** A window stuck for longer than this has hung, and the server may drop the player. */
    static final long LIMIT_MS = 120_000;

    /** When the first keepalive of this freeze arrived, or -1 while the window isn't stuck. */
    private long since = -1;

    /** Whether to answer now. A keepalive arrives every 15 seconds, on the network's thread. */
    public synchronized boolean answers(boolean stuck, long nowMs) {
        if (!stuck) {
            since = -1;
            return true;
        }
        if (since < 0) since = nowMs;
        return nowMs - since < LIMIT_MS;
    }
}
