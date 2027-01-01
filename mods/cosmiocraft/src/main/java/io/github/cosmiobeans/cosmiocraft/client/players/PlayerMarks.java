package io.github.cosmiobeans.cosmiocraft.client.players;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.client.event.RegisterGuiLayersEvent;
import net.neoforged.neoforge.client.gui.VanillaGuiLayers;

/**
 * The marks on the experience bar that show where the other players of the same world are, each in its player's color:
 * in the middle of the bar when the player is straight ahead, and toward an end the further the view has to turn. One
 * who is further aside than the bar shows, or behind, stands at the end nearer to them, half faded. A mark is larger
 * within {@link #NEAR} blocks, and there a dark point in it says that the player is well above or below. The marks stand
 * in the bar's place in Creative too, where the game draws no bar.
 */
public final class PlayerMarks {
    /** The layer's name in the HUD. */
    public static final ResourceLocation LAYER = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "player_marks");
    /** The bar's size and its top from the window's bottom, as the game draws it. */
    private static final int BAR_WIDTH = 182;
    private static final int BAR_HEIGHT = 5;
    private static final int BAR_TOP = 29;
    /** How far to each side the bar shows, in degrees. */
    private static final float SIDE = 60;
    private static final double NEAR = 200;
    /** From this height difference on, where it is also at least half the distance, a mark has its point. */
    private static final double HIGH = 8;
    private static final int OUTLINE = 0x0B0B0A;

    /** A mark: how far from the bar's middle, whether the player is past the bar's side, and the way up or down. */
    record Mark(int offset, boolean aside, int height) {
    }

    private PlayerMarks() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener((RegisterGuiLayersEvent event) ->
                event.registerAbove(VanillaGuiLayers.EXPERIENCE_LEVEL, LAYER, PlayerMarks::draw));
    }

    /**
     * The mark for a player at {@code target}, seen from {@code eye} by a camera turned to {@code yaw} degrees. The
     * middle of a mark of {@code half} pixels to each side stays that far inside the bar.
     */
    static Mark mark(Vec3 eye, float yaw, Vec3 target, int half) {
        double x = target.x - eye.x;
        double y = target.y - eye.y;
        double z = target.z - eye.z;
        float turn = Mth.wrapDegrees((float) Math.toDegrees(Math.atan2(-x, z)) - yaw);
        int most = BAR_WIDTH / 2 - half - 1;
        int offset = Math.round(Mth.clamp(turn / SIDE, -1, 1) * most);
        double flat = Math.sqrt(x * x + z * z);
        int height = Math.abs(y) < HIGH || Math.abs(y) * 2 < flat ? 0 : y > 0 ? 1 : -1;
        return new Mark(offset, Math.abs(turn) > SIDE, height);
    }

    private static void draw(GuiGraphics graphics, DeltaTracker delta) {
        Minecraft minecraft = Minecraft.getInstance();
        if (!ClientSettings.PLAYER_MARKS.get() || minecraft.options.hideGui || minecraft.player == null) {
            return;
        }
        Camera camera = minecraft.gameRenderer.getMainCamera();
        Vec3 eye = camera.getPosition();
        float partialTick = delta.getGameTimeDeltaPartialTick(true);
        UUID self = minecraft.player.getUUID();
        record Seen(Vec3 at, int color, double distance) {
        }
        List<Seen> seen = new ArrayList<>();
        for (UUID id : OtherPlayers.everyone()) {
            if (!id.equals(self)) {
                OtherPlayers.here(id, partialTick).ifPresent(at ->
                        seen.add(new Seen(at, OtherPlayers.color(id).orElse(0xFFFFFF), at.distanceTo(eye))));
            }
        }
        // The nearest last, so that it lies over the others.
        seen.sort(Comparator.comparingDouble(Seen::distance).reversed());
        int middle = graphics.guiWidth() / 2;
        int row = graphics.guiHeight() - BAR_TOP + BAR_HEIGHT / 2;
        for (Seen player : seen) {
            int half = player.distance() <= NEAR ? 2 : 1;
            Mark mark = mark(eye, camera.getYRot(), player.at(), half);
            draw(graphics, middle + mark.offset(), row, half, mark, player.color());
        }
    }

    private static void draw(GuiGraphics graphics, int x, int y, int half, Mark mark, int color) {
        int solid = mark.aside() ? 0xA0000000 : 0xFF000000;
        graphics.fill(x - half - 1, y - half - 1, x + half + 2, y + half + 2, solid | OUTLINE);
        graphics.fill(x - half, y - half, x + half + 1, y + half + 1, solid | color);
        if (mark.height() != 0 && half == 2) {
            // A point of three pixels and one, dark and inside the mark: the hearts and the hotbar are right beside it.
            int tip = y - mark.height();
            graphics.fill(x - 1, y, x + 2, y + 1, solid | OUTLINE);
            graphics.fill(x, tip, x + 1, tip + 1, solid | OUTLINE);
        }
    }
}
