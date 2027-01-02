package io.github.cosmiobeans.cosmiocraft.client.map;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.logging.LogUtils;
import com.mojang.math.Axis;
import io.github.cosmiobeans.cosmiocraft.client.menu.PauseFacts;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload.Place;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.PlayerFaceRenderer;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.util.Mth;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The other players on Xaero's World Map (1.47): the face in a frame of the player's color with the name under it. The
 * map's own faces are 20 pixels of the window at every size of it, a speck on a large one, and the map leaves out who
 * is outside the view. Here the faces grow with the interface, and a player outside the view stands at the edge the way
 * there, with a point that says where and with the distance; a click on one there moves the view to the player.
 *
 * <p>The map draws its marks in the window's pixels, with its middle as the origin, and so does this class. Render
 * thread only.
 */
public final class MapFaces {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int TEXELS = 8;
    private static final int WHITE = 0xFFFFFFFF;
    private static final int DARK = 0xFF0B1326;
    private static final int LABEL = 0xA0070C1A;
    private static final int WAY = 0xFFC9C2B4;
    /** The room kept to the window's edges, in the interface's units: the map's buttons and lines stand there. */
    private static final int SIDES = 42;
    private static final int TOP = 36;
    private static final int BOTTOM = 42;

    /** A piece of the window, in its pixels from its middle. */
    record Box(int left, int top, int right, int bottom) {
        boolean meets(Box other) {
            return left < other.right && other.left < right && top < other.bottom && other.top < bottom;
        }

        boolean holds(int x, int y) {
            return x >= left && x < right && y >= top && y < bottom;
        }
    }

    /** A player at the edge, and the block the view moves to. */
    private record Edge(Box box, int x, int z) {
    }

    /** A player who will be drawn at the edge: which way the place is, and what stands beside the face. */
    private static final class Outside {
        private final PlayerInfo info;
        private final String way;
        private final double offX;
        private final double offZ;
        private final int x;
        private final int z;
        private int[] at;

        Outside(PlayerInfo info, String way, double offX, double offZ, int x, int z, int[] at) {
            this.info = info;
            this.way = way;
            this.offX = offX;
            this.offZ = offZ;
            this.x = x;
            this.z = z;
            this.at = at;
        }
    }

    /** Those drawn in the last frame of a map. */
    private static List<Edge> edges = List.of();
    /** The names drawn so far in this frame: one that would cover another stands over its face, or is left out. */
    private static final List<Box> names = new ArrayList<>();
    private static boolean failed;

    private MapFaces() {
    }

    private static int unit() {
        return Math.max(1, (int) Minecraft.getInstance().getWindow().getGuiScale());
    }

    /** A face's side in the window's pixels: a whole number for each of its eight, so that it stays sharp. */
    static int side(int unit) {
        return TEXELS * Math.max(2, Math.round(1.5F * unit));
    }

    /** Draws a player where the map has its mark, in place of the map's own face. */
    public static void draw(GuiGraphics graphics, PlayerInfo info, boolean lit) {
        int unit = unit();
        int side = side(unit);
        face(graphics, info, 0, 0, side, unit, lit);
        // Where the map has put the mark, in the window's pixels: only the differences between marks matter.
        Matrix4f pose = graphics.pose().last().pose();
        int x = Math.round(pose.m30() / pose.m00());
        int y = Math.round(pose.m31() / pose.m11());
        for (int top : new int[] {under(side, unit), over(side, unit)}) {
            Box name = name(info, "", x, y + top, unit);
            if (lit || names.stream().noneMatch(name::meets)) {
                names.add(name);
                label(graphics, info, "", 0, top, unit);
                return;
            }
        }
    }

    private static int under(int side, int unit) {
        return side / 2 + 2 * unit;
    }

    private static int over(int side, int unit) {
        return -side / 2 - 2 * unit - (Minecraft.getInstance().font.lineHeight + 1) * unit;
    }

    /** The place of a name whose middle is at {@code x} and whose upper edge is at {@code y}. */
    private static Box name(PlayerInfo info, String way, int x, int y, int unit) {
        int half = half(info, way, unit);
        return new Box(x - half, y, x + half, y + (Minecraft.getInstance().font.lineHeight + 1) * unit);
    }

    private static int half(PlayerInfo info, String way, int unit) {
        return (wide(info, way) / 2 + 2) * unit;
    }

    private static int wide(PlayerInfo info, String way) {
        Font font = Minecraft.getInstance().font;
        return font.width(info.getProfile().getName()) + (way.isEmpty() ? 0 : font.width(way) + 4);
    }

