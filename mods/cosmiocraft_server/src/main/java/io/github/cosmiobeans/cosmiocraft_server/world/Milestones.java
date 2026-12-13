package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import io.github.cosmiobeans.cosmiocraft_server.files.AtomicFiles;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import io.github.cosmiobeans.cosmiocraft_server.net.Accounts;
import io.github.cosmiobeans.cosmiocraft_server.world.Records.Since;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.advancements.DisplayInfo;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.Level;
import org.slf4j.Logger;

/**
 * Players joining, leaving and changing dimension, and the milestones: the first arrival in each dimension, the
 * first earner of each advancement in the configured namespaces, and FTB Quests chapter completions. Every one is
 * an event; firsts also get one plain chat line in each player's language, at most one line every few seconds.
 * Server thread only.
 */
public final class Milestones {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final Duration ANNOUNCE_GAP = Duration.ofSeconds(5);
    private static final int ANNOUNCE_QUEUE = 10;
    private static final int SINCE_ITEMS = 3;

    private final ServerTools tools;
    private final Deque<Function<String, Component>> announcements = new ArrayDeque<>();
    private final Map<UUID, Instant> joinedAt = new HashMap<>();
    private Records records = new Records();
    private Path folder;
    private boolean keepRecords;
    private boolean keepPlayers;
    private Instant lastAnnouncement = Instant.EPOCH;
    /** Chapter titles in a player's language, from FTB Quests when it is loaded: (chapter id, language). */
    private volatile BiFunction<String, String, String> chapterTitles = (id, language) -> null;

    public Milestones(ServerTools tools) {
        this.tools = tools;
    }

    public Records records() {
        return records;
    }

    public void setChapterTitles(BiFunction<String, String, String> titles) {
        this.chapterTitles = titles;
    }

    // Files

    /** Reads the world's records; called at startup, before players can join. */
    public void load(Path worldFolder) {
        folder = worldFolder;
        records = new Records();
        joinedAt.clear();
        announcements.clear();
        keepRecords = !readInto(folder.resolve("records.json"), records::readRecords);
        keepPlayers = !readInto(folder.resolve("players.json"), records::readPlayers);
    }

    /** Reads a file of this mod; false when it is in a format this version does not know or cannot be read. */
    static boolean readInto(Path file, java.util.function.Consumer<com.google.gson.JsonObject> reader) {
        try {
            String text = AtomicFiles.read(file);
            if (!Records.readable(text)) {
                LOGGER.warn("CosmioCraft server tools: {} is in a format this version does not know; it is kept "
                        + "as it is and not updated", file);
                return false;
            }
            if (text != null) {
                reader.accept(Json.parseObject(text));
            }
            return true;
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft server tools: cannot read {}; it is not updated: {}", file, e.toString());
            return false;
        }
    }


    public void flush(boolean force) {
        if (folder == null) {
            return;
        }
        if (records.takeRecordsDirty() && !keepRecords) {
            tools.writeFile(folder.resolve("records.json"), records.recordsJson());
        }
        if (records.takePlayersDirty() && !keepPlayers) {
            tools.writeFile(folder.resolve("players.json"), records.playersJson());
        }
    }

    // Players

    public void onJoin(ServerPlayer player) {
        Instant now = Instant.now();
        String name = player.getGameProfile().getName();
        String address = Accounts.address(player.connection.getRemoteAddress());
        String language = player.clientInformation().language();
        joinedAt.put(player.getUUID(), now);
        tools.connections.joined(name, address, now);
        tools.event(Event.of("join", now)
                .put("name", name)
                .put("uuid", player.getUUID().toString())
                .put("address", address)
                .put("account", Accounts.kind(player.getUUID()))
                .put("language", language)
                .put("dimension", player.level().dimension().location().toString()));
        MinecraftServer server = player.getServer();
        Instant lastLeave = records.lastLeave(player.getUUID().toString());
        if (lastLeave != null) {
            sendSinceLine(player, records.since(lastLeave).stream()
                    .filter(item -> !quiet(server, item))
                    .toList());
        }
        arrived(player, player.level().dimension(), now);
        if (server != null) {
            tools.pregen.playersChanged(server, server.getPlayerCount());
        }
    }

