package io.github.cosmiobeans.cosmiocraft.client.links;

import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import io.github.cosmiobeans.cosmiocraft.client.mixin.EditBoxAccessor;
import io.github.cosmiobeans.cosmiocraft.links.LinkText;
import io.github.cosmiobeans.cosmiocraft.links.PlaceLinks;
import io.github.cosmiobeans.cosmiocraft.links.PlaceText;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.function.BiFunction;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.ResourceKey;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.item.ItemStack;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;

/**
 * The list that fills in a link typed in chat. An opening bracket in the chat line starts a link, a square one to an
 * item and a curly one to a place ({@link PlaceRows}); the list above the line shows the items or places whose names
 * fit what follows the bracket, best first, each with its picture and its mod or coordinates, and narrows with every
 * letter. Tab takes the marked row, the arrow keys move the mark, Enter takes the row
 * once the mark has been moved (before that it sends the message, as it does with the game's list for commands),
 * Escape puts the list away, and the mouse marks, takes and scrolls. Right after the bracket, before any letter,
 * the list holds the items in the player's hands and the last few linked, or every place there is to offer.
 *
 * <p>A name or a place in brackets that will be a link when the message is sent is written in green in the chat line, so a
 * player sees that it took. Render thread only.
 */
final class ChatLinkList {
    private static final int ROW = 18;
    private static final int ROWS = 5;
    private static final int MOST = 60;
    private static final int NARROWEST = 150;
    private static final int WIDEST = 280;
    /** The green of the pack's grass, for a name in the chat line that will be a link. */
    private static final Style LINK = Style.EMPTY.withColor(WebLinks.COLOR);

    private static WeakReference<EditBox> line = new WeakReference<>(null);
    private static String text;
    private static int cursor = -1;
    /** The place of the bracket of the link being written, or -1. */
    private static int start = -1;
    /** The bracket for which Escape has put the list away. */
    private static int putAway = -1;
    /** What closes the bracket of the link being written. */
    private static char closing = ']';
    private static List<Row> rows = List.of();
    private static int marked;
    private static int top;
    private static boolean moved;
    /** Where the list was drawn last, for the mouse. */
    private static int left;
    private static int upper;
    private static int width;
    private static int shown;
    private static double mouseX = -1;
    private static double mouseY = -1;

    /** A row of the list: a name with a picture, what stands at its other end, and what it writes into the line. */
    interface Row {
        String name();

        /** The name's color with its opacity, or 0 for the list's own. */
        int color();

        String side();

        String written();

        /** Draws the picture, 16 by 16. */
        void draw(GuiGraphics graphics, int x, int y);

        /** The row has been written into the line. */
        default void taken() {
        }
    }

    private record ItemRow(LinkNames.Named named) implements Row {
        @Override
        public String name() {
            return named.name();
        }

        @Override
        public int color() {
            return 0;
        }

        @Override
        public String side() {
            return named.mod();
        }

        @Override
        public String written() {
            return "[" + named.name() + "]";
        }

        @Override
        public void draw(GuiGraphics graphics, int x, int y) {
            graphics.renderItem(named.stack(), x, y);
        }

        @Override
        public void taken() {
            ClientLinks.remember(named.name(), named.stack());
        }
    }

    private ChatLinkList() {
    }

