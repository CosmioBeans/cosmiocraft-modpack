package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.PlaceNames;
import io.github.cosmiobeans.cosmiocraft.client.map.WorldMapAt;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import io.github.cosmiobeans.cosmiocraft.client.players.PlayerPings;
import io.github.cosmiobeans.cosmiocraft.players.PlayerActionPayload;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Place;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Told;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import javax.annotation.Nullable;
import net.minecraft.client.InputType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractContainerWidget;
import net.minecraft.client.gui.components.PlayerFaceRenderer;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.network.PacketDistributor;

/**
 * The pause menu's list of the players online, at the top right: a field that says how many there are and opens and
 * closes with a click, and under it, while it is open, a row for each player in a list that scrolls. A row has the
 * player's face in a frame of the player's color, the name in that color, the world and how far away the player is. A
 * click on a row opens it: the health, the position, the connection, and buttons to write to the player, to see the
 * place on the map and to ping the player as Ping Wheel's key does ({@link PlayerPings}). One's own row comes first and
 * has a button for the next color instead. What the server doesn't tell is left out: one without the pack's mod tells
 * only who is online and the connection.
 *
 * <p>The list stays open or closed from one pause to the next. Everything is measured in the menus' units
 * ({@link MenuSpace}).
 */
final class PlayersPanel extends AbstractContainerWidget {
    static final int WIDTH = 178;
    static final int SIDE = 10;
    private static final int TOP = 10;
    private static final int HEAD = 20;
    private static final int PADDING = 7;
    private static final int ROW = 30;
    private static final int FACE = 16;
    private static final int LINE = 11;
    private static final int ACTION = 15;
    private static final int BETWEEN = 3;
    /** What an opened row adds: its facts, the buttons and the room around them. */
    private static final int UNDER_FACTS = 4;
    private static final int UNDER_ACTIONS = 7;
    private static final int BAR = 3;
    private static final int WHEEL = 15;
    /** The room kept to what stands under the panel. */
    private static final int ROOM = 8;
    private static final long PINGED_NANOS = 3_000_000_000L;
    private static final String CUT = "...";
    private static final PixelPicture DOWN = new PixelPicture(Map.of('n', MenuLook.TEXT_SOFT),
            "n.....n",
            "nn...nn",
            ".nn.nn.",
            "..nnn..",
            "...n...");
    private static final PixelPicture UP = new PixelPicture(Map.of('n', MenuLook.TEXT_SOFT),
            "...n...",
            "..nnn..",
            ".nn.nn.",
            "nn...nn",
            "n.....n");

    /** Kept from one pause to the next. */
    private static boolean open;
    @Nullable
    private static UUID chosen;

    private final Minecraft minecraft = Minecraft.getInstance();
    private final Fade opening = new Fade();
    private final Head head = new Head();
    private final Map<UUID, Row> rows = new HashMap<>();
    private List<Row> shown = List.of();
    private double scroll;
    private int listTop;
    private int listBottom;
    private int content;
    private boolean pulling;

    /** Something of the panel that is pressed as a button and drawn by the panel. */
    private abstract static class Part extends AbstractButton {
        final Fade fade = new Fade();

        Part(Component label) {
            super(0, 0, 0, 0, label);
        }

