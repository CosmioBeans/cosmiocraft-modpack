package io.github.cosmiobeans.cosmiocraft_server.net;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.authlib.GameProfile;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import io.github.cosmiobeans.cosmiocraft_server.files.StoredFile;
import io.github.cosmiobeans.cosmiocraft_server.integration.EasyAuthHooks;
import io.github.cosmiobeans.cosmiocraft_server.mixin.ServerConfigurationAccessor;
import java.lang.reflect.Field;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.WeakHashMap;
import java.util.function.Supplier;
import net.minecraft.network.Connection;
import net.minecraft.network.ConnectionProtocol;
import net.minecraft.network.DisconnectionDetails;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import net.minecraft.util.StringUtil;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.internal.versions.neoforge.NeoForgeVersion;
import net.neoforged.neoforge.network.negotiation.NegotiableNetworkComponent;
import net.neoforged.neoforge.network.negotiation.NegotiationResult;
import net.neoforged.neoforge.network.negotiation.NetworkComponentNegotiator;
import net.neoforged.neoforge.network.payload.ModdedNetworkQueryComponent;
import net.neoforged.neoforge.network.registration.NetworkRegistry;
import net.neoforged.neoforge.network.registration.PayloadRegistration;
import org.slf4j.Logger;

/**
 * Who connects and who is refused. The mixins call the static methods here from network threads (and the login
 * listener from the server thread or Mojang's authentication thread); each one catches its own failures, so a bug
 * here never stops a login.
 *
 * <p>NeoForge refuses a client in two places, both in the configuration phase: a client without NeoForge when it
 * answers the first ping ({@code initializeOtherConnection}), and a NeoForge client whose channels do not match
 * ({@code initializeNeoForgeConnection}). The mixins mark those calls, so the disconnect inside them can be told
 * apart, recorded with the address and given a readable text. NeoForge's failure payload, sent just before, goes
 * to the client untouched.
 */
public final class Connections {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final Duration ALERT_QUIET = Duration.ofMinutes(10);
    /**
     * A refusal the throttle does not count is written once a minute for each reason and network: a client that
     * keeps trying (or keeps connecting and waiting) adds a line a minute, not one per attempt.
     */
    private static final Duration REFUSAL_QUIET = Duration.ofMinutes(1);
    /** The most notes kept for those limits; past it, during a flood from many networks, nothing more is written. */
    private static final int NOTES = 4096;
    /** Refusals that do not count towards the throttle: the client did nothing wrong. */
    private static final Set<String> NOT_COUNTED = Set.of("server-full", "timeout", "duplicate",
            "auth-servers-down", "throttled", "hold");
    /**
     * Refusals that count only for an account Mojang did not verify: a verified player whose mods do not match is a
     * player, not a scanner, and five tries while updating the pack must not lock the household out.
     */
    private static final Set<String> COUNTED_UNVERIFIED = Set.of("channels", "no-neoforge");
    private static final ThreadLocal<Negotiation> NEGOTIATION = new ThreadLocal<>();
    private static volatile boolean registrationsWarned;

    /** What the mod knows about a connection from the login on. */
    static final class LoginRecord {
        final String address;
        final Instant time;
        volatile String name;
        volatile UUID uuid;
        volatile String reason;
        volatile boolean refused;

        LoginRecord(String address, Instant time) {
            this.address = address;
            this.time = time;
        }
    }

    private record Negotiation(Object listener, boolean vanilla,
            Map<ConnectionProtocol, Set<ModdedNetworkQueryComponent>> channels) {
    }

    private final ServerTools tools;
    private final Map<Connection, LoginRecord> logins = Collections.synchronizedMap(new WeakHashMap<>());
    private final Map<String, Instant> notes = new java.util.HashMap<>();
    private final Throttle throttle = new Throttle();
    private final Holds holds = new Holds();
    /** Server thread only. */
    private final SignIns signIns = new SignIns();
    private volatile AddressHistory history = new AddressHistory();
    private volatile Set<String> whitelist = Set.of();
    private Instant lastPrune = Instant.EPOCH;
    private volatile boolean keepFile;

    public Connections(ServerTools tools) {
        this.tools = tools;
    }

    public AddressHistory history() {
        return history;
    }

    public Holds holds() {
        return holds;
    }

    // Files

    /**
     * Writer thread, at startup. A damaged file is set aside and the history starts empty, so with the hold on each
     * offline name waits for an approval once more, and the approvals are kept from then on.
     */
    public void loadHistory() {
        AddressHistory[] read = {new AddressHistory()};
        keepFile = !StoredFile.read(tools.paths.addresses(), AddressHistory.FORMAT,
                root -> read[0] = AddressHistory.fromJson(root));
        history = read[0];
    }