    static void register() {
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Init.Post.class, ChatLinkList::onInit);
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Render.Post.class, ChatLinkList::onRender);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGH, ScreenEvent.KeyPressed.Pre.class, ChatLinkList::onKey);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGH, ScreenEvent.MouseButtonPressed.Pre.class, ChatLinkList::onClick);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGH, ScreenEvent.MouseScrolled.Pre.class, ChatLinkList::onScroll);
    }

    private static void onInit(ScreenEvent.Init.Post event) {
        if (!(event.getScreen() instanceof ChatScreen screen)) {
            return;
        }
        EditBox box = null;
        for (GuiEventListener child : screen.children()) {
            if (child instanceof EditBox found) {
                box = found;
                break;
            }
        }
        line = new WeakReference<>(box);
        text = null;
        start = -1;
        putAway = -1;
        rows = List.of();
        if (box != null) {
            EditBox field = box;
            BiFunction<String, Integer, FormattedCharSequence> game = ((EditBoxAccessor) box).cosmiocraft$formatter();
            box.setFormatter((part, from) -> colored(field, game, part, from));
        }
    }

    /** A part of the chat line's text, from that place on, in the game's colors with links in green. */
    private static FormattedCharSequence colored(EditBox box, BiFunction<String, Integer, FormattedCharSequence> game,
            String part, int from) {
        String whole = box.getValue();
        if (whole.indexOf(']') < 0 && whole.indexOf('}') < 0 || whole.startsWith("/")) {
            return game.apply(part, from);
        }
        List<FormattedCharSequence> pieces = new ArrayList<>();
        int done = 0;
        for (int[] link : links(whole)) {
            int begin = Math.max(link[0] - from, done);
            int end = Math.min(link[1] - from, part.length());
            if (begin >= end) {
                continue;
            }
            if (begin > done) {
                pieces.add(FormattedCharSequence.forward(part.substring(done, begin), Style.EMPTY));
            }
            pieces.add(FormattedCharSequence.forward(part.substring(begin, end), LINK));
            done = end;
        }
        if (pieces.isEmpty()) {
            return game.apply(part, from);
        }
        if (done < part.length()) {
            pieces.add(FormattedCharSequence.forward(part.substring(done), Style.EMPTY));
        }
        return FormattedCharSequence.composite(pieces);
    }

    /** Where the links of a message start and end, in their order. */
    private static List<int[]> links(String message) {
        List<int[]> links = new ArrayList<>();
        if (ClientLinks.on()) {
            for (LinkText.Token token : LinkText.tokens(message)) {
                if (ClientLinks.isLink(token.name())) {
                    links.add(new int[] {token.start(), token.end()});
                }
            }
        }
        for (PlaceText.Token token : PlaceText.tokens(message)) {
            if (known(token.place().dimension())) {
                links.add(new int[] {token.start(), token.end()});
            }
        }
        links.sort(Comparator.comparingInt(link -> link[0]));
        return links;
    }

    /** Whether the server has the dimension a place is written with; null is the player's own. */
    private static boolean known(String dimension) {
        ClientPacketListener connection = Minecraft.getInstance().getConnection();
        return ClientLinks.onServer() && (dimension == null || connection != null && PlaceLinks.find(dimension,
                connection.levels().stream().map(ResourceKey::location).toList()) != null);
    }

    /** Whether the list is up, for the chat line as it is now: a key can come before the next frame is drawn. */
    private static boolean showing() {
        EditBox box = line.get();
        if (box == null) {
            return false;
        }
        follow(box);
        return start >= 0 && start != putAway && !rows.isEmpty();
    }

    /** Reads the chat line again when its text or its cursor has changed. */
    private static void follow(EditBox box) {
        String now = box.getValue();
        int at = box.getCursorPosition();
        if (now.equals(text) && at == cursor) {
            return;
        }
        text = now;
        cursor = at;
        int item = ClientLinks.onServer() && ClientLinks.on() ? LinkText.open(now, at) : -1;
        int place = ClientLinks.onServer() ? LinkText.open(now, at, '{', '}') : -1;
        int open = Math.max(item, place);
        if (open < 0) {
            start = -1;
            putAway = -1;
            rows = List.of();
            return;
        }
        if (open != start) {
            putAway = -1;
        }
        start = open;
        String typed = now.substring(open + 1, at);
        closing = open == place ? '}' : ']';
        rows = open == place ? PlaceRows.find(typed)
                : (typed.isBlank() ? atHand() : LinkNames.find(typed, MOST)).stream().map(named -> (Row) new ItemRow(named)).toList();
        marked = 0;
        top = 0;
        moved = false;
    }

    /** The rows before a letter is typed: what the player holds, then the last few items linked. */
    private static List<LinkNames.Named> atHand() {
        List<ItemStack> stacks = new ArrayList<>();
        LocalPlayer player = Minecraft.getInstance().player;
        if (player != null) {
            stacks.add(player.getMainHandItem());
            stacks.add(player.getOffhandItem());
        }
        stacks.addAll(ClientLinks.recent());
        List<LinkNames.Named> named = new ArrayList<>();
        for (ItemStack stack : stacks) {
            if (stack.isEmpty() || named.stream().anyMatch(other -> ItemStack.isSameItemSameComponents(other.stack(), stack))) {
                continue;
            }
            LinkNames.Named one = LinkNames.named(stack.copyWithCount(1));
            if (one != null) {
                named.add(one);
            }
        }
        return named;
    }

    private static void onRender(ScreenEvent.Render.Post event) {
        EditBox box = line.get();
        if (!(event.getScreen() instanceof ChatScreen screen) || box == null) {
            return;
        }
        if (!showing()) {
            shown = 0;
            return;
        }
        Font font = Minecraft.getInstance().font;
        shown = Math.min(ROWS, rows.size());
        top = Math.max(0, Math.min(top, rows.size() - shown));
        int widest = NARROWEST;
        for (int i = top; i < top + shown; i++) {
            Row row = rows.get(i);
            widest = Math.max(widest, 22 + font.width(row.name()) + 12 + font.width(row.side()) + 6);
        }
        width = Math.min(widest, Math.min(WIDEST, screen.width - 4));
        left = Math.max(2, Math.min(box.getScreenX(start) - 2, screen.width - width - 2));
        int lower = box.getY() - 4;
        upper = lower - shown * ROW;
        // The mouse marks a row when it moves, so a mouse at rest over the list leaves the mark to the keys.
        if (event.getMouseX() != mouseX || event.getMouseY() != mouseY) {
            mouseX = event.getMouseX();
            mouseY = event.getMouseY();
            int over = rowAt(mouseX, mouseY);
            if (over >= 0) {
                marked = over;
            }
        }
        boolean dark = Look.on();
        GuiGraphics graphics = event.getGuiGraphics();
        graphics.pose().pushPose();
        graphics.pose().translate(0.0F, 0.0F, 300.0F);
        graphics.fill(left - 1, upper - 1, left + width + 1, lower + 1, dark ? 0xFF28447C : 0xFF000000);
        graphics.fill(left, upper, left + width, lower, dark ? 0xFF070C1A : 0xF0101010);
        for (int i = 0; i < shown; i++) {
            Row row = rows.get(top + i);
            int y = upper + i * ROW;
            boolean mark = top + i == marked;
            if (mark) {
                graphics.fill(left, y, left + width, y + ROW, dark ? 0xFF182B55 : 0xFF3A3A3A);
            }
            row.draw(graphics, left + 2, y + 1);
            int room = width - 22 - 6;
            String side = row.side();
            int sideWidth = font.width(side);
            String name = row.name();
            if (font.width(name) + 12 + sideWidth > room) {
                side = "";
                sideWidth = 0;
            }
            if (font.width(name) > room) {
                name = font.plainSubstrByWidth(name, room - font.width("...")) + "...";
            }
            graphics.drawString(font, name, left + 22, y + 5,
                    row.color() != 0 ? row.color() : mark ? 0xFFFFFFFF : dark ? 0xFFE6DFD0 : 0xFFD0D0D0);
            if (!side.isEmpty()) {
                graphics.drawString(font, side, left + width - 5 - sideWidth, y + 5, dark ? 0xFF5873AB : 0xFF808080);
            }
        }
        if (rows.size() > shown) {
            int track = shown * ROW;
            int bar = Math.max(6, track * shown / rows.size());
            int place = (track - bar) * top / (rows.size() - shown);
            graphics.fill(left + width - 2, upper + place, left + width, upper + place + bar, dark ? 0xFF4A69A6 : 0xFFA0A0A0);
        }
        graphics.pose().popPose();
    }

    /** The row under a place of the screen, or -1. */
    private static int rowAt(double x, double y) {
        if (shown == 0 || x < left || x >= left + width || y < upper || y >= upper + shown * ROW) {
            return -1;
        }
        return top + (int) ((y - upper) / ROW);
    }

    private static void onKey(ScreenEvent.KeyPressed.Pre event) {
        if (!(event.getScreen() instanceof ChatScreen) || !showing()) {
            return;
        }
        switch (event.getKeyCode()) {
            case GLFW.GLFW_KEY_DOWN -> mark(marked + 1);
            case GLFW.GLFW_KEY_UP -> mark(marked - 1);
            case GLFW.GLFW_KEY_TAB -> take(marked);
            case GLFW.GLFW_KEY_ENTER, GLFW.GLFW_KEY_KP_ENTER -> {
                if (!moved) {
                    return;
                }
                take(marked);
            }
            case GLFW.GLFW_KEY_ESCAPE -> putAway = start;
            default -> {
                return;
            }
        }
        event.setCanceled(true);
    }

    private static void mark(int row) {
        marked = Math.floorMod(row, rows.size());
        moved = true;
        int rowsShown = Math.min(ROWS, rows.size());
        if (marked < top) {
            top = marked;
        } else if (marked >= top + rowsShown) {
            top = marked - rowsShown + 1;
        }
    }

    private static void onClick(ScreenEvent.MouseButtonPressed.Pre event) {
        if (!(event.getScreen() instanceof ChatScreen) || !showing()) {
            return;
        }
        int row = rowAt(event.getMouseX(), event.getMouseY());
        if (row >= 0) {
            if (event.getButton() == 0) {
                take(row);
            }
            event.setCanceled(true);
        }
    }

    private static void onScroll(ScreenEvent.MouseScrolled.Pre event) {
        if (!(event.getScreen() instanceof ChatScreen) || !showing() || rowAt(event.getMouseX(), event.getMouseY()) < 0) {
            return;
        }
        int rowsShown = Math.min(ROWS, rows.size());
        top = Math.max(0, Math.min(top - (int) Math.signum(event.getScrollDeltaY()), rows.size() - rowsShown));
        marked = Math.max(top, Math.min(marked, top + rowsShown - 1));
        event.setCanceled(true);
    }

    /** Writes a row's link into the chat line in place of what was typed for it. */
    private static void take(int row) {
        EditBox box = line.get();
        if (box == null || row < 0 || row >= rows.size()) {
            return;
        }
        Row chosen = rows.get(row);
        String now = box.getValue();
        int at = box.getCursorPosition();
        if (start < 0 || start >= now.length() || at < start) {
            return;
        }
        // A link being written over an older one takes the older one's closing bracket with it.
        int end = at;
        int close = now.indexOf(closing, at);
        int open = now.indexOf(now.charAt(start), at);
        if (close >= 0 && (open < 0 || close < open)) {
            end = close + 1;
        }
        String after = now.substring(end);
        String link = chosen.written() + (after.isEmpty() ? " " : "");
        String next = now.substring(0, start) + link + after;
        if (next.length() > 256) {
            return;
        }
        chosen.taken();
        box.setValue(next);
        int place = start + link.length();
        box.setCursorPosition(place);
        box.setHighlightPos(place);
        follow(box);
    }
}
