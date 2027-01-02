package io.github.cosmiobeans.cosmiocraft.network;

import io.github.cosmiobeans.cosmiocraft.guide.HomesPayload;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload;

/**
 * Where messages from the server go in a player's game. The client part of the mod installs the real receiver; on a
 * dedicated server nothing arrives, so the default does nothing. This keeps client code out of the shared classes.
 */
public interface ClientReceiver {
    ClientReceiver NONE = new ClientReceiver() {
    };

    default void onPack(PackPayload payload) {
    }

    default void onServerTick(ServerTickPayload payload) {
    }

    default void onPlayers(PlayersPayload payload) {
    }

    default void onHomes(HomesPayload payload) {
    }
}
