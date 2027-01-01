package io.github.cosmiobeans.cosmiocraft.client.map;

import com.mojang.logging.LogUtils;
import java.lang.reflect.Field;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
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
 */
public final class WorldMapAt {
    static final String MOD_ID = "xaeroworldmap";
    static final String SESSION = "xaero.map.WorldMapSession";
    static final String PROCESSOR = "xaero.map.MapProcessor";
    static final String SCREEN = "xaero.map.gui.GuiMap";
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Frames in which the view is set again after the dimension is there: the map moves it in the first of them. */
    private static final int FRAMES = 3;
    private static final long GIVE_UP_NANOS = 5_000_000_000L;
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
        private final long since = System.nanoTime();
        private int frames = FRAMES;

        Opened(Screen screen, Object processor, Object world, GlobalPos place) {
            this.screen = screen;
            this.processor = processor;
            this.world = world;
            this.place = place;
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

    /** Opens the map at a place. False where it can't, and then nothing has changed. */
    public static boolean open(GlobalPos place) {
        Minecraft minecraft = Minecraft.getInstance();
        if (!there() || minecraft.level == null || minecraft.player == null) {
            return false;
        }
        try {
            Object session = Class.forName(SESSION).getMethod("getCurrentSession").invoke(null);
            Object processor = session == null ? null : session.getClass().getMethod("getMapProcessor").invoke(session);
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
            opened = new Opened(screen, processor, world, place);
            return true;
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: Xaero's World Map can't be opened at a place: {}", e.toString());
            return false;
        }
    }

    /** Moves the view to the place, once the map shows its dimension. */
    private static void look(Opened map) {
        try {
            Object dimension = map.world.getClass().getMethod("getCurrentDimension").invoke(map.world);
            if (dimension == null || dimension.getClass().getMethod("getDimId").invoke(dimension) != map.place.dimension()) {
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
