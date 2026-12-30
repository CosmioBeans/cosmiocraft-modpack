package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.session.ServerFacts;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionNumbers;
import io.github.cosmiobeans.cosmiocraft.integration.LunarEvents;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.OptionalLong;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.core.Holder;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.biome.Biome;
import net.neoforged.neoforge.common.Tags;
import org.joml.Vector2i;

/**
 * The pause menu's deck: a strip of the band's own look that lies on the band, across the window, with up to three
 * sections side by side, as wide and as high as each other, a line between two of them. The sections stand over the
 * row of buttons and are together at least as wide as it ({@link #columns}).
 *
 * <p>On the left the place ({@link SkyPanel}): the dimension and its biome, in the Overworld the sky as a picture
 * with the sun or the moon on its way, the weather and the night's event ({@link SkyScene}), and the world's time of
 * day with its day and how long until the night or the day. In the middle the music player ({@link MusicPanel}). On
 * the right the visit ({@link SessionPanel}), in three rows as the place has: the world's name or the server's with
 * its players, and at the row's end the server's load on a bare meter ({@link ServerFacts}); what was done in the
 * visit ({@link SessionNumbers}), each number under an item; and the local time, with what the server tells last at
 * the row's end, in words: its pack in amber where it is not this game's, and otherwise its restart or its next
 * backup, whichever comes first ({@link #planned}). A restart within {@link #SOON_SECONDS} seconds is amber too.
 *
 * <p>A section there is nothing of leaves its place to the others: without music the place and the visit share the
 * deck, and with the facts switched off the music player has it alone. In a window too narrow for all of them the
 * visit is left out, and then the place.
 *
 * <p>A dimension is named by the text {@code cosmiocraft.dimension.<namespace>.<path>}, which the mod has for the
 * dimensions of the pack, and otherwise by its id's words. A biome is named by the game's own text for it.
 */
