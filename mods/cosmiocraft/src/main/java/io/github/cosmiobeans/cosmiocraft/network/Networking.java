package io.github.cosmiobeans.cosmiocraft.network;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.guide.AskHomesPayload;
import io.github.cosmiobeans.cosmiocraft.guide.HomesPayload;
import io.github.cosmiobeans.cosmiocraft.guide.MobHomes;
import io.github.cosmiobeans.cosmiocraft.integration.VoiceChatServerPort;
import io.github.cosmiobeans.cosmiocraft.links.ItemLinks;
import io.github.cosmiobeans.cosmiocraft.links.LinkPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.players.PlayerActionPayload;
import io.github.cosmiobeans.cosmiocraft.players.Players;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload;
import io.github.cosmiobeans.cosmiocraft.sorting.SortPayload;
import io.github.cosmiobeans.cosmiocraft.sorting.Sorting;
import java.util.function.Supplier;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.InterModComms;
import net.neoforged.fml.event.lifecycle.InterModProcessEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;

/**
 * The mod's eight channels, and the server's side of them. The server's tick message carries what the pack's server
 * tools tell of the server's schedule ({@link Schedule}).
 */
public final class Networking {
    /**
     * Not a channel: the id under which the server adds its pack version to NeoForge's list of failed channels when it
     * refuses a join (see {@code NetworkRegistryMixin}). Its entry is information, never a failure of its own.
     */
    public static final ResourceLocation SERVER_PACK_INFO = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "server_pack");
    private static final long TICK_REPORT_NANOS = 5_000_000_000L;
    private static volatile ClientReceiver receiver = ClientReceiver.NONE;
    /** The way to ask for the server's planned restart and next backup ({@link Schedule}); it knows neither at first. */
    private static volatile Supplier<?> schedule = () -> null;
    private static long nextTickReport;
    private static int voicePort = -1;

    private Networking() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener(Networking::onRegisterPayloads);
        modBus.addListener(Networking::onMessages);
        NeoForge.EVENT_BUS.addListener(Networking::onServerStarted);
        NeoForge.EVENT_BUS.addListener(Networking::onLoggedIn);
        NeoForge.EVENT_BUS.addListener(Networking::onServerTick);
    }

    /** Called once by the client part of the mod. */
    public static void setClientReceiver(ClientReceiver clientReceiver) {
        receiver = clientReceiver;
    }

    private static void onRegisterPayloads(RegisterPayloadHandlersEvent event) {
        PackIdentity identity = CosmioCraft.identity();
        event.registrar(identity.fingerprint())
                .playToClient(PackPayload.TYPE, PackPayload.CODEC, (payload, context) -> receiver.onPack(payload));
        event.registrar(ServerTickPayload.VERSION)
                .optional()
                .playToClient(ServerTickPayload.TYPE, ServerTickPayload.CODEC, (payload, context) -> receiver.onServerTick(payload));
        event.registrar(LinkPayload.VERSION)
                .optional()
                .playToServer(LinkPayload.TYPE, LinkPayload.CODEC, ItemLinks::received);
        event.registrar(SortPayload.VERSION)
                .optional()
                .playToServer(SortPayload.TYPE, SortPayload.CODEC, Sorting::received);
        event.registrar(PlayersPayload.VERSION)
                .optional()
                .playToClient(PlayersPayload.TYPE, PlayersPayload.CODEC, (payload, context) -> receiver.onPlayers(payload));
        event.registrar(PlayerActionPayload.VERSION)
                .optional()
                .playToServer(PlayerActionPayload.TYPE, PlayerActionPayload.CODEC, Players::received);
        event.registrar(AskHomesPayload.VERSION)
                .optional()
                .playToServer(AskHomesPayload.TYPE, AskHomesPayload.CODEC, MobHomes::asked);
        event.registrar(HomesPayload.VERSION)
                .optional()
                .playToClient(HomesPayload.TYPE, HomesPayload.CODEC, (payload, context) -> receiver.onHomes(payload));
    }

    /** Another mod's messages to this one: the pack's server tools hand over the way to ask for the schedule. */
    private static void onMessages(InterModProcessEvent event) {
        InterModComms.getMessages(CosmioCraft.MOD_ID, Schedule.MESSAGE::equals)
                .forEach(message -> schedule = Schedule.asker(message.messageSupplier().get()));
    }

    private static void onServerStarted(ServerStartedEvent event) {
        voicePort = VoiceChatServerPort.read(event.getServer());
        nextTickReport = System.nanoTime() + TICK_REPORT_NANOS;
    }

    private static void onLoggedIn(PlayerEvent.PlayerLoggedInEvent event) {
        if (event.getEntity() instanceof ServerPlayer player && player.connection.hasChannel(PackPayload.TYPE)) {
            PackIdentity identity = CosmioCraft.identity();
            PacketDistributor.sendToPlayer(player, PackPayload.of(identity.version(), identity.fingerprint(), voicePort));
        }
    }

    private static void onServerTick(ServerTickEvent.Post event) {
        long now = System.nanoTime();
        if (now - nextTickReport < 0) {
            return;
        }
        nextTickReport = now + TICK_REPORT_NANOS;
        MinecraftServer server = event.getServer();
        ServerTickPayload payload = null;
        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            if (player.connection.hasChannel(ServerTickPayload.TYPE)) {
                if (payload == null) {
                    payload = tickPayload(server);
                }
                PacketDistributor.sendToPlayer(player, payload);
            }
        }
    }

    /** The server's tick times over its last 100 ticks, and how long until its restart and its next backup. */
    public static ServerTickPayload tickPayload(MinecraftServer server) {
        long worst = 0;
        for (long nanos : server.getTickTimesNanos()) {
            worst = Math.max(worst, nanos);
        }
        Object times;
        try {
            times = schedule.get();
        } catch (RuntimeException e) {
            times = null;
        }
        long now = System.currentTimeMillis() / 1000;
        return ServerTickPayload.of(server.getAverageTickTimeNanos() / 1_000_000.0, worst / 1_000_000.0,
                Schedule.until(times, Schedule.RESTART_AT, now), Schedule.until(times, Schedule.BACKUP_AT, now));
    }
}
