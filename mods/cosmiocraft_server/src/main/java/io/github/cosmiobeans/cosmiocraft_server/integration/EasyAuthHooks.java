package io.github.cosmiobeans.cosmiocraft_server.integration;

import com.mojang.logging.LogUtils;
import java.lang.reflect.Method;
import net.minecraft.server.level.ServerPlayer;
import org.slf4j.Logger;

/**
 * Asks EasyAuth whether a player has signed in. EasyAuth adds its {@code PlayerAuth} interface to the game's player
 * class; its two methods are found by name, so this mod builds and runs without EasyAuth. Where EasyAuth is absent,
 * or its answer cannot be read, every player counts as signed in, which is what an online-mode server means by a
 * join.
 *
 * <p>Read from EasyAuth 3.5.2: {@code easyAuth$isAuthenticated} is true once the password was given or a session
 * from the same address was continued, and {@code easyAuth$canSkipAuth} for a player EasyAuth asks for none (a
 * Mojang account it has verified, or a player that is no real connection).
 */
public final class EasyAuthHooks {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String PLAYER_AUTH = "xyz.nikitacartes.easyauth.interfaces.PlayerAuth";
    private static final Method SIGNED_IN = method("easyAuth$isAuthenticated");
    private static final Method SKIPS = method("easyAuth$canSkipAuth");
    private static volatile boolean warned;

    private EasyAuthHooks() {
    }

    private static Method method(String name) {
        try {
            Method found = Class.forName(PLAYER_AUTH).getMethod(name);
            return found.getReturnType() == boolean.class ? found : null;
        } catch (ReflectiveOperationException | LinkageError e) {
            return null;
        }
    }

    /** Whether EasyAuth is installed in a version this class can ask. */
    public static boolean present() {
        return SIGNED_IN != null;
    }

    /** Whether the player has signed in, or needs no sign-in. True without EasyAuth. */
    public static boolean signedIn(ServerPlayer player) {
        Method signedIn = SIGNED_IN;
        if (signedIn == null || !signedIn.getDeclaringClass().isInstance(player)) {
            return true;
        }
        try {
            return (boolean) signedIn.invoke(player) || (SKIPS != null && (boolean) SKIPS.invoke(player));
        } catch (ReflectiveOperationException | RuntimeException e) {
            if (!warned) {
                warned = true;
                LOGGER.warn("CosmioCraft server tools: EasyAuth could not be asked whether a player has signed in;"
                        + " every join counts as signed in", e);
            }
            return true;
        }
    }
}