    /** Server thread: writes the history when it changed, and prunes it once an hour. */
    public void flush(boolean force) {
        Instant now = Instant.now();
        if (force || Duration.between(lastPrune, now).toHours() >= 1) {
            lastPrune = now;
            history.prune(now, Duration.ofDays(ServerToolsConfig.ADDRESS_DAYS.get()));
        }
        AddressHistory current = history;
        if (current.takeDirty() && !keepFile) {
            tools.writeFile(tools.paths.addresses(), current.toJson(), current::markDirty);
        }
    }

    /** Server thread: the names on whitelist.json, for the hold, which network threads check. */
    public void refreshWhitelist(MinecraftServer server) {
        Set<String> names = new HashSet<>();
        for (String name : server.getPlayerList().getWhiteList().getUserList()) {
            names.add(Accounts.nameKey(name));
        }
        if (!names.equals(whitelist)) {
            whitelist = Set.copyOf(names);
        }
    }

    public JsonObject stateJson(Instant now) {
        JsonObject state = new JsonObject();
        JsonArray throttled = new JsonArray();
        for (Map.Entry<String, Instant> block : throttle.blocks(now).entrySet()) {
            JsonObject item = new JsonObject();
            item.addProperty("address", block.getKey());
            item.addProperty("until", Json.time(block.getValue()));
            throttled.add(item);
        }
        state.add("throttled", throttled);
        JsonArray held = new JsonArray();
        for (Holds.Hold hold : holds.list(now)) {
            JsonObject item = new JsonObject();
            item.addProperty("name", hold.name());
            item.addProperty("address", hold.address());
            item.addProperty("time", Json.time(hold.time()));
            held.add(item);
        }
        state.add("held", held);
        state.addProperty("holdEnabled", ServerToolsConfig.HOLD.get());
        return state;
    }

    /**
     * Records a completed join; server thread. The address counts as the name's own from now on if the player has
     * signed in, and otherwise once {@link #signIns} finds that the player has.
     */
    public void joined(UUID id, String name, String address, Instant now, boolean signedIn) {
        if (signedIn) {
            signIns.left(id);
            history.recordJoin(name, address, now);
        } else {
            signIns.joined(id, name, address);
        }
    }

    /** A player left; server thread. A join that still waited for the sign-in records no address. */
    public void left(UUID id) {
        signIns.left(id);
    }

    /** Server thread, once a second: records the joins whose player has signed in since. */
    public void signIns(MinecraftServer server, Instant now) {
        if (signIns.isEmpty()) {
            return;
        }
        for (SignIns.Join join : signIns.signedIn(id -> {
            ServerPlayer player = server.getPlayerList().getPlayer(id);
            return player != null && EasyAuthHooks.signedIn(player);
        })) {
            history.recordJoin(join.name(), join.address(), now);
        }
    }

    // Called by the login mixin

    /** A client sent its name: the throttle may refuse it at once, and a known name from a new address alerts. */
    public static Component onHello(Connection connection, String name, UUID claimed) {
        ServerTools tools = ServerTools.active();
        if (tools == null) {
            return null;
        }
        try {
            return tools.connections.hello(connection, name, claimed);
        } catch (Throwable t) {
            LOGGER.warn("CosmioCraft server tools: login check failed", t);
            return null;
        }
    }

    private Component hello(Connection connection, String requested, UUID claimed) {
        Instant now = Instant.now();
        LoginRecord record = new LoginRecord(Accounts.address(connection.getRemoteAddress()), now);
        // This runs before the game checks the name: one it would refuse (control characters, too long) is never
        // written to a file or the log, and the game refuses it next.
        String name = StringUtil.isValidPlayerName(requested) ? requested : null;
        record.name = name;
        record.uuid = claimed;
        logins.put(connection, record);

        Instant blockedUntil = exempt(record.address) ? null : throttle.blockedUntil(record.address, now);
        if (blockedUntil != null) {
            long minutes = Math.max(1, (Duration.between(now, blockedUntil).toSeconds() + 59) / 60);
            String text = Translations.text(Translations.FALLBACK, "refusal.throttled", minutes);
            writeRefusal(record, "login", "throttled", text, null, List.of(), List.of());
            return Component.literal(text);
        }

        if (name != null && history.shouldAlert(name, record.address, now, ALERT_QUIET)) {
            String account = Accounts.kind(claimed);
            tools.event(Event.of("address-alert", now)
                    .put("name", name)
                    .put("address", record.address)
                    .put("account", account)
                    .put("knownAddresses", history.addressCount(name)));
            LOGGER.info("CosmioCraft: connection attempt as {} from an address this name never joined from ({})",
                    name, shownAddress(record.address));
            MinecraftServer server = tools.server();
            // One line per name in the quiet time, however many networks the attempts come from.
            if (server != null && ServerToolsConfig.ALERT_OPERATORS.get()
                    && !quiet("alert\u0000" + Accounts.nameKey(name), now, ALERT_QUIET)) {
                server.execute(() -> tools.tellOperators(language -> Component.literal(
                        Translations.text(language, "alert.address", name))));
            }
        }
        return null;
    }