    public void onLeave(ServerPlayer player) {
        Instant now = Instant.now();
        Instant joined = joinedAt.remove(player.getUUID());
        String name = player.getGameProfile().getName();
        tools.event(Event.of("leave", now)
                .put("name", name)
                .put("uuid", player.getUUID().toString())
                .put("dimension", player.level().dimension().location().toString())
                .put("sessionSeconds", joined == null ? null : Duration.between(joined, now).toSeconds()));
        records.left(player.getUUID().toString(), name, now);
        MinecraftServer server = player.getServer();
        if (server != null) {
            // The leaving player is still in the list while this event runs.
            tools.pregen.playersChanged(server, Math.max(0, server.getPlayerCount() - 1));
        }
    }

    public void onDimension(ServerPlayer player, ResourceKey<Level> from, ResourceKey<Level> to) {
        Instant now = Instant.now();
        tools.event(Event.of("dimension", now)
                .put("name", player.getGameProfile().getName())
                .put("uuid", player.getUUID().toString())
                .put("from", from.location().toString())
                .put("to", to.location().toString()));
        arrived(player, to, now);
    }

    private void arrived(ServerPlayer player, ResourceKey<Level> dimension, Instant now) {
        String id = dimension.location().toString();
        String name = player.getGameProfile().getName();
        Records.First first = records.firstArrival(id, name, player.getUUID().toString(), now);
        if (first == null) {
            return;
        }
        tools.event(Event.of("first-arrival", now)
                .put("dimension", id)
                .put("name", name)
                .put("uuid", player.getUUID().toString()));
        // Arriving in the overworld only means being the first to join; that is recorded, not announced.
        if (dimension != Level.OVERWORLD) {
            announce(language -> Translations.component(language, "first.dimension", Dimensions.name(language, id),
                    name));
        }
    }

    public void onAdvancement(ServerPlayer player, AdvancementHolder advancement) {
        ResourceLocation id = advancement.id();
        if (!ServerToolsConfig.ADVANCEMENT_NAMESPACES.get().contains(id.getNamespace())) {
            return;
        }
        Instant now = Instant.now();
        Component title = advancement.value().display().map(DisplayInfo::getTitle)
                .orElse(Component.literal(id.toString()));
        String name = player.getGameProfile().getName();
        Records.First first = records.firstAdvancement(id.toString(), title.getString(), name,
                player.getUUID().toString(), now);
        tools.event(Event.of("advancement", now)
                .put("id", id.toString())
                .put("title", title.getString())
                .put("name", name)
                .put("uuid", player.getUUID().toString())
                .put("first", first != null));
        // Advancements the game itself does not announce (tab roots, announce_to_chat false) are recorded quietly.
        if (first != null && advancement.value().display().map(DisplayInfo::shouldAnnounceChat).orElse(false)) {
            announce(language -> Translations.component(language, "first.advancement", title, name));
        }
    }

    /** A party completed a quest chapter (FTB Quests). */
    public void onChapter(String chapterId, String title, String partyId, String partyName, List<String> members,
            Instant time) {
        Records.Chapter chapter = records.chapterCompleted(chapterId, title, partyId, partyName, members, time);
        JsonObject party = new JsonObject();
        party.addProperty("id", partyId);
        party.addProperty("name", partyName);
        tools.event(Event.of("chapter", time)
                .put("chapter", chapterId)
                .put("title", title)
                .put("party", party)
                .put("members", members)
                .put("first", chapter.first()));
        if (chapter.first()) {
            announce(language -> Translations.component(language, "first.chapter",
                    chapterTitle(chapterId, title, language), partyName));
        }
    }

    private String chapterTitle(String id, String fallback, String language) {
        String title = chapterTitles.apply(id, language);
        return title == null || title.isBlank() ? fallback : title;
    }

    // Chat

    private void announce(Function<String, Component> line) {
        if (!ServerToolsConfig.ANNOUNCE_FIRSTS.get()) {
            return;
        }
        if (announcements.size() >= ANNOUNCE_QUEUE) {
            LOGGER.debug("CosmioCraft server tools: too many announcements at once; one is skipped");
            return;
        }
        announcements.addLast(line);
    }

