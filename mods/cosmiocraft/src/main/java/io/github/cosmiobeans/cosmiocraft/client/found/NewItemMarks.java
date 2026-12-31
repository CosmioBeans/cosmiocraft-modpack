package io.github.cosmiobeans.cosmiocraft.client.found;

import com.google.common.collect.Iterables;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.ContainerScreenEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * A small star in the corner of a slot marks an item that was picked up since the inventory was last looked at
 * ({@link NewItems}). It shows in every window that has the player's own slots: the inventory, a chest, a backpack,
 * a machine. It goes when the pointer passes over the item, when the item is taken in the hand, and for all items when
 * the window closes. {@link ClientSettings#NEW_ITEM_MARKS} turns it off.
 */
public final class NewItemMarks {
    private static final ResourceLocation STAR =
            ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "new_item");
    private static final int SIZE = 7;
    /** Above an item and its count, which end at 200, and below the item on the pointer, which begins at 232. */
    private static final int ABOVE_ITEMS = 210;

    private static final NewItems ITEMS = new NewItems();
    /** The window that has shown the marks, so that its closing counts as a look at them. */
    private static Screen shown;

    private NewItemMarks() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(ClientTickEvent.Post.class, event -> tick(Minecraft.getInstance().player));
        NeoForge.EVENT_BUS.addListener(ClientPlayerNetworkEvent.LoggingOut.class, event -> ITEMS.forget());
        NeoForge.EVENT_BUS.addListener(ContainerScreenEvent.Render.Foreground.class,
                event -> draw(event.getContainerScreen(), event.getGuiGraphics()));
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Closing.class, event -> {
            if (event.getScreen() == shown) {
                shown = null;
                ITEMS.allSeen();
            }
        });
    }

    /** The server says that this player has picked this up; its slot follows a moment later. */
    public static void pickedUp(ItemStack stack) {
        LocalPlayer player = Minecraft.getInstance().player;
        if (player != null && ClientSettings.NEW_ITEM_MARKS.get()) {
            ITEMS.pickedUp(stack, held(player));
        }
    }

    private static void tick(LocalPlayer player) {
        if (player == null) {
            return;
        }
        ITEMS.tick(held(player));
        if (Minecraft.getInstance().screen == null) {
            ITEMS.seen(player.getMainHandItem());
        }
    }

    private static void draw(AbstractContainerScreen<?> screen, GuiGraphics graphics) {
        if (!ITEMS.any() || !ClientSettings.NEW_ITEM_MARKS.get()) {
            return;
        }
        Slot under = screen.getSlotUnderMouse();
        if (under != null && under.container instanceof Inventory) {
            ITEMS.seen(under.getItem());
        }
        shown = screen;
        graphics.pose().pushPose();
        graphics.pose().translate(0, 0, ABOVE_ITEMS);
        for (Slot slot : screen.getMenu().slots) {
            if (slot.container instanceof Inventory && slot.isActive() && ITEMS.isNew(slot.getItem())) {
                graphics.blitSprite(STAR, slot.x - 1, slot.y - 1, SIZE, SIZE);
            }
        }
        graphics.pose().popPose();
    }

    private static Iterable<ItemStack> held(LocalPlayer player) {
        Inventory inventory = player.getInventory();
        return Iterables.concat(inventory.items, inventory.armor, inventory.offhand);
    }
}
