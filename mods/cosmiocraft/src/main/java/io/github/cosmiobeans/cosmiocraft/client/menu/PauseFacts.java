package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.core.Holder;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.biome.Biome;
import net.neoforged.neoforge.common.Tags;

/**
 * What the pause menu says above its band. On the left, from the band up: the place (the dimension and the biome) and
 * the world's day and time of day; the menu puts the music's row over them. On the right: the local time, how long
 * this visit to the world has lasted, and the world's name or the server's with its players and the delay to it. The
 * line next to the band is the strong one of each side. In a window too narrow for both sides, the left one stays.
 *
 * <p>A dimension is named by the text {@code cosmiocraft.dimension.<namespace>.<path>}, which the mod has for the
 * dimensions of the pack, and otherwise by its id's words. A biome is named by the game's own text for it.
 */
final class PauseFacts {
    /** Ticks in a day of the game, and in one of its hours; a day starts at six in the morning. */
    private static final long DAY = 24000;
    private static final long HOUR = 1000;
    /** The least room between the two sides. */
    private static final int GAP = 16;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT);

    private static volatile long joinedNanos = System.nanoTime();

    /** A moment of a world: its day, the first being 1, and the time of that day. */
    record Clock(long day, int hour, int minute) {
    }

    private PauseFacts() {
    }

    /** The player has entered a world: the session's length counts from now. */
    static void joined() {
        joinedNanos = System.nanoTime();
    }

    static Clock clock(long dayTime) {
        long ticks = Math.floorMod(dayTime, DAY);
        return new Clock(Math.floorDiv(dayTime, DAY) + 1, (int) ((ticks / HOUR + 6) % 24), (int) (ticks % HOUR * 60 / HOUR));
    }

    static long minutes(long nanos) {
        return Math.max(0, nanos) / 60_000_000_000L;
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

    /**
     * Draws both sides and returns how many lines the left one has. {@code over} is the width of what the menu puts
     * over the left side, which counts when the window is too narrow for both sides.
     */
    static int draw(GuiGraphics graphics, Font font, Minecraft minecraft, int width, int height, int over) {
        List<Component> left = left(minecraft);
        List<Component> right = right(minecraft);
        int leftWidth = Math.max(widest(font, left), over);
        int rightWidth = widest(font, right);
        for (int row = 0; row < left.size(); row++) {
            graphics.drawString(font, left.get(row), MenuLook.TEXT_SIDE, MenuLook.lineTop(font, height, row), color(row),
                    true);
        }
        if (2 * MenuLook.TEXT_SIDE + leftWidth + GAP + rightWidth > width) {
            return left.size();
        }
        for (int row = 0; row < right.size(); row++) {
            graphics.drawString(font, right.get(row), width - MenuLook.TEXT_SIDE - font.width(right.get(row)),
                    MenuLook.lineTop(font, height, row), color(row), true);
        }
        return left.size();
    }

    private static int color(int row) {
        return row == 0 ? MenuLook.TEXT : MenuLook.TEXT_SOFT;
    }

    private static int widest(Font font, List<Component> lines) {
        return lines.stream().mapToInt(font::width).max().orElse(0);
    }

    private static List<Component> left(Minecraft minecraft) {
        List<Component> lines = new ArrayList<>();
        ClientLevel level = minecraft.level;
        LocalPlayer player = minecraft.player;
        if (level != null && player != null) {
            lines.add(place(level, player));
            Clock clock = clock(level.getDayTime());
            lines.add(level.dimensionType().hasFixedTime() ? Component.translatable("cosmiocraft.pause.day", clock.day())
                    : Component.translatable("cosmiocraft.pause.dayAndTime", clock.day(),
                            written(LocalTime.of(clock.hour(), clock.minute()))));
        }
        return lines;
    }

    private static Component place(ClientLevel level, LocalPlayer player) {
        ResourceLocation dimension = level.dimension().location();
        String key = "cosmiocraft.dimension." + dimension.getNamespace() + "." + dimension.getPath();
        Component place = I18n.exists(key) ? Component.translatable(key) : Component.literal(plainName(dimension.getPath()));
        Holder<Biome> biome = level.getBiome(player.blockPosition());
        Optional<String> name = biome.unwrapKey().map(id -> Util.makeDescriptionId("biome", id.location())).filter(I18n::exists);
        return name.isEmpty() || biome.is(Tags.Biomes.IS_VOID) ? place : both(place, Component.translatable(name.get()));
    }

    private static List<Component> right(Minecraft minecraft) {
        List<Component> lines = new ArrayList<>();
        lines.add(Component.translatable("cosmiocraft.pause.localTime", written(LocalTime.now())));
        long minutes = minutes(System.nanoTime() - joinedNanos);
        lines.add(minutes == 0 ? Component.translatable("cosmiocraft.pause.playing.started")
                : Component.translatable("cosmiocraft.pause.playing", minutes < 60
                        ? Component.translatable("cosmiocraft.pause.minutes", minutes)
                        : Component.translatable("cosmiocraft.pause.hours", minutes / 60, minutes % 60)));
        where(minecraft).ifPresent(lines::add);
        return lines;
    }

    /** The world's name, or the server's as the player's list has it, with the players there and the delay to it. */
    private static Optional<Component> where(Minecraft minecraft) {
        ClientPacketListener connection = minecraft.getConnection();
        LocalPlayer player = minecraft.player;
        if (connection == null || player == null) {
            return Optional.empty();
        }
        IntegratedServer own = minecraft.getSingleplayerServer();
        ServerData server = minecraft.getCurrentServer();
        String name = own != null ? own.getWorldData().getLevelName() : server != null ? server.name : "";
        List<Component> parts = new ArrayList<>();
        if (!name.isBlank()) {
            parts.add(Component.literal(name));
        }
        int players = connection.getOnlinePlayers().size();
        if (own == null || players > 1) {
            parts.add(players == 1 ? Component.translatable("cosmiocraft.pause.players.one")
                    : Component.translatable("cosmiocraft.pause.players", players));
        }
        PlayerInfo self = connection.getPlayerInfo(player.getUUID());
        if (own == null && self != null && self.getLatency() > 0) {
            parts.add(Component.translatable("cosmiocraft.pause.ping", self.getLatency()));
        }
        return parts.stream().reduce(PauseFacts::both);
    }

    private static Component both(Component first, Component second) {
        return Component.translatable("cosmiocraft.pause.both", first, second);
    }
}
