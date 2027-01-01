package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Game;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Kind;
import java.io.IOException;
import java.nio.file.Path;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.ServerList;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.world.level.storage.LevelResource;
import net.neoforged.fml.loading.FMLPaths;
import org.slf4j.Logger;

/**
 * What the main menu's Continue button goes back to: the server or the world of {@link LastGame}'s record, a world
 * only while its folder is still there.
 */
final class Continue {
    private static final Logger LOGGER = LogUtils.getLogger();

    private final Minecraft minecraft;
    private final Game game;
    /** The server to join: the entry of the player's list with the record's address, or one made from the record. */
    @Nullable
    private final ServerData server;

    private Continue(Minecraft minecraft, Game game, @Nullable ServerData server) {
        this.minecraft = minecraft;
        this.game = game;
        this.server = server;
    }

    /** The player has entered a world: it is the one to go back to. */
    static void record(Minecraft minecraft) {
        IntegratedServer own = minecraft.getSingleplayerServer();
        ServerData joined = minecraft.getCurrentServer();
        Game game;
        if (own != null) {
            Path world = own.getWorldPath(LevelResource.ROOT).toAbsolutePath().normalize();
            game = new Game(Kind.WORLD, world.getFileName().toString(), own.getWorldData().getLevelName());
        } else if (joined != null && !joined.isLan() && !joined.isRealm()) {
            game = new Game(Kind.SERVER, joined.ip, joined.name);
        } else {
            return;
        }
        Path folder = FMLPaths.GAMEDIR.get();
        Util.ioPool().execute(() -> {
            try {
                LastGame.write(folder, game);
            } catch (IOException | RuntimeException e) {
                LOGGER.warn("CosmioCraft: cannot write {}: {}", LastGame.FILE, e.toString());
            }
        });
    }

    static Optional<Continue> find(Minecraft minecraft) {
        if (!ClientSettings.SPEC.isLoaded() || !ClientSettings.CONTINUE.get()) {
            return Optional.empty();
        }
        Optional<Game> record = LastGame.read(FMLPaths.GAMEDIR.get());
        if (record.isEmpty()) {
            return Optional.empty();
        }
        Game game = record.get();
        if (game.kind() == Kind.WORLD) {
            return minecraft.getLevelSource().levelExists(game.id()) ? Optional.of(new Continue(minecraft, game, null))
                    : Optional.empty();
        }
        ServerList list = new ServerList(minecraft);
        list.load();
        for (int index = 0; index < list.size(); index++) {
            if (list.get(index).ip.equalsIgnoreCase(game.id())) {
                return Optional.of(new Continue(minecraft, game, list.get(index)));
            }
        }
        return Optional.of(new Continue(minecraft, game, new ServerData(game.name(), game.id(), ServerData.Type.OTHER)));
    }

    /** False for a server in a game that may not play on servers. */
    boolean possible() {
        return server == null || minecraft.allowsMultiplayer();
    }

    void go(Screen from) {
        if (server == null) {
            minecraft.createWorldOpenFlows().openWorld(game.id(), () -> minecraft.setScreen(from));
        } else {
            ConnectScreen.startConnecting(from, minecraft, ServerAddress.parseString(server.ip), server, false, null);
        }
    }
}
