package io.github.cosmiobeans.cosmiocraft.client.map;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.menu.PixelPicture;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import java.lang.reflect.Field;
import java.util.Map;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.core.GlobalPos;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.Level;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * Xaero's World Map (1.47), opened at a place in any dimension. The map has no call for that, so this does what a
 * player does by hand: it opens the map, picks the dimension, and moves the view. The map takes up another dimension a
 * few frames after it is asked to and moves its view as it does, so the view is set once the dimension is there. The
 * map goes on showing a picked dimension after it is closed; one picked here is put back then. Everything is reached by
 * reflection, so the mod builds and runs without the map. Render thread only.
 *
 * <p>A place that nothing on the map stands for gets a pin, whose tip is on it, for as long as that map is open
 * ({@code WorldMapMarksMixin} has it drawn among the map's own marks).
 */
public final class WorldMapAt {
    static final String MOD_ID = "xaeroworldmap";
    static final String MAP = "xaero.map.WorldMap";
    static final String SESSION = "xaero.map.WorldMapSession";
    static final String PROCESSOR = "xaero.map.MapProcessor";
    static final String SCREEN = "xaero.map.gui.GuiMap";
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Frames in which the view is set again after the dimension is there: the map moves it in the first of them. */
    private static final int FRAMES = 3;
    private static final long GIVE_UP_NANOS = 5_000_000_000L;
    /** Above the map's own marks and under the arrow of the player. */
    static final int DEPTH = -100;
    private static final PixelPicture PIN = new PixelPicture(
            Map.of('d', 0xFF0B1326, 'g', 0xFF000000 | WebLinks.COLOR, 'w', 0xFFFFFFFF),
            "..ddddd..",
            ".dgggggd.",
            "dgggggggd",
            "dggwwwggd",
            "dggwwwggd",
            "dggwwwggd",
            "dgggggggd",
            ".dgggggd.",
            "..dgggd..",
            "...dgd...",
            "....d....");
    @Nullable
    private static Opened opened;

    private WorldMapAt() {
    }

    /** A map that was opened here. */
    private static final class Opened {
        private final Screen screen;
        private final Object processor;
        private final Object world;
        private final GlobalPos place;
        private final boolean pinned;
        private final long since = System.nanoTime();
        private int frames = FRAMES;

        Opened(Screen screen, Object processor, Object world, GlobalPos place, boolean pinned) {
            this.screen = screen;
            this.processor = processor;
            this.world = world;
            this.place = place;
            this.pinned = pinned;
        }
    }

    static void register() {
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Render.Post.class, event -> {
            if (opened != null && opened.screen == event.getScreen() && opened.frames > 0) {
                look(opened);
            }
        });
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Closing.class, event -> {
            if (opened != null && opened.screen == event.getScreen()) {
                putBack(opened);
                opened = null;
            }
        });
    }

    /** Whether the map is in this game. */
    public static boolean there() {
        return ModList.get().isLoaded(MOD_ID);
    }

    /** Opens the map at a place, with a pin on it where {@code pinned}. False where it can't, and then nothing has changed. */
    public static boolean open(GlobalPos place, boolean pinned) {
        Minecraft minecraft = Minecraft.getInstance();
        if (!there() || minecraft.level == null || minecraft.player == null) {
            return false;
        }
        try {
            Object processor = processor();
            Object world = processor == null ? null : processor.getClass().getMethod("getMapWorld").invoke(processor);
            if (world == null) {
                return false;
            }
            Screen screen = (Screen) Class.forName(SCREEN)
                    .getConstructor(Screen.class, Screen.class, Class.forName(PROCESSOR), Entity.class)
                    .newInstance(null, null, processor, minecraft.player);
            // The map's button "attached camera" would hold the view on the player.
            field(screen, "attachedCamera").setBoolean(null, false);
            pick(processor, world, minecraft.level.dimension() == place.dimension() ? null : place.dimension());
            minecraft.setScreen(screen);
            opened = new Opened(screen, processor, world, place, pinned);
            return true;
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: Xaero's World Map can't be opened at a place: {}", e.toString());
            return false;
        }
    }

    /** Moves the view to the place, once the map shows its dimension. */
    private static void look(Opened map) {
        try {
            if (shown(map.world) != map.place.dimension()) {
                if (System.nanoTime() - map.since > GIVE_UP_NANOS) {
                    map.frames = 0;
                }
                return;
            }
            map.frames--;
            field(map.screen, "cameraX").setDouble(map.screen, map.place.pos().getX() + 0.5);
            field(map.screen, "cameraZ").setDouble(map.screen, map.place.pos().getZ() + 0.5);
        } catch (ReflectiveOperationException | RuntimeException e) {
            map.frames = 0;
            LOGGER.warn("CosmioCraft: Xaero's World Map can't be moved to a place: {}", e.toString());
        }
    }

    /**
     * Draws the pin of a map that was opened here, called by the map among its marks: the middle of the window is the
     * view's place there, and a unit is a block.
     */
    public static void pin(Object screen, GuiGraphics graphics, double cameraX, double cameraZ, double scale) {
        if (opened == null || opened.screen != screen || !opened.pinned || opened.frames == FRAMES || !shows(opened)) {
            return;
        }
        int size = Math.max(1, (int) Minecraft.getInstance().getWindow().getGuiScale());
        PoseStack pose = graphics.pose();
        pose.pushPose();
        pose.scale((float) (1 / scale), (float) (1 / scale), 1);
        pose.translate(Math.round((opened.place.pos().getX() + 0.5 - cameraX) * scale),
                Math.round((opened.place.pos().getZ() + 0.5 - cameraZ) * scale), DEPTH);
        pose.scale(size, size, 1);
        pose.translate(-PIN.width() / 2F, -PIN.height(), 0);
        PIN.draw(graphics, 0, 0);
        graphics.flush();
        pose.popPose();
    }

    /** What the map of this world is made by, or null outside a world. */
    @Nullable
    private static Object processor() throws ReflectiveOperationException {
        Object session = Class.forName(SESSION).getMethod("getCurrentSession").invoke(null);
        return session == null ? null : session.getClass().getMethod("getMapProcessor").invoke(session);
    }

    /** The dimension on the map now, or null. */
    @Nullable
    static Object shownDimension() throws ReflectiveOperationException {
        Object processor = processor();
        Object world = processor == null ? null : processor.getClass().getMethod("getMapWorld").invoke(processor);
        return world == null ? null : shown(world);
    }

    /** Whether the map's own button for players is on. */
    static boolean showsPlayers() throws ReflectiveOperationException {
        Object players = Class.forName(MAP).getField("trackedPlayerRenderer").get(null);
        return (boolean) players.getClass().getMethod("shouldRender", int.class, boolean.class).invoke(players, 0, false);
    }

    private static boolean shows(Opened map) {
        try {
            return shown(map.world) == map.place.dimension();
        } catch (ReflectiveOperationException | RuntimeException e) {
            return false;
        }
    }

    /** The dimension a map shows now, or null. */
    @Nullable
    private static Object shown(Object world) throws ReflectiveOperationException {
        Object dimension = world.getClass().getMethod("getCurrentDimension").invoke(world);
        return dimension == null ? null : dimension.getClass().getMethod("getDimId").invoke(dimension);
    }

    private static void putBack(Opened map) {
        try {
            // Another dimension picked by hand since then stays.
            if (map.world.getClass().getMethod("getCustomDimensionId").invoke(map.world) == map.place.dimension()) {
                pick(map.processor, map.world, null);
            }
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: Xaero's World Map keeps the dimension it was opened in: {}", e.toString());
        }
    }

    /** Has the map show a dimension; null is the player's own. */
    private static void pick(Object processor, Object world, @Nullable ResourceKey<Level> dimension)
            throws ReflectiveOperationException {
        world.getClass().getMethod("setCustomDimensionId", ResourceKey.class).invoke(world, dimension);
        processor.getClass().getMethod("checkForWorldUpdate").invoke(processor);
    }

    private static Field field(Object object, String name) throws ReflectiveOperationException {
        Field field = object.getClass().getDeclaredField(name);
        field.setAccessible(true);
        return field;
    }
}
