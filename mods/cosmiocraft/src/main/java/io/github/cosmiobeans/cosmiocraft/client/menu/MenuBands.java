package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import java.lang.ref.WeakReference;
import java.util.Collections;
import java.util.Map;
import java.util.WeakHashMap;
import javax.annotation.Nullable;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractSelectionList;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.layouts.HeaderAndFooterLayout;
import net.minecraft.client.gui.screens.Screen;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * The main menu's dark band on the game's other menus: Options and its screens, the lists of worlds, servers and
 * resource packs, the statistics, the advancements, the settings of a mod. Such a screen has a head with its title
 * and a foot with its buttons. Both get the band's ground with its line toward the middle, so a title and a row of
 * buttons sit on the band that the main menu and the pause menu have.
 *
 * <p>A screen takes part by how it is built, not by a list of names: it lays itself out with the game's head and
 * foot ({@link HeaderAndFooterLayout}, which {@code HeaderAndFooterLayoutMixin} tells of), or it holds a list as wide
 * as the window, whose top and bottom are the edges of its head and its foot. Every other screen stays as it is: a
 * question in the middle of the window, the death screen, a screen a mod builds its own way. The lines the game draws
 * above and below a list are the band's own two rows of pixels (the pictures {@code header_separator.png} and
 * {@code footer_separator.png}), so a list meets the band without a seam. The setting
 * {@link ClientSettings#MENU_BANDS} turns the bands off.
 */
public final class MenuBands {
    /** The newest layout of each screen that has one. A layout holds its screen, so it is held loosely here. */
    private static final Map<Screen, WeakReference<HeaderAndFooterLayout>> LAYOUTS =
            Collections.synchronizedMap(new WeakHashMap<>());

    private MenuBands() {
    }

    /**
     * How high the bands of a screen are, in the game's units from the window's top and from its bottom; 0 where it
     * has none.
     */
    public record Bands(int head, int foot) {
        /**
         * The bands for a head that ends at {@code headBottom} and a foot that starts at {@code footTop}, in a window
         * {@code height} high, or null where the two leave nothing between them or lie outside the window: such a
         * screen isn't built the way the bands expect.
         */
        @Nullable
        public static Bands between(int headBottom, int footTop, int height) {
            if (headBottom < 0 || footTop > height || footTop - headBottom < 1) {
                return null;
            }
            // A line alone is no band: a head or a foot of fewer than two rows has none.
            int head = headBottom < 2 ? 0 : headBottom;
            int foot = height - footTop < 2 ? 0 : height - footTop;
            return head == 0 && foot == 0 ? null : new Bands(head, foot);
        }
    }

    /** Listens for the screens' backgrounds. A player's game only. */
    public static void register() {
        NeoForge.EVENT_BUS.addListener(ScreenEvent.BackgroundRendered.class, MenuBands::onBackground);
    }

    /** A screen has made the layout of its head and its foot. Called from the game's code. */
    public static void laidOut(Screen screen, HeaderAndFooterLayout layout) {
        LAYOUTS.put(screen, new WeakReference<>(layout));
    }

    private static void onBackground(ScreenEvent.BackgroundRendered event) {
        Screen screen = event.getScreen();
        if (screen instanceof MenuScreen || !ClientSettings.MENU_BANDS.get()) {
            return;
        }
        Bands bands = bands(screen);
        if (bands == null) {
            return;
        }
        GuiGraphics graphics = event.getGuiGraphics();
        if (bands.head() > 0) {
            graphics.fill(0, 0, screen.width, bands.head() - 1, MenuLook.SIDE);
            graphics.fill(0, bands.head() - 1, screen.width, bands.head(), MenuLook.LINE);
        }
        if (bands.foot() > 0) {
            int top = screen.height - bands.foot();
            graphics.fill(0, top, screen.width, top + 1, MenuLook.LINE);
            graphics.fill(0, top + 1, screen.width, screen.height, MenuLook.SIDE);
        }
    }

    @Nullable
    private static Bands bands(Screen screen) {
        WeakReference<HeaderAndFooterLayout> held = LAYOUTS.get(screen);
        HeaderAndFooterLayout layout = held == null ? null : held.get();
        if (layout != null) {
            return Bands.between(layout.getHeaderHeight(), screen.height - layout.getFooterHeight(), screen.height);
        }
        for (GuiEventListener child : screen.children()) {
            if (child instanceof AbstractSelectionList<?> list && list.getX() <= 0
                    && list.getRight() >= screen.width) {
                return Bands.between(list.getY(), list.getBottom(), screen.height);
            }
        }
        return null;
    }
}
