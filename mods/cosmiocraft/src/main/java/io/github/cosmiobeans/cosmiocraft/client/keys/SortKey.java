package io.github.cosmiobeans.cosmiocraft.client.keys;

import com.mojang.blaze3d.platform.InputConstants;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.sorting.SortPayload;
import io.github.cosmiobeans.cosmiocraft.sorting.Sorting;
import javax.annotation.Nullable;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.gui.screens.inventory.CreativeModeInventoryScreen;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.client.settings.KeyConflictContext;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.network.PacketDistributor;
import org.lwjgl.glfw.GLFW;
import org.slf4j.Logger;

/**
 * The key Sort Inventory (the middle mouse button) sorts what the mouse is over, in every window with slots; the
 * server does it ({@link Sorting}). Over a container's storage it sorts that, over the player's three rows those, and
 * over the hotbar the hotbar. Between slots it takes the nearest one, and over slots with a purpose, such as a furnace's
 * or a crafting grid's, it sorts the player's rows, so a press anywhere in a window does something. A terminal of Applied
 * Energistics 2 keeps its list in order by itself, by the order its buttons set: a press over it moves nothing.
 *
 * <p>A backpack, barrel or chest of Sophisticated Backpacks and Storage sorts itself, by its own order and with the
 * slots its settings keep. This key asks it to and comes before that mod's own, which sits on the same button. Two
 * other uses of the button stay: with it a player in creative mode copies the item under the mouse, and a terminal of
 * Applied Energistics 2 opens the crafting of an item it can make. Render thread only.
 */
public final class SortKey {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** A held key sorts once, not for every repeat of the keyboard. */
    private static final long AGAIN_NANOS = 250_000_000L;
    private static final int SLOT = 16;
    private static final String SELF_SORTING = "net.p3pp3rf1y.sophisticatedcore.common.gui.StorageContainerMenuBase";
    private static final String TERMINAL_SLOT = "appeng.client.gui.me.common.RepoSlot";
    static final KeyMapping KEY = new KeyMapping("key.cosmiocraft.sort_inventory", KeyConflictContext.GUI,
            InputConstants.Type.MOUSE, GLFW.GLFW_MOUSE_BUTTON_MIDDLE, "key.categories.inventory");
    private static long pressedAt;

    private SortKey() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener(RegisterKeyMappingsEvent.class, event -> event.register(KEY));
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGH, ScreenEvent.MouseButtonPressed.Pre.class, event -> {
            if (pressed(event.getScreen(), InputConstants.Type.MOUSE.getOrCreate(event.getButton()),
                    event.getMouseX(), event.getMouseY())) {
                event.setCanceled(true);
            }
        });
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGH, ScreenEvent.KeyPressed.Pre.class, event -> {
            Minecraft minecraft = Minecraft.getInstance();
            double scale = minecraft.getWindow().getGuiScale();
            if (pressed(event.getScreen(), InputConstants.getKey(event.getKeyCode(), event.getScanCode()),
                    minecraft.mouseHandler.xpos() / scale, minecraft.mouseHandler.ypos() / scale)) {
                event.setCanceled(true);
            }
        });
    }

    /** A key or button went down in a window. Whether it was this key, with something to sort. */
    private static boolean pressed(Screen screen, InputConstants.Key key, double x, double y) {
        Minecraft minecraft = Minecraft.getInstance();
        LocalPlayer player = minecraft.player;
        ClientPacketListener connection = minecraft.getConnection();
        if (player == null || connection == null || !KEY.isActiveAndMatches(key)
                || !(screen instanceof AbstractContainerScreen<?> window) || screen instanceof CreativeModeInventoryScreen
                || key.getType() != InputConstants.Type.MOUSE && Typing.now()) {
            return false;
        }
        Slot over = window.getSlotUnderMouse();
        if (over != null && (copies(player, over, key) || crafts(over))) {
            return false;
        }
        Slot slot = over != null ? over : nearest(window, x, y);
        if (slot == null) {
            return false;
        }
        AbstractContainerMenu menu = window.getMenu();
        boolean storesItself = !Sorting.isOwn(slot, player) && extendsClass(menu, SELF_SORTING);
        boolean inOrder = slot.getClass().getName().equals(TERMINAL_SLOT);
        int target = SortPayload.OWN;
        if (!storesItself && !inOrder) {
            if (!connection.hasChannel(SortPayload.TYPE)) {
                return false;
            }
            if (Sorting.isHotbar(slot, player)) {
                target = SortPayload.HOTBAR;
            } else if (!Sorting.storage(menu, slot, player).isEmpty()) {
                target = slot.index;
            } else if (Sorting.own(menu, player).isEmpty()) {
                return false;
            }
        }
        long now = System.nanoTime();
        if (now - pressedAt >= AGAIN_NANOS) {
            pressedAt = now;
            if (storesItself) {
                if (!sortItself(menu)) {
                    return false;
                }
            } else if (!inOrder) {
                PacketDistributor.sendToServer(new SortPayload(menu.containerId, target));
            }
            minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, 1.0F));
        }
        return true;
    }

    /** Whether the game itself copies the item in this slot with this button, in creative mode. */
    private static boolean copies(LocalPlayer player, Slot slot, InputConstants.Key key) {
        return player.hasInfiniteMaterials() && slot.hasItem()
                && Minecraft.getInstance().options.keyPickItem.isActiveAndMatches(key);
    }

    /** Whether the slot shows an item that Applied Energistics 2's terminal can make: the button opens its crafting. */
    private static boolean crafts(Slot slot) {
        if (!slot.getClass().getName().equals(TERMINAL_SLOT)) {
            return false;
        }
        try {
            return (boolean) slot.getClass().getMethod("isCraftable").invoke(slot);
        } catch (ReflectiveOperationException e) {
            LOGGER.debug("The terminal's slot can't be read", e);
            return false;
        }
    }

    private static boolean sortItself(AbstractContainerMenu menu) {
        try {
            menu.getClass().getMethod("sort").invoke(menu);
            return true;
        } catch (ReflectiveOperationException e) {
            LOGGER.warn("This storage can't be asked to sort itself: {}", e.toString());
            return false;
        }
    }

    private static boolean extendsClass(Object object, String name) {
        for (Class<?> type = object.getClass(); type != null; type = type.getSuperclass()) {
            if (type.getName().equals(name)) {
                return true;
            }
        }
        return false;
    }

    /** The slot nearest to a point in the window, or null for a point outside of it. */
    @Nullable
    private static Slot nearest(AbstractContainerScreen<?> window, double x, double y) {
        double left = x - window.getGuiLeft();
        double top = y - window.getGuiTop();
        if (left < 0 || top < 0 || left >= window.getXSize() || top >= window.getYSize()) {
            return null;
        }
        Slot nearest = null;
        double least = Double.MAX_VALUE;
        for (Slot slot : window.getMenu().slots) {
            double across = left - (slot.x + SLOT / 2.0);
            double down = top - (slot.y + SLOT / 2.0);
            double distance = across * across + down * down;
            if (slot.isActive() && distance < least) {
                nearest = slot;
                least = distance;
            }
        }
        return nearest;
    }
}