final class PauseFacts {
    /** Ticks in a day of the game, and in one of its hours; a day starts at six in the morning. */
    private static final long DAY = 24000;
    private static final long HOUR = 1000;
    /** The deck's room over and under its sections, and between two of them, where the line is. */
    private static final int DECK_PAD = 8;
    private static final int GUTTER = 17;
    /** The least room between the sections and the window's sides, and the least width of a section. */
    private static final int DECK_SIDE = 10;
    static final int LEAST_COLUMN = 120;
    /** A name under the mouse keeps this far from the window's sides, and stands this far over the mouse. */
    private static final int NAME_SIDE = 6;
    private static final int NAME_OVER = 6;
    /** A restart this near is written in amber. */
    static final long SOON_SECONDS = 5 * 60;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT);

    /** A moment of a world: its day, the first being 1, and the time of that day. */
    record Clock(long day, int hour, int minute) {
    }

    private PauseFacts() {
    }

    static Clock clock(long dayTime) {
        long ticks = Math.floorMod(dayTime, DAY);
        return new Clock(Math.floorDiv(dayTime, DAY) + 1, (int) ((ticks / HOUR + 6) % 24), (int) (ticks % HOUR * 60 / HOUR));
    }

    /** A name from an id's path: {@code the_deep_end} is "The Deep End". */
    static String plainName(String path) {
        StringBuilder name = new StringBuilder();
        for (String word : path.replace('/', '_').split("_")) {
            if (!word.isEmpty()) {
                name.append(name.isEmpty() ? "" : " ").append(word.substring(0, 1).toUpperCase(Locale.ROOT))
                        .append(word.substring(1));
            }
        }
        return name.toString();
    }

    /** A time of day as this computer writes one. Spaces that the game's font has no letter for become plain ones. */
    static String written(LocalTime time) {
        return time.format(TIME).replace('\u202f', ' ').replace('\u00a0', ' ');
    }

    /** The sections' places: the left edge of the first, the width of each, and how many there are. */
    record Columns(int left, int column, int count) {
        int x(int index) {
            return left + index * (column + GUTTER);
        }

        /** The left edge of the line before a section that is not the first. */
        int line(int index) {
            return x(index) - GUTTER / 2 - 1;
        }
    }

    /** The widest a section of {@code count} can be in a window of that width. */
    static int most(int width, int count) {
        return (width - 2 * DECK_SIDE - (count - 1) * GUTTER) / count;
    }

    /**
     * The places for {@code count} sections, the widest of which needs {@code need}, in the middle of a window of
     * that width: each as wide as that one needs, wider where the row of buttons under them is wider than they are
     * together, and never wider than the window holds.
     */
    static Columns columns(int width, int count, int need, int rowWidth) {
        int gutters = (count - 1) * GUTTER;
        int column = Math.min(most(width, count), Math.max(need, (rowWidth - gutters) / count));
        return new Columns((width - column * count - gutters) / 2, column, count);
    }

    /**
     * Draws the deck; {@code facts} is whether the place and the visit are shown beside the music player, and
     * {@code rowWidth} the width of the row of buttons on the band. Returns what the part under the mouse, at
     * {@code mouseX}, {@code mouseY} in the menu's units, is named, for {@link #name}.
     */
    static List<Component> draw(GuiGraphics graphics, Font font, Minecraft minecraft, int width, int height, boolean facts,
            MusicPanel music, int rowWidth, int mouseX, int mouseY) {
        List<Instrument> sections = new ArrayList<>();
        if (facts) {
            sky(minecraft).ifPresent(sections::add);
        }
        if (music.measure(font)) {
            sections.add(music);
        }
        if (facts) {
            session(minecraft).ifPresent(sections::add);
        }
        while (sections.size() > 1 && most(width, sections.size()) < LEAST_COLUMN) {
            // The visit goes first, which is the last one, and the music player stays.
            sections.remove(sections.get(sections.size() - 1) == music ? 0 : sections.size() - 1);
        }
        if (sections.isEmpty()) {
            return List.of();
        }
        int need = 0;
        int high = 0;
        for (Instrument section : sections) {
            need = Math.max(need, section.width(font));
            high = Math.max(high, section.height(font));
        }
        Columns columns = columns(width, sections.size(), need, rowWidth);
        int bottom = height - MenuLook.BAND;
        int top = bottom - high - 2 * DECK_PAD;
        graphics.fill(0, top, width, top + 1, MenuLook.LINE);
        graphics.fill(0, top + 1, width, bottom, MenuLook.GROUND);
        List<Component> name = List.of();
        for (int index = 0; index < sections.size(); index++) {
            if (index > 0) {
                graphics.fill(columns.line(index), top + DECK_PAD, columns.line(index) + 1, bottom - DECK_PAD, MenuLook.LINE);
            }
            List<Component> under = sections.get(index).draw(graphics, font, columns.x(index), top + DECK_PAD,
                    columns.column(), high, mouseX, mouseY);
            if (!under.isEmpty()) {
                name = under;
            }
        }
        return name;
    }

    /** Draws what the part under the mouse is named, over the mouse and inside the window. */
    static void name(GuiGraphics graphics, Font font, List<Component> name, int width, int mouseX, int mouseY) {
        if (name.isEmpty()) {
            return;
        }
        graphics.renderTooltip(font, name.stream().map(Component::getVisualOrderText).toList(),
                (screenWidth, screenHeight, x, y, tipWidth, tipHeight) -> new Vector2i(
                        Math.max(NAME_SIDE, Math.min(x - tipWidth / 2, width - tipWidth - NAME_SIDE)),
                        y - tipHeight - NAME_OVER),
                mouseX, mouseY);
    }

    private static Optional<SkyPanel> sky(Minecraft minecraft) {
        ClientLevel level = minecraft.level;
        LocalPlayer player = minecraft.player;
        if (level == null || player == null) {
            return Optional.empty();
        }
        MenuLine place = place(level, player);
        Clock clock = clock(level.getDayTime());
        Component day = Component.translatable("cosmiocraft.pause.day", clock.day());
        if (level.dimensionType().hasFixedTime()) {
            return Optional.of(new SkyPanel(place, Optional.empty(), new MenuLine().strong(day), new MenuLine(), List.of()));
        }
        MenuLine time = new MenuLine().strong(Component.literal(written(LocalTime.of(clock.hour(), clock.minute()))))
                .fact().soft(day);
        if (level.dimension() != Level.OVERWORLD) {
            return Optional.of(new SkyPanel(place, Optional.empty(), time, new MenuLine(), List.of()));
        }
        // The Overworld's sky: the weather where the player stands, the moon, and the next turn of day and night.
        String falls = switch (level.getBiome(player.blockPosition()).value().getPrecipitationAt(player.blockPosition())) {
            case RAIN -> "rain";
            case SNOW -> "snow";
            case NONE -> "";
        };
        String weather = SkyFacts.weather(level.isRaining(), level.isThundering(), falls);
        ResourceLocation event = LunarEvents.current(level);
        boolean eventful = event != null && !event.equals(LunarEvents.NO_EVENT);
        Component moon = eventful ? eventName(event) : Component.translatable(SkyFacts.moon(level.getMoonPhase()));
        SkyScene scene = new SkyScene(level.getDayTime(), SkyFacts.kind(weather), level.getMoonPhase(),
                eventful ? SkyPictures.moonlight(event.getPath()) : SkyPictures.MOONLIGHT,
                eventful ? Optional.of(moon) : Optional.empty());
        SkyFacts.Turn turn = SkyFacts.turn(level.getDayTime());
        MenuLine until = new MenuLine().soft(Component.translatable(
                turn.toNight() ? "cosmiocraft.pause.nightIn" : "cosmiocraft.pause.dayIn",
                Component.translatable("cosmiocraft.pause.minutes", turn.minutes())));
        return Optional.of(new SkyPanel(place, Optional.of(scene), time, until,
                List.of(Component.translatable(weather), moon)));
    }

    /** The night's event of Enhanced Celestials by its own name. */
    private static Component eventName(ResourceLocation event) {
        String key = Util.makeDescriptionId("lunar.event", event);
        return I18n.exists(key) ? Component.translatable(key) : Component.literal(plainName(event.getPath()));
    }

    private static MenuLine place(ClientLevel level, LocalPlayer player) {
        ResourceLocation dimension = level.dimension().location();
        String key = "cosmiocraft.dimension." + dimension.getNamespace() + "." + dimension.getPath();
        MenuLine line = new MenuLine()
                .strong(I18n.exists(key) ? Component.translatable(key) : Component.literal(plainName(dimension.getPath())));
        Holder<Biome> biome = level.getBiome(player.blockPosition());
        Optional<String> name = biome.unwrapKey().map(id -> Util.makeDescriptionId("biome", id.location())).filter(I18n::exists);
        return name.isEmpty() || biome.is(Tags.Biomes.IS_VOID) ? line : line.fact().soft(Component.translatable(name.get()));
    }

    private static Optional<SessionPanel> session(Minecraft minecraft) {
        if (minecraft.level == null || minecraft.player == null) {
            return Optional.empty();
        }
        boolean onServer = minecraft.getConnection() != null && minecraft.getSingleplayerServer() == null;
        MenuLine local = new MenuLine().fact(Component.translatable("cosmiocraft.pause.label.localTime"))
                .strong(Component.literal(written(LocalTime.now())));
        return Optional.of(new SessionPanel(where(minecraft), onServer ? load() : new MenuLine(),
                SessionNumbers.session().map(PauseFacts::deeds).orElse(List.of()), local,
                onServer ? told() : new MenuLine()));
    }

    /** A length of time in the menu's words: minutes under an hour, hours and minutes from there. */
    private static Component span(long minutes) {
        return minutes < 60 ? Component.translatable("cosmiocraft.pause.minutes", minutes)
                : Component.translatable("cosmiocraft.pause.hours", minutes / 60, minutes % 60);
    }

    /** The items that stand for the session's numbers. They are made once the game has its items. */
    private static final class Deeds {
        static final ItemStack TRAVELED = new ItemStack(Items.IRON_BOOTS);
        static final ItemStack MINED = new ItemStack(Items.IRON_PICKAXE);
        static final ItemStack MOBS = new ItemStack(Items.IRON_SWORD);
        static final ItemStack DEATHS = new ItemStack(Items.SKELETON_SKULL);
    }

    /** What the visit added to the player's statistics: each number with its item, none of them left out. */
    private static List<SessionPanel.Deed> deeds(SessionNumbers.Totals totals) {
        return List.of(
                new SessionPanel.Deed(Deeds.TRAVELED, Component.translatable("cosmiocraft.pause.name.traveled"),
                        way(totals.meters())),
                new SessionPanel.Deed(Deeds.MINED, Component.translatable("cosmiocraft.pause.name.mined"),
                        count(totals.mined())),
                new SessionPanel.Deed(Deeds.MOBS, Component.translatable("cosmiocraft.pause.name.mobs"),
                        count(totals.mobs())),
                new SessionPanel.Deed(Deeds.DEATHS, Component.translatable("cosmiocraft.pause.name.deaths"),
                        count(totals.deaths())));
    }

    /** A count as this computer writes one: 1,482 or 1.482. */
    static Component count(long count) {
        return Component.literal(String.format("%,d", count));
    }

    /** A way in meters under a kilometer, and in kilometers with one decimal, as this computer writes one, from there. */
    static Component way(long meters) {
        return meters < 1000 ? Component.translatable("cosmiocraft.pause.meters", meters)
                : Component.translatable("cosmiocraft.pause.kilometers", String.format("%.1f", kilometers(meters)));
    }

    /** Kilometers in tenths, the last one never rounded up: 1999 m is 1.9 km. */
    static double kilometers(long meters) {
        return meters / 100 / 10.0;
    }

    /** The server's load as a bare meter, which the mouse names with its share. Empty where it tells none. */
    private static MenuLine load() {
        MenuLine line = new MenuLine();
        ServerFacts.load().ifPresent(load -> line.fact(Component.translatable("cosmiocraft.pause.label.load")
                .append(" ").append(Component.translatable("cosmiocraft.pause.percent", load))).part(new Meter(load)));
        return line;
    }

    /** What a server has planned next. */
    enum Planned {
        RESTART, BACKUP, NOTHING
    }

    /** The restart or the backup, whichever comes first; the restart where both come at once. */
    static Planned planned(OptionalLong restartInSeconds, OptionalLong backupInSeconds) {
        if (restartInSeconds.isPresent()
                && (backupInSeconds.isEmpty() || restartInSeconds.getAsLong() <= backupInSeconds.getAsLong())) {
            return Planned.RESTART;
        }
        return backupInSeconds.isPresent() ? Planned.BACKUP : Planned.NOTHING;
    }

    /** Whole minutes until something planned, never less than one: "in 0 min" tells nothing. */
    static long minutesUntil(long seconds) {
        return Math.max(1, seconds / 60);
    }

    /**
     * The one thing a server tells last, in words: its pack in amber where it is not this game's, with this game's
     * under the mouse, and otherwise what it has planned next. Empty where it tells neither.
     */
    private static MenuLine told() {
        Optional<String> mine = CosmioCraft.identity().version();
        Optional<String> pack = ServerFacts.pack();
        if (pack.isPresent() && mine.isPresent() && !mine.get().equals(pack.get())) {
            return new MenuLine()
                    .fact(Component.translatable("cosmiocraft.pause.label.yourPack").append(" " + mine.get()))
                    .warning(Component.translatable("cosmiocraft.pause.label.serverPack").append(" " + pack.get()));
        }
        OptionalLong restart = ServerFacts.restartInSeconds();
        OptionalLong backup = ServerFacts.backupInSeconds();
        return switch (planned(restart, backup)) {
            case RESTART -> {
                Component words = Component.translatable("cosmiocraft.pause.restartIn",
                        span(minutesUntil(restart.getAsLong())));
                yield restart.getAsLong() <= SOON_SECONDS ? new MenuLine().warning(words) : new MenuLine().soft(words);
            }
            case BACKUP -> new MenuLine().soft(Component.translatable("cosmiocraft.pause.backupIn",
                    span(minutesUntil(backup.getAsLong()))));
            case NOTHING -> new MenuLine();
        };
    }

    /** The world's name, or the server's as the player's list has it, with the players there. */
    private static MenuLine where(Minecraft minecraft) {
        ClientPacketListener connection = minecraft.getConnection();
        MenuLine line = new MenuLine();
        if (connection == null) {
            return line;
        }
        IntegratedServer own = minecraft.getSingleplayerServer();
        ServerData server = minecraft.getCurrentServer();
        String name = own != null ? own.getWorldData().getLevelName() : server != null ? server.name : "";
        if (!name.isBlank()) {
            line.strong(Component.literal(name));
        }
        int players = connection.getOnlinePlayers().size();
        if (own == null || players > 1) {
            line.fact().soft(players == 1 ? Component.translatable("cosmiocraft.pause.players.one")
                    : Component.translatable("cosmiocraft.pause.players", players));
        }
        return line;
    }
}
