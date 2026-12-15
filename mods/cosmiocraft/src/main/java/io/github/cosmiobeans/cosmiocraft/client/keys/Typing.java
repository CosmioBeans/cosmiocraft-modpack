package io.github.cosmiobeans.cosmiocraft.client.keys;

import java.lang.ref.WeakReference;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractSignEditScreen;
import net.minecraft.client.gui.screens.inventory.BookEditScreen;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * Whether the keyboard is writing text at the moment: in the chat, a sign, a book, or any text field of any mod. Keys
 * that act while a screen is open ask this first, so that a letter written into an anvil's name or a search doesn't
 * also speak, open a backpack or delete an item. Render thread only.
 *
 * <p>Text fields are found where they are drawn (EditBoxMixin) rather than in the screen's own parts: the recipe
 * book's search and the fields JEI and Quark lay over a screen are not among those. Screens with text input of their
 * own making (Create's clipboard, FTB's screens) are known from the first letter they take.
 */
public final class Typing {
    /** A field not drawn for this long has gone, whatever it says of itself; long enough for a slow frame. */
    private static final long DRAWN_NANOS = 1_000_000_000L;
    private static final WeakReference<Screen> NO_SCREEN = new WeakReference<>(null);
    private static WeakReference<EditBox> field = new WeakReference<>(null);
    private static WeakReference<Screen> fieldScreen = NO_SCREEN;
    private static long drawnAt;
    /** The screen that took the last letter typed, or {@link #NO_SCREEN}. */
    private static WeakReference<Screen> letterTaken = NO_SCREEN;

    private Typing() {
    }

    public static void register() {
        // A letter is taken unless the event for letters nothing took follows; a mod that takes one cancels the first.
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, true, ScreenEvent.CharacterTyped.Pre.class,
                event -> letterTaken = new WeakReference<>(event.getScreen()));
        NeoForge.EVENT_BUS.addListener(ScreenEvent.CharacterTyped.Post.class, event -> letterTaken = NO_SCREEN);
        // A click can leave the text field; the next letter tells.
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, true, ScreenEvent.MouseButtonPressed.Pre.class,
                event -> letterTaken = NO_SCREEN);
    }

    /** A text field is being drawn. */
    public static void drawn(EditBox box) {
        if (box.canConsumeInput()) {
            if (field.get() != box) {
                field = new WeakReference<>(box);
            }
            Screen screen = Minecraft.getInstance().screen;
            if (fieldScreen.get() != screen) {
                fieldScreen = new WeakReference<>(screen);
            }
            drawnAt = System.nanoTime();
        }
    }

    public static boolean now() {
        Screen screen = Minecraft.getInstance().screen;
        if (screen == null) {
            return false;
        }
        if (screen instanceof AbstractSignEditScreen || screen instanceof BookEditScreen || letterTaken.get() == screen) {
            return true;
        }
        EditBox box = field.get();
        return box != null && fieldScreen.get() == screen && box.canConsumeInput()
                && System.nanoTime() - drawnAt < DRAWN_NANOS;
    }
}
