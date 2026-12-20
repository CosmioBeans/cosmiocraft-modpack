package io.github.cosmiobeans.cosmiocraft.client.menu;

/**
 * One of the pack's own menus. It holds only the buttons it made: those other mods add to the main menu and the pause
 * menu are taken away, so each menu shows the pack's choice of buttons.
 */
interface MenuScreen {
    /** Takes away every button and other part of the screen that the menu didn't make itself. */
    void dropForeign();
}
