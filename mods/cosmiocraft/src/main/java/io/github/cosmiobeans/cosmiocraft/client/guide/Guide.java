package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.mojang.blaze3d.platform.InputConstants;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import io.github.cosmiobeans.cosmiocraft.client.links.ClientLinks;
import io.github.cosmiobeans.cosmiocraft.guide.HomesPayload;
import javax.annotation.Nullable;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.event.RenderFrameEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.client.settings.KeyConflictContext;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;

/**
 * The Guide: a window that answers questions about the pack from what the running game knows, without any service
 * outside of it. A key opens it, in the world and in a window, there at the item under the mouse; the pause menu has it
 * too. This class is the way in; {@link GuideBook} holds the pages and {@link GuideScreen} shows them. Render thread
 * only.
 */
public final class Guide {
    static final KeyMapping KEY = new KeyMapping("key.cosmiocraft.guide", KeyConflictContext.UNIVERSAL,
            InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_F7, "key.categories.misc");
    /** The Guide that opened another mod's window over itself, and how the names of that window's classes begin. */
    @Nullable
    private static GuideScreen left;
    private static String leftFor = "";

    private Guide() {
    }

    public static void register(IEventBus modBus) {
        modBus.addListener(RegisterKeyMappingsEvent.class, event -> event.register(KEY));
        NeoForge.EVENT_BUS.addListener(ClientTickEvent.Post.class, event -> {
            while (KEY.consumeClick()) {
                if (Minecraft.getInstance().screen == null) {
                    open(null);
                }
            }
        });
        NeoForge.EVENT_BUS.addListener(ScreenEvent.KeyPressed.Pre.class, event -> {
            Screen screen = event.getScreen();
            if (Minecraft.getInstance().player == null || screen instanceof ChatScreen || Typing.now()
                    && !(screen instanceof GuideScreen) || !KEY.isActiveAndMatches(
                    InputConstants.getKey(event.getKeyCode(), event.getScanCode()))) {
                return;
            }
            if (screen instanceof GuideScreen guide) {
                if (GuideScreen.writesNothing(event.getKeyCode())) {
                    guide.onClose();
                    event.setCanceled(true);
                }
                return;
            }
            ItemStack under = ClientLinks.underMouse(screen);
            if (under.isEmpty()) {
                open(screen);
            } else {
                open(screen, under);
            }
            event.setCanceled(true);
        });
        NeoForge.EVENT_BUS.addListener(RenderFrameEvent.Pre.class, event -> GuideBook.onFrame());
        NeoForge.EVENT_BUS.addListener(ClientPlayerNetworkEvent.LoggingOut.class, event -> {
            GuideBook.forget();
            left = null;
        });
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Opening.class, Guide::onOpening);
        NeoForge.EVENT_BUS.addListener(ScreenEvent.Closing.class, event -> {
            if (left != null && event.getScreen().getClass().getName().startsWith(leftFor)) {
                // What comes next is only known once the game has changed its window.
                Minecraft.getInstance().tell(Guide::comeBack);
            }
        });
    }

    public static Component title() {
        return Component.translatable("cosmiocraft.guide");
    }

    /** What the server tells of the mobs' homes. */
    public static void onHomes(HomesPayload payload) {
        GuideBook.onHomes(payload);
    }

    /** Opens the Guide as it was left, over a window that it goes back to. */
    public static void open(@Nullable Screen over) {
        GuideBook book = GuideBook.get();
        if (book != null) {
            Minecraft.getInstance().setScreen(new GuideScreen(book, over, null));
        }
    }

    private static void open(@Nullable Screen over, ItemStack item) {
        GuideBook book = GuideBook.get();
        if (book != null) {
            Minecraft.getInstance().setScreen(new GuideScreen(book, over, book.page(item.getItem())));
        }
    }

    /**
     * The Guide opens a window of another mod, whose class names begin with {@code classes}: when that one closes, the
     * Guide is there again. Such a window goes back to the world or to a window with slots by itself.
     */
    static void leave(GuideScreen guide, String classes, Runnable open) {
        Minecraft minecraft = Minecraft.getInstance();
        Screen over = guide.over();
        left = null;
        minecraft.setScreen(over instanceof AbstractContainerScreen<?> ? over : null);
        left = guide;
        leftFor = classes;
        open.run();
        if (minecraft.screen == null || !minecraft.screen.getClass().getName().startsWith(classes)) {
            // It didn't open.
            left = null;
            minecraft.setScreen(guide);
        }
    }

    /** Back to the Guide from a window that left the player in the world. */
    private static void comeBack() {
        Minecraft minecraft = Minecraft.getInstance();
        GuideScreen guide = left;
        if (guide != null && minecraft.screen == null && minecraft.player != null && minecraft.player.isAlive()) {
            left = null;
            minecraft.setScreen(guide);
        }
    }

    /** Back to the Guide from a window that goes to a window with slots. */
    private static void onOpening(ScreenEvent.Opening event) {
        Screen now = event.getCurrentScreen();
        Screen next = event.getNewScreen();
        if (left == null || now == null || !now.getClass().getName().startsWith(leftFor)
                || next != null && next.getClass().getName().startsWith(leftFor)) {
            return;
        }
        if (next == null || next instanceof AbstractContainerScreen<?>) {
            event.setNewScreen(left);
        }
        left = null;
    }
}
