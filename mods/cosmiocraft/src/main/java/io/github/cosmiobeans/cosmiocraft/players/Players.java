package io.github.cosmiobeans.cosmiocraft.players;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.UUID;
import java.util.function.Function;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.GameRules;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.common.util.FakePlayer;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/**
 * The players of a server as the others see them: everyone's color on the name ({@link PlayerColors}), what the server
 * tells each game of the others ({@link PlayersPayload}), and the two buttons of the pause menu's list that ask the
 * server for something ({@link PlayerActionPayload}).
 */
public final class Players {
    /** Ticks between two messages to the players. */
    private static final int EVERY = 20;
    /** Ticks a player waits between two pings of others. */
    static final int PING_WAIT = 60;
    /**
     * Whether the server tells players where the others are, as the game's own rule for its later bar does. Off, the
     * list says so and the experience bar shows no marks. A spectator's and an invisible player's place is never told.
     */
    public static final String PLACES = "showPlayerPlaces";
    private static volatile GameRules.Key<GameRules.BooleanValue> places;
    /** A player's game: the colors the server told of. The client part of the mod sets it. */
    private static volatile Function<UUID, OptionalInt> told = id -> OptionalInt.empty();
    /** When each player last pinged another, in the server's ticks. */
    private static final Map<UUID, Integer> PINGED = new HashMap<>();

    private Players() {
    }

    public static void register(IEventBus modBus) {
        // The game's list of rules is no list for several threads, and mods are built in several.
        modBus.addListener((FMLCommonSetupEvent event) -> event.enqueueWork(() -> places =
                GameRules.register(PLACES, GameRules.Category.PLAYER, GameRules.BooleanValue.create(true))));
        NeoForge.EVENT_BUS.addListener(Players::onName);
        NeoForge.EVENT_BUS.addListener(Players::onListName);
        NeoForge.EVENT_BUS.addListener(Players::onServerTick);
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent event) -> PINGED.remove(event.getEntity().getUUID()));
    }

    /** Called once by the client part of the mod. */
    public static void setTold(Function<UUID, OptionalInt> colors) {
        told = colors;
    }

    /** A player's color on this side; empty for a machine's stand-in and where the server told none. */
    private static OptionalInt color(Player player) {
        if (player instanceof ServerPlayer server) {
            return player instanceof FakePlayer ? OptionalInt.empty()
                    : OptionalInt.of(PlayerColors.of(server.server).color(player.getUUID()));
        }
        return player.level().isClientSide ? told.apply(player.getUUID()) : OptionalInt.empty();
    }

    /** The name over the head, in the chat and in the game's messages. */
    private static void onName(PlayerEvent.NameFormat event) {
        color(event.getEntity()).ifPresent(color -> event.setDisplayname(colored(event.getDisplayname(), color)));
    }

    /** The name in the list of players, which the server alone makes. */
    private static void onListName(PlayerEvent.TabListNameFormat event) {
        color(event.getEntity()).ifPresent(color -> {
            Component name = event.getDisplayName() == null ? event.getEntity().getName() : event.getDisplayName();
            event.setDisplayName(colored(name, color));
        });
    }

    /** A name in that color; one that another mod colored keeps its own. */
    static Component colored(Component name, int color) {
        return name.copy().withStyle(style -> style.getColor() == null ? style.withColor(color) : style);
    }

    private static void onServerTick(ServerTickEvent.Post event) {
        MinecraftServer server = event.getServer();
        if (server.getTickCount() % EVERY == 0) {
            tell(server);
        }
    }

    private static void tell(MinecraftServer server) {
        PlayersPayload payload = null;
        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            if (player.connection.hasChannel(PlayersPayload.TYPE)) {
                if (payload == null) {
                    payload = PlayersPayload.of(everyone(server));
                }
                PacketDistributor.sendToPlayer(player, payload);
            }
        }
    }

    /** What the server tells of everyone online. */
    public static Map<UUID, PlayersPayload.Told> everyone(MinecraftServer server) {
        PlayerColors colors = PlayerColors.of(server);
        Map<UUID, PlayersPayload.Told> everyone = new LinkedHashMap<>();
        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            Optional<PlayersPayload.Place> place = shown(player)
                    ? Optional.of(new PlayersPayload.Place(player.level().dimension(), player.position())) : Optional.empty();
            everyone.put(player.getUUID(), new PlayersPayload.Told(colors.color(player.getUUID()), player.getHealth(),
                    player.getMaxHealth(), place));
        }
        return everyone;
    }

    /** Whether the others are told where a player is. */
    static boolean shown(ServerPlayer player) {
        GameRules.Key<GameRules.BooleanValue> rule = places;
        return rule != null && player.server.getGameRules().getBoolean(rule) && !player.isSpectator()
                && !player.isInvisible();
    }

    public static void received(PlayerActionPayload payload, IPayloadContext context) {
        if (context.player() instanceof ServerPlayer player) {
            act(player, payload);
        }
    }

    /** Does what a player's button asks for. Returns whether it did anything. */
    public static boolean act(ServerPlayer player, PlayerActionPayload payload) {
        return switch (payload.action()) {
            case PlayerActionPayload.PING -> ping(player, player.server.getPlayerList().getPlayer(payload.target()));
            case PlayerActionPayload.COLOR -> {
                PlayerColors.of(player.server).next(player.getUUID(),
                        player.server.getPlayerList().getPlayers().stream().map(ServerPlayer::getUUID).toList());
                player.refreshDisplayName();
                player.refreshTabListName();
                tell(player.server);
                yield true;
            }
            default -> false;
        };
    }

    private static boolean ping(ServerPlayer player, ServerPlayer target) {
        int now = player.server.getTickCount();
        Integer last = PINGED.get(player.getUUID());
        // A count lower than the last one is another world's, opened since.
        if (target == null || target == player || last != null && now >= last && now - last < PING_WAIT) {
            return false;
        }
        PINGED.put(player.getUUID(), now);
        target.playNotifySound(SoundEvents.NOTE_BLOCK_BELL.value(), SoundSource.PLAYERS, 1, 1.2F);
        target.displayClientMessage(Component.translatableWithFallback("cosmiocraft.players.pinged", "%s pinged you.",
                player.getDisplayName()), false);
        return true;
    }
}