    /** Sends at most one announcement every few seconds. */
    public void tick(MinecraftServer server, Instant now) {
        if (announcements.isEmpty() || Duration.between(lastAnnouncement, now).compareTo(ANNOUNCE_GAP) < 0) {
            return;
        }
        lastAnnouncement = now;
        Function<String, Component> line = announcements.removeFirst();
        for (ServerPlayer player : new ArrayList<>(server.getPlayerList().getPlayers())) {
            player.sendSystemMessage(line.apply(player.clientInformation().language()));
        }
    }

    private void sendSinceLine(ServerPlayer player, List<Since> items) {
        if (items.isEmpty()) {
            return;
        }
        String language = player.clientInformation().language();
        MutableComponent list = Component.empty();
        int shown = Math.min(SINCE_ITEMS, items.size());
        for (int i = 0; i < shown; i++) {
            if (i > 0) {
                list.append(Component.literal(Translations.text(language, "since.separator")));
            }
            list.append(sinceItem(player.getServer(), items.get(i), language));
        }
        if (items.size() > shown) {
            list.append(Component.literal(Translations.text(language, "since.separator")));
            list.append(Component.literal(Translations.text(language, "since.more", items.size() - shown)));
        }
        player.sendSystemMessage(Translations.component(language, "since.line", list));
    }

    private Component sinceItem(MinecraftServer server, Since item, String language) {
        return switch (item.kind()) {
            case "dimension" -> Translations.component(language, "since.dimension",
                    Dimensions.name(language, item.key()), item.who());
            case "advancement" -> Translations.component(language, "since.advancement",
                    advancementTitle(server, item.key(), item.title()), item.who());
            default -> Translations.component(language, "since.chapter",
                    chapterTitle(item.key(), item.title(), language), item.who());
        };
    }

    /** An advancement first that is recorded but not announced, so it stays out of the "since" line too. */
    private static boolean quiet(MinecraftServer server, Since item) {
        if (!"advancement".equals(item.kind()) || server == null) {
            return false;
        }
        ResourceLocation location = ResourceLocation.tryParse(item.key());
        AdvancementHolder holder = location == null ? null : server.getAdvancements().get(location);
        return holder != null && !holder.value().display().map(DisplayInfo::shouldAnnounceChat).orElse(false);
    }

    /** The advancement's title as a component the player's game translates; the recorded text when it is gone. */
    private static Component advancementTitle(MinecraftServer server, String id, String recorded) {
        ResourceLocation location = ResourceLocation.tryParse(id);
        AdvancementHolder holder = server == null || location == null ? null : server.getAdvancements().get(location);
        if (holder != null && holder.value().display().isPresent()) {
            return holder.value().display().get().getTitle();
        }
        return Component.literal(recorded == null ? id : recorded);
    }

    /** Players for the state snapshot. */
    public JsonArray playersJson(MinecraftServer server) {
        JsonArray players = new JsonArray();
        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            JsonObject item = new JsonObject();
            item.addProperty("name", player.getGameProfile().getName());
            item.addProperty("uuid", player.getUUID().toString());
            item.addProperty("account", Accounts.kind(player.getUUID()));
            item.addProperty("language", player.clientInformation().language());
            item.addProperty("address", Accounts.address(player.connection.getRemoteAddress()));
            item.addProperty("dimension", player.level().dimension().location().toString());
            item.addProperty("x", Math.round(player.getX() * 10) / 10.0);
            item.addProperty("y", Math.round(player.getY() * 10) / 10.0);
            item.addProperty("z", Math.round(player.getZ() * 10) / 10.0);
            Instant joined = joinedAt.get(player.getUUID());
            item.addProperty("joined", Json.time(joined));
            players.add(item);
        }
        return players;
    }

    /** Dimension names for chat lines. */
    public static final class Dimensions {
        private Dimensions() {
        }

        /** The translated name for vanilla's dimensions; otherwise the id's path, made readable ("Moon orbit"). */
        public static String name(String language, String id) {
            String key = "dimension." + id.replace(':', '.');
            if (Translations.has("cosmiocraft_server." + key)) {
                return Translations.text(language, key);
            }
            String path = id.contains(":") ? id.substring(id.indexOf(':') + 1) : id;
            path = path.substring(path.lastIndexOf('/') + 1).replace('_', ' ').trim();
            if (path.isEmpty()) {
                return id;
            }
            return path.substring(0, 1).toUpperCase(Locale.ROOT) + path.substring(1);
        }
    }
}