    /** The login listener settled on a profile: offline from the name, or the one Mojang confirmed. */
    public static void onProfile(Connection connection, GameProfile profile) {
        ServerTools tools = ServerTools.active();
        if (tools == null || profile == null) {
            return;
        }
        LoginRecord record = tools.connections.logins.get(connection);
        if (record != null) {
            record.name = profile.getName();
            record.uuid = profile.getId();
        }
    }

    /** The login listener refuses the connection (whitelist, ban, failed sign-in, timeout and the like). */
    public static void onLoginDisconnect(Connection connection, String requestedName, Component reason) {
        ServerTools tools = ServerTools.active();
        if (tools == null) {
            return;
        }
        try {
            LoginRecord record = tools.connections.record(connection, requestedName, null);
            if (record.refused) {
                return;
            }
            tools.connections.writeRefusal(record, "login", reasonCode(reason), reason.getString(), null,
                    List.of(), List.of());
        } catch (Throwable t) {
            LOGGER.warn("CosmioCraft server tools: recording a refusal failed", t);
        }
    }

    // Called by the configuration mixins

    /** Runs one of NeoForge's two negotiations, marked so its disconnect is recognized. */
    public static <T> T negotiate(Object listener, boolean vanilla,
            Map<ConnectionProtocol, Set<ModdedNetworkQueryComponent>> channels, Supplier<T> call) {
        Negotiation previous = NEGOTIATION.get();
        NEGOTIATION.set(new Negotiation(listener, vanilla, channels));
        try {
            return call.get();
        } finally {
            if (previous == null) {
                NEGOTIATION.remove();
            } else {
                NEGOTIATION.set(previous);
            }
        }
    }

    /**
     * The server disconnects a client in the configuration phase. Records the refusal; for NeoForge's own two
     * refusals, returns a readable text in the client's language instead of NeoForge's.
     */
    public static DisconnectionDetails onConfigurationDisconnect(ServerConfigurationPacketListenerImpl listener,
            DisconnectionDetails details) {
        ServerTools tools = ServerTools.active();
        if (tools == null) {
            return details;
        }
        try {
            return tools.connections.configurationDisconnect(listener, details);
        } catch (Throwable t) {
            LOGGER.warn("CosmioCraft server tools: recording a refusal failed", t);
            return details;
        }
    }

    private DisconnectionDetails configurationDisconnect(ServerConfigurationPacketListenerImpl listener,
            DisconnectionDetails details) {
        GameProfile profile = listener.getOwner();
        LoginRecord record = record(listener.getConnection(), profile.getName(), profile.getId());
        if (record.refused) {
            return details;
        }
        String language = ((ServerConfigurationAccessor) listener).cosmiocraft_server$clientInformation().language();
        Negotiation negotiation = NEGOTIATION.get();
        if (negotiation != null && negotiation.listener() == listener) {
            List<ResourceLocation> channels = failingChannels(negotiation.channels());
            List<String> mods = negotiation.vanilla() ? List.of() : modNames(channels);
            String text = RefusalText.compose(language, tools.packVersion(), negotiation.vanilla(),
                    NeoForgeVersion.getVersion(), mods);
            writeRefusal(record, "configuration", negotiation.vanilla() ? "no-neoforge" : "channels",
                    details.reason().getString(), language, channels.stream().map(ResourceLocation::toString).toList(),
                    mods);
            return new DisconnectionDetails(Component.literal(text), details.report(), details.bugReportLink());
        }
        String reason = "hold".equals(record.reason) ? "hold" : reasonCode(details.reason());
        writeRefusal(record, "configuration", reason, details.reason().getString(), language, List.of(), List.of());
        return details;
    }

    /**
     * The hold: a whitelisted name with an offline account, arriving from an address it never used, waits for an
     * operator. Returns true when it refused the connection.
     */
    public static boolean hold(ServerConfigurationPacketListenerImpl listener) {
        ServerTools tools = ServerTools.active();
        if (tools == null || !ServerToolsConfig.HOLD.get()) {
            return false;
        }
        try {
            return tools.connections.applyHold(listener);
        } catch (Throwable t) {
            LOGGER.warn("CosmioCraft server tools: the hold check failed", t);
            return false;
        }
    }

