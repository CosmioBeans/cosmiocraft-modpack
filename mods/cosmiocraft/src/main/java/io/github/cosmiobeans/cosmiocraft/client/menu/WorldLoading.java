package io.github.cosmiobeans.cosmiocraft.client.menu;

import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.mixin.LevelLoadingScreenAccessor;
import io.github.cosmiobeans.cosmiocraft.client.mixin.ReceivingLevelScreenAccessor;
import net.minecraft.client.gui.screens.GenericMessageScreen;
import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.client.gui.screens.ReceivingLevelScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.resources.language.I18n;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * The waits between worlds, drawn as the pack's loading screen ({@link LoadingLook#between}): the menus' dark ground,
 * the cube and the pack's name, the green bar, and under it a line that says what the game does. A world of one's own
 * that loads has how far it got on the bar and as a number. The others have a piece of the bar that travels along it,
 * since the game can't tell how far it is.
 *
 * <p>They are three of the game's screens: the one of a world that loads, "Loading terrain" where the game would show
 * the main menu's picture behind it (through a Nether portal or an End portal it keeps the portal's own), and the one
 * that holds a single line, such as "Saving world". A screen a mod puts in place of one of them, such as the Aether's
 * on the way up, is left alone.
 *
 * <p>The game's screen still runs and draws first, and the pack's is laid over it, before anyone else's additions: what
 * the screen does besides drawing, such as reading its line out, goes on, and what is drawn on it afterwards, such as
 * the tip at the foot ({@code LoadingTips}), stays. The setting {@link ClientSettings#WORLD_LOADING} turns it off.
 */
public final class WorldLoading {
    private static final String WORLD = "cosmiocraft.loading.world";
    private static final String TERRAIN = "cosmiocraft.loading.terrain";

    private WorldLoading() {
    }

    /** Listens for the screens that are drawn. A player's game only. */
    public static void register() {
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, ScreenEvent.Render.Post.class, WorldLoading::onRender);
    }

    private static void onRender(ScreenEvent.Render.Post event) {
        Screen screen = event.getScreen();
        Class<?> kind = screen.getClass();
        if (kind != LevelLoadingScreen.class && kind != ReceivingLevelScreen.class
                && kind != GenericMessageScreen.class || !ClientSettings.WORLD_LOADING.get()) {
            return;
        }
        if (screen instanceof LevelLoadingScreenAccessor loading) {
            int percent = loading.cosmiocraft$progressListener().getProgress();
            LoadingLook.between(event.getGuiGraphics(), I18n.get(WORLD), Math.clamp(percent, 0, 100) / 100F);
        } else if (screen instanceof ReceivingLevelScreenAccessor receiving) {
            if (receiving.cosmiocraft$reason() == ReceivingLevelScreen.Reason.OTHER) {
                LoadingLook.between(event.getGuiGraphics(), I18n.get(TERRAIN), -1);
            }
        } else {
            LoadingLook.between(event.getGuiGraphics(), screen.getTitle().getString(), -1);
        }
    }
}
