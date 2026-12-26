package io.github.cosmiobeans.cosmiocraft.client.emi;

import dev.emi.emi.api.widget.Bounds;
import dev.emi.emi.config.SidebarSide;
import dev.emi.emi.screen.EmiScreenBase;
import dev.emi.emi.screen.EmiScreenManager;
import dev.emi.emi.screen.widget.EmiSearchWidget;
import java.util.function.Consumer;
import net.minecraft.client.gui.screens.Screen;

/**
 * Keeps EMI's search bar off the open menu: {@code EmiSearchBarMixin} calls this each time EMI has placed its bar
 * for a screen, and {@link SearchBarPlace} says where it goes. Used only with EMI in the game.
 */
public final class SearchBar {
    /**
     * EMI's method that places the bar, which the mixin follows by its name alone. Never called from here: named so
     * that the build fails against an EMI that has no such method, where the mixin would only stop working.
     */
    static final Consumer<Screen> PLACED_BY = EmiScreenManager::addWidgets;

    private SearchBar() {
    }

    /** Moves the bar under the panel of searched items when it lies over the menu of {@code screen}. */
    public static void keepClear(Screen screen) {
        EmiScreenBase base = EmiScreenBase.getCurrent();
        EmiSearchWidget bar = EmiScreenManager.search;
        if (screen == null || base == null || base.isEmpty() || bar == null || !bar.isVisible()) {
            return;
        }
        EmiScreenManager.SidebarPanel panel = EmiScreenManager.getSearchPanel();
        EmiScreenManager.ScreenSpace space = panel == null ? null : panel.space;
        Bounds menu = base.bounds();
        SearchBarPlace.Place place = SearchBarPlace.clearOf(bar.getX(), bar.getY(), bar.getWidth(), bar.getHeight(),
                menu.x(), menu.y(), menu.width(), menu.height(), screen.height, space == null ? 0 : space.tx,
                space == null ? 0 : space.tw, panel != null && panel.side == SidebarSide.LEFT);
        if (place != null) {
            bar.setX(place.x());
            bar.setY(place.y());
            bar.setWidth(place.width());
        }
    }
}