    private static void face(GuiGraphics graphics, PlayerInfo info, int x, int y, int side, int unit, boolean lit) {
        int left = x - side / 2;
        int top = y - side / 2;
        int line = Math.max(1, unit / 2);
        int frame = unit + line;
        graphics.fill(left - frame, top - frame, left + side + frame, top + side + frame, lit ? WHITE : DARK);
        graphics.fill(left - unit, top - unit, left + side + unit, top + side + unit, color(info));
        PlayerFaceRenderer.draw(graphics, info.getSkin(), left, top, side);
    }

    private static int color(PlayerInfo info) {
        return 0xFF000000 | OtherPlayers.color(info.getProfile().getId()).orElse(WHITE);
    }

    /** The name, and how far away the player is, in one line whose middle is at {@code x}. */
    private static void label(GuiGraphics graphics, PlayerInfo info, String way, int x, int y, int unit) {
        Font font = Minecraft.getInstance().font;
        String name = info.getProfile().getName();
        int wide = wide(info, way);
        PoseStack pose = graphics.pose();
        pose.pushPose();
        pose.translate(x, y, 0);
        pose.scale(unit, unit, 1);
        int left = -wide / 2;
        graphics.fill(left - 2, 0, left + wide + 2, font.lineHeight + 1, LABEL);
        graphics.drawString(font, name, left, 1, color(info), true);
        if (!way.isEmpty()) {
            graphics.drawString(font, way, left + font.width(name) + 4, 1, WAY, true);
        }
        pose.popPose();
    }

    /**
     * Draws the players outside the view at its edge.
     *
     * @param dimensionScale how many blocks of the player's own dimension a block of the one on the map is
     */
    public static void edges(GuiGraphics graphics, double cameraX, double cameraZ, double scale, double dimensionScale) {
        edges = List.of();
        names.clear();
        Minecraft minecraft = Minecraft.getInstance();
        if (failed || minecraft.level == null || minecraft.player == null || minecraft.getConnection() == null) {
            return;
        }
        Map<UUID, Place> places = OtherPlayers.places();
        if (places.isEmpty()) {
            return;
        }
        Object shown;
        try {
            if (!WorldMapAt.showsPlayers()) {
                return;
            }
            shown = WorldMapAt.shownDimension();
        } catch (ReflectiveOperationException | RuntimeException e) {
            failed = true;
            LOGGER.warn("CosmioCraft: Xaero's World Map doesn't show players outside its view: {}", e.toString());
            return;
        }
        int unit = unit();
        int side = side(unit);
        int halfWidth = minecraft.getWindow().getWidth() / 2;
        int halfHeight = minecraft.getWindow().getHeight() / 2;
        int left = -halfWidth + SIDES * unit;
        int top = -halfHeight + TOP * unit;
        int right = halfWidth - SIDES * unit;
        int bottom = halfHeight - BOTTOM * unit;
        List<Outside> level = new ArrayList<>();
        List<Outside> upright = new ArrayList<>();
        places.forEach((id, place) -> {
            PlayerInfo info = minecraft.getConnection().getPlayerInfo(id);
            boolean near = place.dimension() == minecraft.level.dimension();
            if (info == null || !near && place.dimension() != shown) {
                return;
            }
            // Like the map: a player of one's own dimension shows on the map of another at the place that leads there.
            double divided = place.dimension() == shown || dimensionScale == 0 ? 1 : dimensionScale;
            double x = place.position().x / divided;
            double z = place.position().z / divided;
            double offX = (x - cameraX) * scale;
            double offZ = (z - cameraZ) * scale;
            if (Math.abs(offX) < halfWidth - side / 2.0 && Math.abs(offZ) < halfHeight - side / 2.0) {
                return;
            }
            String way = near
                    ? PauseFacts.way((long) minecraft.player.position().distanceTo(place.position())).getString() : "";
            int[] at = onEdge(offX, offZ, left, top, right, bottom);
            (at[1] == top || at[1] == bottom ? level : upright).add(
                    new Outside(info, way, offX, offZ, Mth.floor(x), Mth.floor(z), at));
        });
        if (level.isEmpty() && upright.isEmpty()) {
            return;
        }
        // Players who are the same way stand side by side on the upper and the lower edge, and below each other on the
        // other two.
        for (int edge : new int[] {top, bottom}) {
            List<Outside> row = level.stream().filter(one -> one.at[1] == edge)
                    .sorted(Comparator.comparingInt(one -> one.at[0])).toList();
            int[] to = spread(row.stream().mapToInt(one -> one.at[0]).toArray(),
                    row.stream().mapToInt(one -> Math.max(half(one.info, one.way, unit), side) + unit).toArray(), left,
                    right);
            for (int i = 0; i < to.length; i++) {
                row.get(i).at = new int[] {to[i], edge};
            }
        }
        for (int edge : new int[] {left, right}) {
            List<Outside> column = upright.stream().filter(one -> one.at[0] == edge)
                    .sorted(Comparator.comparingInt(one -> one.at[1])).toList();
            int[] to = spread(column.stream().mapToInt(one -> one.at[1]).toArray(),
                    column.stream().mapToInt(one -> side / 2 + 8 * unit).toArray(), top, bottom);
            for (int i = 0; i < to.length; i++) {
                column.get(i).at = new int[] {edge, to[i]};
            }
        }
        List<Edge> drawn = new ArrayList<>();
        PoseStack pose = graphics.pose();
        pose.pushPose();
        pose.scale((float) (1 / scale), (float) (1 / scale), 1);
        pose.translate(0, 0, WorldMapAt.DEPTH);
        for (List<Outside> some : List.of(level, upright)) {
            for (Outside one : some) {
                int x = one.at[0];
                int y = one.at[1];
                double angle = Math.atan2(one.offZ - y, one.offX - x);
                point(graphics, angle, x, y, side, unit, color(one.info));
                face(graphics, one.info, x, y, side, unit, false);
                // The name keeps clear of the point, and within the window.
                int most = halfWidth - 2 * unit - half(one.info, one.way, unit);
                label(graphics, one.info, one.way, most < 0 ? 0 : Mth.clamp(x, -most, most),
                        y + (Math.sin(angle) > 0.3 ? over(side, unit) : under(side, unit)), unit);
                drawn.add(new Edge(new Box(x - side, y - side, x + side, y + side), one.x, one.z));
            }
        }
        graphics.flush();
        pose.popPose();
        edges = drawn;
    }

