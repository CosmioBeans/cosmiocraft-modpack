package io.github.cosmiobeans.cosmiocraft.gametest.client;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import java.lang.reflect.Field;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Consumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.texture.TextureManager;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.BufferUtils;
import org.lwjgl.glfw.GLFW;
import org.lwjgl.opengl.GL11;
import org.slf4j.Logger;

/**
 * Development only: measures how light the windows of the game and its mods are, for {@code tools/check-windows.py}.
 * A window of the game's own kind is light gray; the pack's dark look repaints the pictures windows are drawn from,
 * and a window it doesn't reach stays light.
 *
 * <p>It works in two ways. For the blocks, it goes through every block that can have a window (one that keeps a block
 * entity, or names a menu), one of each kind: it sets the block two blocks in front of the player, right-clicks it
 * with an empty hand, waits a few ticks for a screen, measures it, closes it and clears the place. For one screen, it
 * measures the screen that is open and leaves it open. The player stands in a closed room of a dark block (the
 * pack's steps build it), so that what is light in the picture is the window.
 *
 * <p>A measurement reads the picture once the screen has drawn itself and logs, for {@code DevSteps: window}: where
 * the window came from (a block's id, or the name given), the screen's class, its menu, the window's box in
 * interface pixels where the screen is of the game's container kind, how many of a thousand pixels in the box are
 * light (in the whole picture where there is no box), the same for the whole picture, the box's mean brightness, the
 * pictures the game loaded while the window was open (a picture loaded for an earlier window is not named again),
 * and the window's title. A picture of each measured window is saved as {@code screenshots/windows/NAME.png}, the
 * name being the block's id or the name given, with {@code -} for the colon and the slashes.
 */
final class WindowMeter {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** A pixel counts as light from this brightness on, of 255: the game's own window gray has 198, its slots 139. */
    private static final int LIGHT = 120;
    /** Ticks to wait for the game to know a block that was set, and for a screen after the click. */
    private static final int SEEN_TICKS = 8;
    private static final int SCREEN_TICKS = 6;
    /** Ticks a screen is left alone before it is measured: its contents arrive, its pictures load. */
    private static final int SETTLE_TICKS = 5;
    private static final int MEASURE_TICKS = 40;
    /** Blocks between two sweeps of dropped items. */
    private static final int SWEEP = 40;

    private enum Phase { START, PLACE, SEEN, SCREEN, SETTLE, MEASURE, CLEAR, DONE }

    private final Minecraft minecraft = Minecraft.getInstance();
    private final Consumer<ScreenEvent.Render.Post> listener = this::onRender;
    private final String name;
    private final Set<String> skip;
    private final List<String> only;
    private List<ResourceLocation> blocks = List.of();
    private Phase phase = Phase.START;
    private int next;
    private int ticks;
    private int windows;
    private BlockPos place;
    private Vec3 home;
    private ResourceKey<Level> world;
    private Set<ResourceLocation> known = Set.of();
    private Screen wanted;
    private String measured;

    /**
     * For the blocks, without those ids (or {@code namespace:*} for all of a mod's). With ids in {@code only}, for
     * those blocks alone, in that order: the second look at a window that was changed.
     */
    static WindowMeter blocks(Set<String> skip, List<String> only) {
        return new WindowMeter(null, skip, only);
    }

    /** For the screen that is open, logged under that name. */
    static WindowMeter screen(String name) {
        return new WindowMeter(name, Set.of(), List.of());
    }

