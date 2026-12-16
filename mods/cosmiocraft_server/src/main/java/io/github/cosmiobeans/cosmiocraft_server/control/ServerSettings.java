package io.github.cosmiobeans.cosmiocraft_server.control;

import io.github.cosmiobeans.cosmiocraft_server.mixin.DedicatedServerAccessor;
import io.github.cosmiobeans.cosmiocraft_server.mixin.DedicatedServerSettingsAccessor;
import io.github.cosmiobeans.cosmiocraft_server.mixin.PlayerListAccessor;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;
import net.minecraft.server.dedicated.DedicatedServer;
import net.minecraft.server.dedicated.DedicatedServerProperties;
import net.minecraft.server.dedicated.Settings;
import net.minecraft.server.players.PlayerList;

/**
 * Takes over what changed in server.properties while the server runs ({@code /cosmiocraft settings reload}, which the
 * server dashboard sends after it writes a setting).
 *
 * <p>The game reads the file only when it starts, and writes the whole file from memory whenever a command changes the
 * whitelist or the idle time, which undoes a change made to the file in between. Reading it again therefore replaces
 * the properties in memory as well. The game writes the file here only with a changed idle time, from the new values.
 */
public final class ServerSettings {
    private ServerSettings() {
    }

    /**
     * Reads the file again. Returns the names of the settings that changed and are now in use. Settings the game
     * copies elsewhere are only touched when the file's value changed, so a difficulty or a game mode set by command
     * stays when another setting changes.
     */
    public static List<String> reload(DedicatedServer server) throws IOException {
        Path file = server.getServerDirectory().resolve("server.properties");
        // The game takes a missing or unreadable file for an empty one, and would then run on its defaults.
        if (!Files.isReadable(file)) {
            throw new IOException("server.properties cannot be read");
        }
        Properties read = Settings.loadFromFile(file);
        if (!read.containsKey("server-port") || !read.containsKey("level-name")) {
            throw new IOException("server.properties is incomplete");
        }
        DedicatedServerProperties before = server.getProperties();
        DedicatedServerProperties now = new DedicatedServerProperties(read);
        ((DedicatedServerSettingsAccessor) ((DedicatedServerAccessor) server).cosmiocraft_server$settings())
                .cosmiocraft_server$setProperties(now);

        List<String> changed = new ArrayList<>();
        PlayerList players = server.getPlayerList();
        if (before.pvp != now.pvp) {
            server.setPvpAllowed(now.pvp);
            changed.add("pvp");
        }
        if (before.allowFlight != now.allowFlight) {
            server.setFlightAllowed(now.allowFlight);
            changed.add("allow-flight");
        }
        if (before.difficulty != now.difficulty) {
            server.setDifficulty(now.difficulty, true);
            changed.add("difficulty");
        }
        if (before.gamemode != now.gamemode) {
            server.setDefaultGameType(now.gamemode);
            changed.add("gamemode");
        }
        if (before.maxPlayers != now.maxPlayers) {
            ((PlayerListAccessor) players).cosmiocraft_server$setMaxPlayers(now.maxPlayers);
            server.invalidateStatus();
            changed.add("max-players");
        }
        if (before.viewDistance != now.viewDistance) {
            players.setViewDistance(now.viewDistance);
            changed.add("view-distance");
        }
        if (before.simulationDistance != now.simulationDistance) {
            players.setSimulationDistance(now.simulationDistance);
            changed.add("simulation-distance");
        }
        if (!before.playerIdleTimeout.get().equals(now.playerIdleTimeout.get())) {
            server.setPlayerIdleTimeout(now.playerIdleTimeout.get());
            changed.add("player-idle-timeout");
        }
        // The game looks these up each time it needs them: the new properties are enough.
        if (before.forceGameMode != now.forceGameMode) {
            changed.add("force-gamemode");
        }
        if (before.spawnProtection != now.spawnProtection) {
            changed.add("spawn-protection");
        }
        if (before.allowNether != now.allowNether) {
            changed.add("allow-nether");
        }
        if (before.enableCommandBlock != now.enableCommandBlock) {
            changed.add("enable-command-block");
        }
        if (before.entityBroadcastRangePercentage != now.entityBroadcastRangePercentage) {
            changed.add("entity-broadcast-range-percentage");
        }
        if (before.hideOnlinePlayers != now.hideOnlinePlayers) {
            server.invalidateStatus();
            changed.add("hide-online-players");
        }
        return changed;
    }
}