    /**
     * Moves marks on a line apart, as little as it takes, and keeps them between its ends; where they don't all fit,
     * they stand closer.
     *
     * @param at    where they are, from the lowest to the highest
     * @param halves how far each reaches to either side
     */
    static int[] spread(int[] at, int[] halves, int low, int high) {
        int[] to = at.clone();
        for (int i = 1; i < to.length; i++) {
            to[i] = Math.max(to[i], to[i - 1] + halves[i - 1] + halves[i]);
        }
        int last = to.length - 1;
        if (last >= 0 && to[last] > high) {
            to[last] = high;
            for (int i = last - 1; i >= 0; i--) {
                to[i] = Math.min(to[i], to[i + 1] - halves[i + 1] - halves[i]);
            }
        }
        if (last > 0 && to[0] < low) {
            for (int i = 0; i <= last; i++) {
                to[i] = low + (int) ((long) (high - low) * i / last);
            }
        }
        return to;
    }

    /** A point on a face's side toward where the player is: an arrowhead in the player's color with a dark rim. */
    private static void point(GuiGraphics graphics, double angle, int x, int y, int side, int unit, int color) {
        double reach = (side / 2.0 + 2 * unit) / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
        PoseStack pose = graphics.pose();
        pose.pushPose();
        pose.translate(x, y, 0);
        pose.mulPose(Axis.ZP.rotation((float) angle));
        pose.translate(reach, 0, 0);
        pose.scale(unit / 2F, unit / 2F, 1);
        arrow(graphics, 18, DARK);
        arrow(graphics, 14, color);
        pose.popPose();
    }

    /** An arrowhead to the right, half as wide to each side as it is long. */
    private static void arrow(GuiGraphics graphics, int length, int color) {
        for (int step = 0; step < length; step++) {
            int half = (length - step + 1) / 2;
            graphics.fill(step, -half, step + 1, half, color);
        }
    }

    /** Where the line from the middle of the view to a place outside it leaves the room between those edges. */
    static int[] onEdge(double offX, double offZ, int left, int top, int right, int bottom) {
        double part = 1;
        if (offX != 0) {
            part = Math.min(part, (offX < 0 ? left : right) / offX);
        }
        if (offZ != 0) {
            part = Math.min(part, (offZ < 0 ? top : bottom) / offZ);
        }
        return new int[] {(int) Math.round(offX * part), (int) Math.round(offZ * part)};
    }

    /** The block the view moves to for a click at that pixel of the window, or null where no player is at the edge. */
    @Nullable
    public static int[] clicked(int mouseX, int mouseY) {
        int x = mouseX - Minecraft.getInstance().getWindow().getWidth() / 2;
        int y = mouseY - Minecraft.getInstance().getWindow().getHeight() / 2;
        for (Edge edge : edges) {
            if (edge.box().holds(x, y)) {
                return new int[] {edge.x(), edge.z()};
            }
        }
        return null;
    }
}
