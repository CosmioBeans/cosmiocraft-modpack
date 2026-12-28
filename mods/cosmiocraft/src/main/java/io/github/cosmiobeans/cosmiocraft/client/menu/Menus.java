package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * Puts the pack's main menu and pause menu in place of the game's. Whichever title screen is about to open, the game's
 * or the one a menu mod (Cumulus, with the Aether's menu) picked, the pack's opens instead, except in the demo. The pause
 * menu is replaced when it shows its buttons. Both listen last, after the mods that swap or fill these screens.
 * Each has its switch in the player's settings ({@link ClientSettings}).
 */
public final class Menus {
    private Menus() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, false, ScreenEvent.Opening.class, Menus::onOpening);
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, false, ScreenEvent.Init.Post.class, Menus::onInit);
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingIn event) -> {
            PauseFacts.joined();
            Continue.record(Minecraft.getInstance());
        });
    }

    private static void onOpening(ScreenEvent.Opening event) {
        Screen next = event.getNewScreen();
        if (next instanceof MenuScreen) {
            return;
        }
        if (next instanceof TitleScreen && !Minecraft.getInstance().isDemo() && ClientSettings.PACK_MAIN_MENU.get()) {
            event.setNewScreen(new CosmioTitleScreen());
        } else if (next instanceof PauseScreen pause && pause.showsPauseMenu() && ClientSettings.PACK_PAUSE_MENU.get()) {
            event.setNewScreen(new CosmioPauseScreen());
        }
    }

    private static void onInit(ScreenEvent.Init.Post event) {
        if (event.getScreen() instanceof MenuScreen menu) {
            menu.dropForeign();
        }
    }
}
