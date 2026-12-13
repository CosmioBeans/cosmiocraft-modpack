package io.github.cosmiobeans.cosmiocraft.client.title;

import com.mojang.authlib.GameProfile;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionRecorder;
import io.github.cosmiobeans.cosmiocraft.status.StatusExtras;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.StringWidget;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.ServerList;
import net.minecraft.client.multiplayer.ServerStatusPinger;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.network.protocol.status.ServerStatus;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.internal.BrandingControl;
import org.slf4j.Logger;

/**
 * The title screen's CosmioCraft lines. At the top, one quiet line about the server the CosmioCraft app put in the
 * game's server list ("CosmioCraft server: online, 3 playing: Ana, Beto, Caro") with a Join button, and, when the
 * server's status answer carries the CosmioCraft server tools' object, a second line with the server's pack version
 * and a planned restart. In the bottom right corner, the pack version above the copyright line. The server is asked with the game's own
 * status ping, as the server list does; nothing else is contacted.
 */
public final class TitleServerLine {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** A status answer is used again for this long before the server is asked again. */
    private static final Duration REUSE = Duration.ofSeconds(30);
    private static final Duration GIVE_UP = Duration.ofSeconds(10);
    private static final int GRAY = 0xA0A0A0;
    private static final ExecutorService PINGS = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "CosmioCraft server status");
        thread.setDaemon(true);
        return thread;
    });
    private static final ServerStatusPinger PINGER = new ServerStatusPinger();
    private static volatile Ping last;

    private enum State {
        CHECKING, ONLINE, OFFLINE
    }

    /** One status request: the copy of the server entry the game's pinger fills in. */
    private static final class Ping {
        final String address;
        final ServerData data;
        final Instant started = Instant.now();
        volatile State state = State.CHECKING;

        Ping(ServerData entry) {
            this.address = entry.ip;
            this.data = new ServerData(entry.name, entry.ip, ServerData.Type.OTHER);
        }
    }

    private TitleServerLine() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(TitleServerLine::onInit);
        NeoForge.EVENT_BUS.addListener(TitleServerLine::onClientTick);
    }

    /** The pack version the last status answer from {@code address} named, if it named one. */
    public static Optional<String> lastKnownPack(String address) {
        Ping ping = last;
        if (address == null || ping == null || !ping.address.equals(address)) {
            return Optional.empty();
        }
        return info(ping).flatMap(StatusExtras.ServerInfo::pack);
    }

    // ---------------------------------------------------------------- widgets

    private static Widgets widgets;

    private record Widgets(TitleScreen screen, ServerData entry, StringWidget status, Button join, StringWidget extra,
            StringWidget version) {
    }

    private static void onInit(ScreenEvent.Init.Post event) {
        if (!(event.getScreen() instanceof TitleScreen screen)) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        Font font = minecraft.font;
        StringWidget version = new StringWidget(versionText(), font).alignLeft();
        event.addListener(version);
        ServerData entry = appServer(minecraft).orElse(null);
        if (entry == null) {
            widgets = new Widgets(screen, null, null, null, null, version);
        } else {
            StringWidget status = new StringWidget(Component.empty(), font);
            StringWidget extra = new StringWidget(Component.empty(), font).setColor(GRAY);
            Button join = Button.builder(Component.translatable("cosmiocraft.title.join"), button -> join(minecraft, screen, entry))
                    .size(Math.max(50, font.width(Component.translatable("cosmiocraft.title.join")) + 16), 20).build();
            event.addListener(status);
            event.addListener(extra);
            event.addListener(join);
            widgets = new Widgets(screen, entry, status, join, extra, version);
            Ping ping = last;
            if (ping == null || !ping.address.equals(entry.ip) || ping.state == State.CHECKING && Duration.between(ping.started, Instant.now()).compareTo(GIVE_UP) > 0
                    || Duration.between(ping.started, Instant.now()).compareTo(REUSE) > 0) {
                startPing(entry);
            }
        }
        update();
    }

    private static Component versionText() {
        return CosmioCraft.identity().version()
                .map(v -> Component.translatable("cosmiocraft.title.version", v))
                .orElseGet(() -> Component.translatable("cosmiocraft.title.version_unknown"));
    }

    /** The first entry of the game's server list named as the app names its server. */
    private static Optional<ServerData> appServer(Minecraft minecraft) {
        try {
            ServerList list = new ServerList(minecraft);
            list.load();
            for (int i = 0; i < list.size(); i++) {
                ServerData data = list.get(i);
                if (SessionRecorder.APP_SERVER_NAME.equals(data.name) && !data.ip.isBlank()) {
                    return Optional.of(data);
                }
            }
        } catch (RuntimeException e) {
            LOGGER.warn("CosmioCraft: can't read the server list", e);
        }
        return Optional.empty();
    }

    private static void startPing(ServerData entry) {
        Ping ping = new Ping(entry);
        last = ping;
        PINGS.execute(() -> {
            try {
                PINGER.pingServer(ping.data, () -> {
                }, () -> ping.state = State.ONLINE);
            } catch (Exception e) {
                // Netty rethrows a refused connection as a checked exception the method doesn't declare.
                LOGGER.debug("CosmioCraft: can't ping {}", ping.address, e);
                ping.state = State.OFFLINE;
            }
        });
    }

    private static void join(Minecraft minecraft, TitleScreen screen, ServerData entry) {
        SessionRecorder recorder = SessionRecorder.get();
        if (recorder != null) {
            recorder.joiningAddress(entry.ip);
        }
        ConnectScreen.startConnecting(screen, minecraft, ServerAddress.parseString(entry.ip), entry, false, null);
    }

    // ---------------------------------------------------------------- every tick

    private static void onClientTick(ClientTickEvent.Post event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (widgets == null) {
            return;
        }
        if (minecraft.screen != widgets.screen()) {
            PINGER.removeAll();
            Ping ping = last;
            if (ping != null && ping.state == State.CHECKING) {
                last = null;
            }
            widgets = null;
            return;
        }
        PINGER.tick();
        Ping ping = last;
        if (ping != null && ping.state == State.CHECKING) {
            if (cantConnect(ping.data.motd) || Duration.between(ping.started, Instant.now()).compareTo(GIVE_UP) > 0) {
                ping.state = State.OFFLINE;
            }
        }
        update();
    }

    private static boolean cantConnect(Component motd) {
        return motd != null && motd.getContents() instanceof TranslatableContents t && t.getKey().equals("multiplayer.status.cannot_connect");
    }

    /** Puts the current texts in the widgets and lays them out. */
    private static void update() {
        Widgets w = widgets;
        if (w == null) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        Font font = minecraft.font;
        int width = w.screen().width;
        int height = w.screen().height;
        // Above the copyright line and NeoForge's lines there: on the left, a third line would meet the language button.
        int[] aboveCopyright = {0};
        BrandingControl.forEachAboveCopyrightLine((index, line) -> aboveCopyright[0]++);
        w.version().setWidth(font.width(w.version().getMessage()));
        w.version().setHeight(font.lineHeight);
        w.version().setPosition(width - w.version().getWidth() - 2, height - (10 + (aboveCopyright[0] + 1) * (font.lineHeight + 1)));
        if (w.entry() == null) {
            return;
        }
        Ping ping = last;
        State state = ping == null ? State.CHECKING : ping.state;
        int room = width - 8 - w.join().getWidth() - 6;
        Component status = statusText(state, ping, font, room);
        w.status().setMessage(status);
        w.status().setWidth(font.width(status));
        w.status().setHeight(font.lineHeight);
        w.join().active = state == State.ONLINE;
        w.join().visible = state == State.ONLINE;
        int total = w.status().getWidth() + (w.join().visible ? 6 + w.join().getWidth() : 0);
        int left = (width - total) / 2;
        w.status().setPosition(left, 7);
        w.join().setPosition(left + w.status().getWidth() + 6, 1);
        Component extra = state == State.ONLINE ? extraText(ping) : Component.empty();
        boolean showExtra = !extra.getString().isEmpty() && font.width(extra) <= width - 8;
        w.extra().visible = showExtra;
        w.extra().setMessage(extra);
        w.extra().setWidth(font.width(extra));
        w.extra().setHeight(font.lineHeight);
        w.extra().setPosition((width - w.extra().getWidth()) / 2, 22);
    }

    /** "CosmioCraft server: online, 3 playing: Ana, Beto, Caro", shortened to {@code room} pixels. */
    static Component statusText(State state, Ping ping, Font font, int room) {
        if (state == State.CHECKING) {
            return Component.translatable("cosmiocraft.title.server.checking");
        }
        if (state == State.OFFLINE) {
            return Component.translatable("cosmiocraft.title.server.offline");
        }
        ServerStatus.Players players = ping.data.players;
        if (players == null) {
            return Component.translatable("cosmiocraft.title.server.online");
        }
        if (players.online() <= 0) {
            return Component.translatable("cosmiocraft.title.server.empty");
        }
        List<String> names = new ArrayList<>();
        for (GameProfile profile : players.sample()) {
            names.add(profile.getName());
        }
        if (names.isEmpty()) {
            return Component.translatable("cosmiocraft.title.server.count", players.online());
        }
        for (int shown = names.size(); shown >= 1; shown--) {
            Component text = Component.translatable("cosmiocraft.title.server.players", players.online(), namesText(names, shown, players.online()));
            if (font.width(text) <= room || shown == 1) {
                return text;
            }
        }
        return Component.translatable("cosmiocraft.title.server.count", players.online());
    }

    private static Component namesText(List<String> names, int shown, int online) {
        String list = String.join(", ", names.subList(0, shown));
        int more = online - shown;
        return more > 0 ? Component.translatable("cosmiocraft.title.server.more", list, more) : Component.literal(list);
    }

    /** "Server pack: CosmioCraft 1.2.2. Restart planned at 04:00.", from the server tools' object. */
    private static Component extraText(Ping ping) {
        Optional<StatusExtras.ServerInfo> info = info(ping);
        if (info.isEmpty()) {
            return Component.empty();
        }
        List<Component> parts = new ArrayList<>();
        info.get().pack().ifPresent(pack -> parts.add(Component.translatable("cosmiocraft.title.server.pack", pack)));
        if (info.get().maintenance()) {
            parts.add(Component.translatable("cosmiocraft.title.server.maintenance"));
        }
        info.get().restartAt().filter(at -> at.isAfter(Instant.now())).ifPresent(at ->
                parts.add(Component.translatable("cosmiocraft.title.server.restart", restartTime(at))));
        MutableComponent text = Component.empty();
        for (int i = 0; i < parts.size(); i++) {
            if (i > 0) {
                text.append(CommonComponents.SPACE);
            }
            text.append(parts.get(i));
        }
        return text;
    }

    private static Optional<StatusExtras.ServerInfo> info(Ping ping) {
        return ping == null ? Optional.empty() : StatusExtras.find(ping.data.players, ping.data.motd);
    }

    /** "04:00" within a day, with the date further ahead, in the game's language. */
    private static String restartTime(Instant at) {
        Locale locale = gameLocale();
        FormatStyle style = FormatStyle.SHORT;
        DateTimeFormatter format = Duration.between(Instant.now(), at).compareTo(Duration.ofHours(20)) < 0
                ? DateTimeFormatter.ofLocalizedTime(style) : DateTimeFormatter.ofLocalizedDateTime(style);
        return format.withLocale(locale).withZone(ZoneId.systemDefault()).format(at);
    }

    private static Locale gameLocale() {
        String code = Minecraft.getInstance().getLanguageManager().getSelected();
        return Locale.forLanguageTag(code.replace('_', '-'));
    }
}