    private boolean applyHold(ServerConfigurationPacketListenerImpl listener) {
        GameProfile profile = listener.getOwner();
        String name = profile.getName();
        if (!Accounts.OFFLINE.equals(Accounts.kind(profile.getId()))
                || !whitelist.contains(Accounts.nameKey(name))) {
            return false;
        }
        Connection connection = listener.getConnection();
        String address = Accounts.address(connection.getRemoteAddress());
        if (!connection.isConnected() || history.hasUsed(name, address)) {
            return false;
        }
        LoginRecord record = record(connection, name, profile.getId());
        if (record.refused) {
            return false;
        }
        record.reason = "hold";
        boolean tell = holds.add(name, address, Instant.now(), ALERT_QUIET);
        String language = ((ServerConfigurationAccessor) listener).cosmiocraft_server$clientInformation().language();
        listener.disconnect(Component.literal(Translations.text(language, "refusal.hold")));
        MinecraftServer server = tools.server();
        // Operators are told once per name and address in the quiet time; the command names the address, so an
        // approval lets in the attempt they were told about and no other.
        if (server != null && tell) {
            server.execute(() -> tools.tellOperators(operatorLanguage -> Component.literal(
                    Translations.text(operatorLanguage, "hold.operator_address", name, address, name, address))));
        }
        return true;
    }

    // Shared

    private LoginRecord record(Connection connection, String name, UUID uuid) {
        LoginRecord record = logins.get(connection);
        if (record == null) {
            record = new LoginRecord(Accounts.address(connection.getRemoteAddress()), Instant.now());
            logins.put(connection, record);
        }
        if (record.name == null) {
            record.name = name;
        }
        if (uuid != null) {
            record.uuid = uuid;
        }
        return record;
    }

    private void writeRefusal(LoginRecord record, String phase, String reason, String text, String language,
            List<String> channels, List<String> mods) {
        Instant now = Instant.now();
        record.refused = true;
        record.reason = reason;
        String account = Accounts.kind(record.uuid);
        boolean counted = !NOT_COUNTED.contains(reason) && !exempt(record.address)
                && !(COUNTED_UNVERIFIED.contains(reason) && Accounts.MICROSOFT.equals(account));
        if (!counted && quiet(reason + '\u0000' + Accounts.group(record.address), now, REFUSAL_QUIET)) {
            return;
        }
        tools.event(Event.of("refused", now)
                .put("address", record.address)
                .put("name", record.name)
                .put("uuid", record.uuid == null ? null : record.uuid.toString())
                .put("account", account)
                .put("phase", phase)
                .put("reason", reason)
                .put("text", text)
                .put("language", language)
                .put("channels", channels)
                .put("mods", mods));
        LOGGER.info("CosmioCraft: refused {} ({} account) from {} in the {} phase: {}{}",
                record.name == null ? "an unnamed client" : record.name, account, shownAddress(record.address),
                phase, reason, mods.isEmpty() ? "" : " (" + String.join(", ", mods) + ")");
        if (!counted) {
            return;
        }
        Instant until = throttle.recordRefusal(record.address, now, throttleSettings());
        if (until != null) {
            tools.event(Event.of("throttle", now)
                    .put("address", record.address)
                    .put("refusals", ServerToolsConfig.THROTTLE_REFUSALS.get())
                    .put("until", Json.time(until)));
            LOGGER.info("CosmioCraft: refusing new connections from {} until {} after {} refused connections",
                    shownAddress(record.address), Json.time(until), ServerToolsConfig.THROTTLE_REFUSALS.get());
        }
    }

    /**
     * Whether a note under the key was made within the quiet time; if not, it is made now. The notes stay few: old
     * ones go once there are many, and with {@link #NOTES} recent ones every further note counts as made.
     */
    private boolean quiet(String key, Instant now, Duration quiet) {
        synchronized (notes) {
            Instant last = notes.get(key);
            if (last != null && last.plus(quiet).isAfter(now)) {
                return true;
            }
            if (notes.size() >= NOTES) {
                // ALERT_QUIET is the longest quiet time: a note older than it limits nothing.
                notes.values().removeIf(time -> !time.plus(ALERT_QUIET).isAfter(now));
                if (notes.size() >= NOTES) {
                    return true;
                }
            }
            notes.put(key, now);
            return false;
        }
    }