        @Override
        protected void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
            // The panel draws its parts.
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            defaultButtonNarrationText(output);
        }
    }

    private static final class Head extends Part {
        Head() {
            super(Component.translatable("cosmiocraft.players.title"));
        }

        @Override
        public void onPress() {
            open = !open;
        }
    }

    /** A player's row, with the buttons that show while it is open. */
    private final class Row extends Part {
        final UUID id;
        final boolean self;
        final Fade unfolding = new Fade();
        final MenuButton message;
        final MenuButton map;
        final MenuButton ping;
        final MenuButton color;
        PlayerInfo info;
        List<MenuButton> actions = List.of();
        long pingedAt;
        int high = ROW;

        Row(PlayerInfo info, boolean self) {
            super(Component.literal(info.getProfile().getName()));
            this.info = info;
            this.self = self;
            id = info.getProfile().getId();
            message = small("cosmiocraft.players.message", () -> minecraft.setScreen(new ChatScreen("/msg " + name() + " ")));
            map = small("cosmiocraft.players.map", () -> place().ifPresent(place ->
                    WorldMapAt.open(GlobalPos.of(place.dimension(), BlockPos.containing(place.position())), false)));
            ping = small("cosmiocraft.players.ping", () -> place().filter(place -> PlayerPings.ping(id, place))
                    .ifPresent(place -> pingedAt = System.nanoTime()));
            color = small("cosmiocraft.players.color", () ->
                    PacketDistributor.sendToServer(new PlayerActionPayload(PlayerActionPayload.COLOR, id)));
        }

        private MenuButton small(String label, Runnable action) {
            return new MenuButton(Component.translatable(label), MenuButton.Style.SMALL, pressed -> action.run());
        }

        @Override
        public void onPress() {
            chosen = id.equals(chosen) ? null : id;
        }

        String name() {
            return info.getProfile().getName();
        }

        Optional<Place> place() {
            return OtherPlayers.told(id).flatMap(Told::place);
        }

        /** The facts of an opened row: a name for each and its value. */
        List<Component[]> facts() {
            List<Component[]> facts = new ArrayList<>();
            OtherPlayers.told(id).ifPresent(told -> {
                facts.add(fact("health", Component.literal(Mth.ceil(told.health()) + " / " + Mth.ceil(told.mostHealth()))));
                facts.add(fact("position", told.place().map(place -> BlockPos.containing(place.position()))
                        .map(at -> Component.literal(at.getX() + ", " + at.getY() + ", " + at.getZ()))
                        .orElse(Component.translatable("cosmiocraft.players.hidden"))));
            });
            facts.add(fact("connection", Component.translatable("cosmiocraft.players.ms", info.getLatency())));
            return facts;
        }

        private static Component[] fact(String name, Component value) {
            return new Component[] {Component.translatable("cosmiocraft.players." + name), value};
        }

        /** Which buttons the row has now, and how high it is. */
        void measure() {
            List<MenuButton> now = new ArrayList<>();
            if (self) {
                if (minecraft.getConnection() != null && minecraft.getConnection().hasChannel(PlayerActionPayload.TYPE)) {
                    now.add(color);
                }
            } else {
                now.add(message);
                if (WorldMapAt.there() && place().isPresent()) {
                    now.add(map);
                }
                if (PlayerPings.there() && place().isPresent()) {
                    now.add(ping);
                }
            }
            actions = now;
            boolean waits = pingedAt != 0 && System.nanoTime() - pingedAt < PINGED_NANOS;
            ping.active = !waits;
            ping.setMessage(Component.translatable(waits ? "cosmiocraft.players.pinged" : "cosmiocraft.players.ping"));
            int facts = facts().size() * LINE + (now.isEmpty() ? 0 : UNDER_FACTS + ACTION) + UNDER_ACTIONS;
            high = ROW + Math.round(facts * unfolding.eased(id.equals(chosen)));
        }

        void draw(GuiGraphics graphics, Font font, boolean lit, int mouseX, int mouseY, float partialTick) {
            int x = getX();
            int y = getY();
            int right = x + getWidth();
            float light = fade.step(lit);
            graphics.fill(x, y, right, y + high, Fade.mix(MenuLook.GROUND, MenuLook.CELL_HOVER, high > ROW ? 1 : light));
            graphics.fill(x, y + high - 1, right, y + high, MenuLook.LINE);
            int color = 0xFF000000 | OtherPlayers.color(id).orElse(MenuLook.TEXT);
            int faceX = x + PADDING;
            int faceY = y + (ROW - 1 - FACE) / 2;
            graphics.fill(faceX - 1, faceY - 1, faceX + FACE + 1, faceY + FACE + 1, color);
            PlayerFaceRenderer.draw(graphics, info.getSkin(), faceX, faceY, FACE);
            int words = faceX + FACE + 1 + PADDING;
            int end = right - PADDING;
            String name = self ? Component.translatable("cosmiocraft.players.you", name()).getString() : name();
            graphics.drawString(font, cut(font, name, end - words), words, faceY - 1, color, true);
            String away = self ? "" : away();
            int awayWidth = font.width(away);
            graphics.drawString(font, away, end - awayWidth, faceY + LINE - 1, MenuLook.TEXT_SOFT, true);
            graphics.drawString(font, cut(font, where(), end - words - (awayWidth == 0 ? 0 : awayWidth + PADDING)), words,
                    faceY + LINE - 1, MenuLook.TEXT_SOFT, true);
            if (high == ROW) {
                return;
            }
            int line = y + ROW - 1;
            for (Component[] fact : facts()) {
                graphics.drawString(font, fact[0], words, line, MenuLook.TEXT_DIM, true);
                graphics.drawString(font, fact[1], end - font.width(fact[1]), line, MenuLook.TEXT, true);
                line += LINE;
            }
            int room = end - faceX + 1 - (actions.size() - 1) * BETWEEN;
            int left = faceX - 1;
            for (int index = 0; index < actions.size(); index++) {
                // The last one takes what the division leaves, so the row ends where the facts do.
                int width = index == actions.size() - 1 ? end - left : room / actions.size();
                MenuButton button = actions.get(index);
                button.setRectangle(width, ACTION, left, line + UNDER_FACTS);
                button.render(graphics, mouseX, mouseY, partialTick);
                left += width + BETWEEN;
            }
        }

        private String where() {
            return OtherPlayers.told(id).map(told -> told.place()
                    .map(place -> PlaceNames.dimension(place.dimension().location()))
                    .orElse(Component.translatable("cosmiocraft.players.hidden")).getString())
                    .orElseGet(() -> Component.translatable("cosmiocraft.players.ms", info.getLatency()).getString());
        }

        /** How far away the player is; nothing for one in another world. */
        private String away() {
            Vec3 from = minecraft.player == null ? Vec3.ZERO : minecraft.player.position();
            return OtherPlayers.here(id, 1).map(at -> PauseFacts.way((long) from.distanceTo(at)).getString()).orElse("");
        }
    }

    PlayersPanel() {
        super(0, TOP, WIDTH, HEAD, Component.translatable("cosmiocraft.players.title"));
    }

    /** Whether there are others to list: in a world of one's own there are none until it is opened to others. */
    static boolean there(Minecraft minecraft) {
        return minecraft.getConnection() != null
                && (!minecraft.hasSingleplayerServer() || minecraft.getSingleplayerServer().isPublished()
                        || minecraft.getConnection().getOnlinePlayers().size() > 1);
    }

    /** The panel's width in a window of that width, whose middle {@code middle} units are the pack's name. */
    static int width(int window, int middle) {
        return Math.min(WIDTH, (window - middle) / 2 - SIDE - ROOM);
    }

    /** Places the panel and draws it; its list ends above {@code bottom}. */
    void draw(GuiGraphics graphics, Font font, MenuSpace space, int width, int bottom, int mouseX, int mouseY,
            float partialTick) {
        gather();
        float part = opening.eased(open);
        setRectangle(width, HEAD, space.width() - SIDE - width, TOP);
        content = 0;
        for (Row row : shown) {
            row.measure();
            content += row.high;
        }
        listTop = TOP + HEAD;
        int most = Math.max(ROW, bottom - ROOM - listTop - 1);
        listBottom = listTop + Math.round(Math.min(content, most) * part);
        setHeight(listBottom - TOP + 1);
        scroll = Mth.clamp(scroll, 0, Math.max(0, content - (listBottom - listTop)));
        int left = getX();
        int right = left + width;
        boolean overList = mouseX >= left && mouseX < right && mouseY >= listTop && mouseY < listBottom;

        head.setRectangle(width, HEAD, left, TOP);
        float light = head.fade.step(mouseX >= left && mouseX < right && mouseY >= TOP && mouseY < TOP + HEAD
                || head.isFocused() && keyboard());
        graphics.fill(left, TOP, right, TOP + HEAD, Fade.mix(MenuLook.LINE, MenuLook.STRONG, light));
        graphics.fill(left + 1, TOP + 1, right - 1, TOP + HEAD - 1, Fade.mix(MenuLook.SIDE, MenuLook.CELL_HOVER, light));
        int words = TOP + (HEAD - font.lineHeight) / 2 + 1;
        graphics.drawString(font, head.getMessage(), left + PADDING, words, MenuLook.TEXT, true);
        PixelPicture sign = open ? UP : DOWN;
        int signX = right - PADDING - sign.width();
        sign.draw(graphics, signX, TOP + (HEAD - sign.height()) / 2);
        String count = Integer.toString(shown.size());
        graphics.drawString(font, count, signX - PADDING - font.width(count), words, MenuLook.TEXT_SOFT, true);
        if (listBottom <= listTop) {
            return;
        }

        boolean bar = content > most;
        graphics.fill(left, listTop, right, listBottom + 1, MenuLook.LINE);
        graphics.fill(left + 1, listTop, right - 1, listBottom, MenuLook.GROUND);
        int rowWidth = width - 2 - (bar ? BAR + 1 : 0);
        int y = listTop - (int) Math.round(scroll);
        for (Row row : shown) {
            row.setRectangle(rowWidth, ROW, left + 1, y);
            int top = Math.max(listTop, y);
            int end = Math.min(listBottom, y + row.high);
            if (end > top) {
                boolean lit = overList && !pulling && mouseX < left + 1 + rowWidth && mouseY >= y && mouseY < y + ROW
                        || row.isFocused() && keyboard();
                space.cut(graphics, left + 1, top, right - 1, end);
                // Outside the list the pointer is over none of a row's buttons.
                row.draw(graphics, font, lit, mouseX, overList ? mouseY : Integer.MIN_VALUE, partialTick);
                space.uncut(graphics);
            }
            y += row.high;
        }
        if (bar) {
            int track = right - 1 - BAR;
            int[] thumb = thumb();
            graphics.fill(track, listTop, track + BAR, listBottom, MenuLook.FIELD);
            graphics.fill(track, thumb[0], track + BAR, thumb[1], pulling ? MenuLook.TEXT_DIM : MenuLook.STRONG);
        }
    }

    private boolean keyboard() {
        return minecraft.getLastInputType() != InputType.MOUSE;
    }

    /** The rows of everyone online now: one's own first, the others by name. */
    private void gather() {
        if (minecraft.getConnection() == null || minecraft.player == null) {
            shown = List.of();
            return;
        }
        List<Row> now = new ArrayList<>();
        for (PlayerInfo info : minecraft.getConnection().getOnlinePlayers()) {
            GameProfile profile = info.getProfile();
            Row row = rows.computeIfAbsent(profile.getId(), id -> new Row(info, id.equals(minecraft.player.getUUID())));
            row.info = info;
            now.add(row);
        }
        now.sort(Comparator.comparing((Row row) -> !row.self).thenComparing(Row::name, String.CASE_INSENSITIVE_ORDER));
        shown = List.copyOf(now);
        rows.values().retainAll(now);
    }

    /** Where the bar's handle starts and ends. */
    private int[] thumb() {
        int room = listBottom - listTop;
        int high = Math.max(12, room * room / Math.max(1, content));
        int top = listTop + (int) Math.round((room - high) * scroll / Math.max(1, content - room));
        return new int[] {top, top + high};
    }

    private boolean onBar(double mouseX, double mouseY) {
        // Two units more to the left than the bar is drawn: it is narrow.
        return content > listBottom - listTop && mouseY >= listTop && mouseY < listBottom && mouseX >= getRight() - BAR - 3
                && mouseX < getRight();
    }

    private void pull(double mouseY) {
        int[] thumb = thumb();
        int high = thumb[1] - thumb[0];
        int room = listBottom - listTop;
        scroll = Mth.clamp((mouseY - listTop - high / 2.0) / Math.max(1, room - high), 0, 1) * (content - room);
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        if (!isMouseOver(mouseX, mouseY)) {
            return false;
        }
        if (button == 0 && onBar(mouseX, mouseY)) {
            pulling = true;
            setFocused(null);
            setDragging(true);
            pull(mouseY);
            return true;
        }
        super.mouseClicked(mouseX, mouseY, button);
        return true;
    }

    @Override
    public boolean mouseDragged(double mouseX, double mouseY, int button, double dragX, double dragY) {
        if (pulling) {
            pull(mouseY);
            return true;
        }
        return super.mouseDragged(mouseX, mouseY, button, dragX, dragY);
    }

    @Override
    public boolean mouseReleased(double mouseX, double mouseY, int button) {
        if (pulling) {
            pulling = false;
            setDragging(false);
            return true;
        }
        return super.mouseReleased(mouseX, mouseY, button);
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
        if (!isMouseOver(mouseX, mouseY)) {
            return false;
        }
        scroll = Mth.clamp(scroll - scrollY * WHEEL, 0, Math.max(0, content - (listBottom - listTop)));
        return true;
    }

    /** The parts that can be pressed: the field, and the rows and their buttons that the list shows. */
    @Override
    public List<? extends GuiEventListener> children() {
        List<GuiEventListener> parts = new ArrayList<>();
        parts.add(head);
        if (open) {
            for (Row row : shown) {
                parts.add(row);
                if (row.high > ROW) {
                    parts.addAll(row.actions);
                }
            }
        }
        return parts;
    }

    /** A part reached with the keyboard is brought into the list's view. */
    @Override
    public void setFocused(@Nullable GuiEventListener part) {
        super.setFocused(part);
        if (part instanceof AbstractButton button && part != head && keyboard()) {
            if (button.getY() < listTop) {
                scroll -= listTop - button.getY();
            } else if (button.getBottom() > listBottom) {
                scroll += button.getBottom() - listBottom;
            }
        }
    }

    private static String cut(Font font, String text, int room) {
        return font.width(text) <= room ? text : font.plainSubstrByWidth(text, room - font.width(CUT)) + CUT;
    }

    @Override
    protected void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        // The screen draws the panel with its measures, by draw().
    }

    @Override
    protected void updateWidgetNarration(NarrationElementOutput output) {
        if (getFocused() instanceof Part part) {
            part.updateNarration(output);
        }
    }
}
