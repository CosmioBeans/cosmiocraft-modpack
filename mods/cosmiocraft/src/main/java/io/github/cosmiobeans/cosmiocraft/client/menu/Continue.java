package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Answer;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Game;
import io.github.cosmiobeans.cosmiocraft.client.menu.LastGame.Kind;
import java.io.IOException;
import java.nio.file.Path;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.SharedConstants;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.ServerList;
import net.minecraft.client.multiplayer.ServerStatusPinger;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.status.ServerStatus;
import net.minecraft.world.level.storage.LevelResource;
import net.neoforged.fml.loading.FMLPaths;
import org.slf4j.Logger;

/**
 * What the main menu's Continue button goes back to: the server or the world of {@link LastGame}'s record, a world
 * only while its folder is still there. A server is asked for its state as the menu opens, the way the game's list
 * of servers asks, and the line over the band says what it answered: "Last Played: Friends, Online, 2 Players".
 * The answer is written to a copy of the server's entry, so the player's list stays as it is.
 */
final class Continue {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** After this long, an answer is asked for again when the menu comes back from another screen. */
    private static final long STALE_MILLIS = 60_000;

    private final Minecraft minecraft;
    private final Game game;
    /** The server to join: the entry of the player's list with the record's address, or one made from the record. */
    @Nullable
    private final ServerData server;
    private final ServerStatusPinger pinger = new ServerStatusPinger();
    @Nullable
    private volatile ServerData asked;
    private volatile boolean answered;
    private volatile boolean failed;
    private long askedAt;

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

    /** Asks the server for its state, unless an answer of the last minute is at hand. A world is not asked. */
    void ask() {
        if (server == null || (asked != null && Util.getMillis() - askedAt < STALE_MILLIS)) {
            return;
        }
        pinger.removeAll();
        ServerData copy = new ServerData(server.name, server.ip, ServerData.Type.OTHER);
        asked = copy;
        askedAt = Util.getMillis();
        answered = false;
        failed = false;
        Util.ioPool().execute(() -> {
            // A server that refuses the connection ends the question here; one that hangs up later is told by
            // the empty line of players the game leaves behind.
            if (!LastGame.sent(() -> pinger.pingServer(copy, () -> {
            }, () -> answered = asked == copy))) {
                failed = asked == copy;
            }
        });
    }

    void tick() {
        pinger.tick();
    }

    void close() {
        pinger.removeAll();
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

    /**
     * The line that names the game: "Last Played" and its name, and for a server its state after a square in the
     * state's color, with its players while it is online.
     */
    MenuLine line() {
        MenuLine line = new MenuLine().soft(Component.translatable("cosmiocraft.menu.last"))
                .strong(Component.literal(game.name()));
        ServerData data = asked;
        if (server == null || data == null) {
            return line;
        }
        // A question that failed leaves an empty line of players behind.
        Answer answer = LastGame.answer(failed || data.status == CommonComponents.EMPTY, answered,
                data.protocol == SharedConstants.getCurrentVersion().getProtocolVersion(),
                data.state() == ServerData.State.INCOMPATIBLE);
        switch (answer) {
            case CHECKING -> line.fact().soft(Component.translatable("cosmiocraft.menu.server.checking"));
            case ONLINE -> {
                line.fact().dot(MenuLook.ACCENT).soft(Component.translatable("cosmiocraft.menu.server.online"));
                ServerStatus.Players players = data.players;
                if (players != null) {
                    line.fact().soft(switch (players.online()) {
                        case 0 -> Component.translatable("cosmiocraft.menu.server.noPlayers");
                        case 1 -> Component.translatable("cosmiocraft.pause.players.one");
                        default -> Component.translatable("cosmiocraft.pause.players", players.online());
                    });
                }
            }
            case OTHER_VERSION -> line.fact().dot(MenuLook.AMBER)
                    .soft(Component.translatable("cosmiocraft.menu.server.otherVersion"));
            case OFFLINE -> line.fact().dot(MenuLook.RED).soft(Component.translatable("cosmiocraft.menu.server.offline"));
        }
        return line;
    }
}