    private static Throttle.Settings throttleSettings() {
        return new Throttle.Settings(ServerToolsConfig.THROTTLE.get(), ServerToolsConfig.THROTTLE_REFUSALS.get(),
                Duration.ofMinutes(ServerToolsConfig.THROTTLE_WINDOW_MINUTES.get()),
                Duration.ofMinutes(ServerToolsConfig.THROTTLE_BLOCK_MINUTES.get()));
    }

    private static boolean exempt(String address) {
        return ServerToolsConfig.THROTTLE_EXEMPT.get().contains(address);
    }

    /** The address for a log line, only when the server logs addresses (log-ips in server.properties). */
    private String shownAddress(String address) {
        MinecraftServer server = tools.server();
        return server == null || server.logIPs() ? address : "<address hidden by log-ips>";
    }

    /** A short code for a refusal reason, from the translation key of the game's text. */
    public static String reasonCode(Component reason) {
        if (!(reason.getContents() instanceof TranslatableContents translatable)) {
            return "other";
        }
        String key = translatable.getKey();
        if (key.startsWith("multiplayer.disconnect.banned")) {
            return "banned";
        }
        return switch (key) {
            case "multiplayer.disconnect.not_whitelisted" -> "not-whitelisted";
            case "multiplayer.disconnect.server_full" -> "server-full";
            case "multiplayer.disconnect.unverified_username" -> "unverified";
            case "multiplayer.disconnect.authservers_down" -> "auth-servers-down";
            case "multiplayer.disconnect.slow_login", "disconnect.timeout" -> "timeout";
            case "multiplayer.disconnect.duplicate_login" -> "duplicate";
            case "multiplayer.disconnect.incompatible", "multiplayer.disconnect.outdated_client" -> "incompatible";
            case "multiplayer.disconnect.unexpected_query_response" -> "protocol";
            case "multiplayer.disconnect.invalid_player_data" -> "invalid-data";
            default -> "other";
        };
    }

    /**
     * The channels that make NeoForge's negotiation fail, found by running NeoForge's public negotiator again on
     * the server's channel list (a private field, read once by reflection) and the client's. A client without
     * NeoForge has no channels, so its list is every channel the server requires.
     */
    static List<ResourceLocation> failingChannels(Map<ConnectionProtocol, Set<ModdedNetworkQueryComponent>> client) {
        Map<ConnectionProtocol, Map<ResourceLocation, PayloadRegistration<?>>> server = Registrations.get();
        Set<ResourceLocation> failing = new TreeSet<>();
        for (Map.Entry<ConnectionProtocol, Map<ResourceLocation, PayloadRegistration<?>>> protocol : server.entrySet()) {
            List<NegotiableNetworkComponent> serverSide = protocol.getValue().values().stream()
                    .map(NegotiableNetworkComponent::new).toList();
            List<NegotiableNetworkComponent> clientSide = client.getOrDefault(protocol.getKey(), Set.of()).stream()
                    .map(NegotiableNetworkComponent::new).toList();
            NegotiationResult result = NetworkComponentNegotiator.negotiate(serverSide, clientSide);
            if (!result.success()) {
                failing.addAll(result.failureReasons().keySet());
            }
        }
        return new ArrayList<>(failing);
    }

    /** The mods behind the channels: the server's display name when it has the mod, else the namespace. */
    static List<String> modNames(List<ResourceLocation> channels) {
        Set<String> names = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        for (ResourceLocation channel : channels) {
            String namespace = channel.getNamespace();
            names.add(ModList.get().getModContainerById(namespace)
                    .map(container -> container.getModInfo().getDisplayName())
                    .orElse(namespace));
        }
        return new ArrayList<>(names);
    }

    private static final class Registrations {
        private static Map<ConnectionProtocol, Map<ResourceLocation, PayloadRegistration<?>>> cached;

        @SuppressWarnings("unchecked")
        static synchronized Map<ConnectionProtocol, Map<ResourceLocation, PayloadRegistration<?>>> get() {
            if (cached == null) {
                try {
                    Field field = NetworkRegistry.class.getDeclaredField("PAYLOAD_REGISTRATIONS");
                    field.setAccessible(true);
                    cached = (Map<ConnectionProtocol, Map<ResourceLocation, PayloadRegistration<?>>>) field.get(null);
                } catch (ReflectiveOperationException | RuntimeException e) {
                    if (!registrationsWarned) {
                        registrationsWarned = true;
                        LOGGER.warn("CosmioCraft server tools: cannot read NeoForge's channel list; refusal texts "
                                + "will not name mods: {}", e.toString());
                    }
                    return Map.of();
                }
            }
            return cached;
        }
    }
}
