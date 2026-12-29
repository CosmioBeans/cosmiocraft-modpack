package io.github.cosmiobeans.cosmiocraft.client.emi;

import dev.emi.emi.screen.EmiScreenManager;
import dev.emi.emi.screen.widget.EmiSearchWidget;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;

/**
 * Leaves the keyboard to a text field: {@code EmiKeysMixin} asks this before EMI looks at a key pressed in a window.
 * EMI takes a window's keys before the window does, for its keys on the item under the mouse (recipes, uses,
 * favorites), and stands back only for a text field that is one of the screen's own parts, the first of them it
 * comes to. The recipe book's search and the fields that mods lay over a window (Quark's search in a chest) are not
 * among those, so a letter written there opened the recipes of whatever item the mouse was over. {@link Typing}
 * knows every text field by its being drawn. Used only with EMI in the game.
 */
public final class EmiKeys {
    /** EMI's method that takes a window's keys, which the mixin follows by its name alone; see {@link SearchBar}. */
    static final Keys TAKEN_BY = EmiScreenManager::keyPressed;

    /** A key press as EMI is told of it. */
    interface Keys {
        boolean pressed(int keyCode, int scanCode, int modifiers);
    }

    private EmiKeys() {
    }

    /** Whether a key pressed now is for a text field other than EMI's own search bar, which EMI serves itself. */
    public static boolean forATextField() {
        EmiSearchWidget bar = EmiScreenManager.search;
        return (bar == null || !bar.isFocused()) && Typing.now();
    }
}