    private WindowMeter(String name, Set<String> skip, List<String> only) {
        this.name = name;
        this.skip = skip;
        this.only = only;
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, false, ScreenEvent.Render.Post.class, listener);
    }

    /** One step further, once a tick. True when everything is measured. */
    boolean tick() {
        LocalPlayer player = minecraft.player;
        ClientLevel level = minecraft.level;
        if (phase == Phase.DONE) {
            return true;
        }
        if (player == null || level == null || minecraft.gameMode == null) {
            return false;
        }
        switch (phase) {
            case START -> start(player, level);
            case PLACE -> {
                if (next == blocks.size()) {
                    LOGGER.info("DevSteps: windows done {} blocks {} windows", blocks.size(), windows);
                    end();
                    break;
                }
                ResourceLocation id = blocks.get(next);
                LOGGER.info("DevSteps: window try {}", id);
                known = pictures();
                player.connection.sendCommand("setblock " + at(place) + " " + id);
                ticks = 0;
                phase = Phase.SEEN;
            }
            case SEEN -> {
                if (!level.getBlockState(place).isAir()) {
                    BlockHitResult hit = new BlockHitResult(Vec3.atCenterOf(place), Direction.NORTH, place, false);
                    minecraft.gameMode.useItemOn(player, InteractionHand.MAIN_HAND, hit);
                    ticks = 0;
                    phase = Phase.SCREEN;
                } else if (++ticks > SEEN_TICKS) {
                    phase = Phase.CLEAR;
                }
            }
            case SCREEN -> {
                if (minecraft.screen != null) {
                    park();
                    ticks = 0;
                    phase = Phase.SETTLE;
                } else if (++ticks > SCREEN_TICKS) {
                    phase = Phase.CLEAR;
                }
            }
            case SETTLE -> {
                if (minecraft.screen == null) {
                    phase = name == null ? Phase.CLEAR : Phase.DONE;
                } else if (++ticks > SETTLE_TICKS) {
                    measured = null;
                    wanted = minecraft.screen;
                    ticks = 0;
                    phase = Phase.MEASURE;
                }
            }
            case MEASURE -> {
                if (measured != null) {
                    LOGGER.info("DevSteps: window from {} {}", name != null ? name : blocks.get(next), measured);
                    windows++;
                    wanted = null;
                    if (name != null) {
                        end();
                    } else {
                        phase = Phase.CLEAR;
                    }
                } else if (++ticks > MEASURE_TICKS || minecraft.screen != wanted) {
                    LOGGER.info("DevSteps: window unmeasured {}", name != null ? name : blocks.get(next));
                    wanted = null;
                    if (name != null) {
                        end();
                    } else {
                        phase = Phase.CLEAR;
                    }
                }
            }
            case CLEAR -> {
                if (minecraft.screen instanceof AbstractContainerScreen<?>) {
                    player.closeContainer();
                } else if (minecraft.screen != null) {
                    minecraft.setScreen(null);
                }
                player.connection.sendCommand("fill " + at(place.offset(-1, 0, -1)) + " " + at(place.offset(1, 2, 1))
                        + " minecraft:air");
                if (next % SWEEP == SWEEP - 1) {
                    player.connection.sendCommand("kill @e[type=!minecraft:player,distance=..12]");
                }
                if (level.dimension() != world || player.position().distanceToSqr(home) > 4) {
                    LOGGER.info("DevSteps: window moved {}", blocks.get(next));
                    player.connection.sendCommand("execute in " + world.location() + " run tp @s " + home.x + " "
                            + home.y + " " + home.z + " 0 0");
                }
                next++;
                phase = Phase.PLACE;
            }
            default -> {
            }
        }
        return phase == Phase.DONE;
    }

    private void start(LocalPlayer player, ClientLevel level) {
        if (name != null) {
            known = Set.of();
            park();
            ticks = 0;
            phase = Phase.SETTLE;
            return;
        }
        home = player.position();
        world = level.dimension();
        place = player.blockPosition().offset(0, 0, 2);
        blocks = only.isEmpty() ? candidates(level, place) : named();
        LOGGER.info("DevSteps: windows blocks {} of {} at {}", blocks.size(), BuiltInRegistries.BLOCK.size(),
                at(place));
        phase = Phase.PLACE;
    }

    private void end() {
        NeoForge.EVENT_BUS.unregister(listener);
        phase = Phase.DONE;
    }

    /**
     * Puts the pointer at the left edge of the game's window. A screen opens with it in the middle, where it lights
     * the slot below it and opens the tooltip of an item there, and both would count as light.
     */
    private void park() {
        if (DevSteps.hidden()) {
            // A hidden game leaves the pointer where the person at the computer has it.
            return;
        }
        GLFW.glfwSetCursorPos(minecraft.getWindow().getWindow(), 1, minecraft.getWindow().getScreenHeight() / 2.0);
    }

    /** The blocks named one by one, those that exist. */
    private List<ResourceLocation> named() {
        List<ResourceLocation> ids = new ArrayList<>();
        for (String id : only) {
            ResourceLocation block = ResourceLocation.tryParse(id);
            if (block != null && BuiltInRegistries.BLOCK.containsKey(block) && !skip.contains(id)) {
                ids.add(block);
            } else {
                LOGGER.info("DevSteps: window unknown {}", id);
            }
        }
        return ids;
    }

    /**
     * One block of each kind that can have a window: the first by id of every pair of a block's class and its block
     * entity's class, and of every class of a block without one that names a menu.
     */
    private List<ResourceLocation> candidates(ClientLevel level, BlockPos at) {
        Map<String, ResourceLocation> kinds = new LinkedHashMap<>();
        for (ResourceLocation id : new TreeSet<>(BuiltInRegistries.BLOCK.keySet())) {
            if (skip.contains(id.toString()) || skip.contains(id.getNamespace() + ":*")) {
                continue;
            }
            Block block = BuiltInRegistries.BLOCK.get(id);
            BlockState state = block.defaultBlockState();
            String kind = null;
            try {
                if (block instanceof EntityBlock holder) {
                    BlockEntity entity = holder.newBlockEntity(at, state);
                    kind = block.getClass().getName() + "/" + (entity == null ? "-" : entity.getClass().getName());
                } else if (state.getMenuProvider(level, at) != null) {
                    kind = block.getClass().getName();
                }
            } catch (RuntimeException | LinkageError e) {
                // A block that can't answer outside a server's world: by its class alone.
                kind = block instanceof EntityBlock ? block.getClass().getName() + "/?" : null;
            }
            if (kind != null) {
                kinds.putIfAbsent(kind, id);
            }
        }
        return List.copyOf(kinds.values());
    }

    /** The screen has drawn itself: reads the picture if this is the screen to measure. */
    private void onRender(ScreenEvent.Render.Post event) {
        Screen screen = event.getScreen();
        if (screen != wanted || measured != null) {
            return;
        }
        event.getGuiGraphics().flush();
        int width = minecraft.getWindow().getWidth();
        int height = minecraft.getWindow().getHeight();
        ByteBuffer pixels = BufferUtils.createByteBuffer(width * height * 4);
        RenderSystem.pixelStore(GL11.GL_PACK_ALIGNMENT, 1);
        RenderSystem.readPixels(0, 0, width, height, GL11.GL_RGBA, GL11.GL_UNSIGNED_BYTE, pixels);
        int scale = (int) minecraft.getWindow().getGuiScale();
        int[] whole = light(pixels, width, height, 0, 0, width, height);
        String box = "- - - -";
        int[] inBox = whole;
        if (screen instanceof AbstractContainerScreen<?> container && container.getXSize() > 0
                && container.getYSize() > 0) {
            box = container.getGuiLeft() + " " + container.getGuiTop() + " " + container.getXSize() + " "
                    + container.getYSize();
            inBox = light(pixels, width, height, container.getGuiLeft() * scale, container.getGuiTop() * scale,
                    container.getXSize() * scale, container.getYSize() * scale);
        }
        String menu = "-";
        if (screen instanceof AbstractContainerScreen<?> container) {
            try {
                ResourceLocation type = BuiltInRegistries.MENU.getKey(container.getMenu().getType());
                menu = type == null ? "-" : type.toString();
            } catch (UnsupportedOperationException e) {
                menu = "-";
            }
        }
        Set<ResourceLocation> loaded = new TreeSet<>(pictures());
        loaded.removeAll(known);
        List<String> named = new ArrayList<>();
        for (ResourceLocation picture : loaded) {
            if (picture.getPath().endsWith(".png")) {
                named.add(picture.toString());
            }
        }
        String file = (name != null ? name : blocks.get(next).toString()).replaceAll("[^a-z0-9_.-]", "-") + ".png";
        try {
            Files.createDirectories(minecraft.gameDirectory.toPath().resolve("screenshots").resolve("windows"));
            Screenshot.grab(minecraft.gameDirectory, "windows/" + file, minecraft.getMainRenderTarget(), message -> {
            });
        } catch (IOException | RuntimeException e) {
            LOGGER.warn("DevSteps: no picture of {}: {}", file, e.toString());
        }
        measured = "screen " + screen.getClass().getName() + " menu " + menu + " box " + box + " light " + inBox[0]
                + " frame " + whole[0] + " mean " + inBox[1] + " pictures "
                + (named.isEmpty() ? "-" : String.join(",", named)) + " title " + screen.getTitle().getString();
    }

    /**
     * How many of a thousand pixels of that part of the picture are light, and the part's mean brightness. The part is
     * given from the top left corner, as the interface counts; the picture's rows run from the bottom.
     */
    private static int[] light(ByteBuffer pixels, int width, int height, int left, int top, int partWidth,
            int partHeight) {
        int fromX = Math.max(left, 0);
        int toX = Math.min(left + partWidth, width);
        int fromY = Math.max(top, 0);
        int toY = Math.min(top + partHeight, height);
        long count = 0;
        long light = 0;
        long sum = 0;
        for (int y = fromY; y < toY; y++) {
            int row = (height - 1 - y) * width * 4;
            for (int x = fromX; x < toX; x++) {
                int at = row + x * 4;
                int brightness = (299 * (pixels.get(at) & 0xFF) + 587 * (pixels.get(at + 1) & 0xFF)
                        + 114 * (pixels.get(at + 2) & 0xFF)) / 1000;
                sum += brightness;
                if (brightness >= LIGHT) {
                    light++;
                }
                count++;
            }
        }
        if (count == 0) {
            return new int[] {0, 0};
        }
        return new int[] {(int) (light * 1000 / count), (int) (sum / count)};
    }

    /** The pictures the game has loaded so far. The game keeps the list to itself, so it is read from its field. */
    @SuppressWarnings("unchecked")
    private Set<ResourceLocation> pictures() {
        try {
            Field field = TextureManager.class.getDeclaredField("byPath");
            field.setAccessible(true);
            return Set.copyOf(((Map<ResourceLocation, ?>) field.get(minecraft.getTextureManager())).keySet());
        } catch (ReflectiveOperationException | RuntimeException e) {
            return Set.of();
        }
    }

    private static String at(BlockPos pos) {
        return pos.getX() + " " + pos.getY() + " " + pos.getZ();
    }
}
