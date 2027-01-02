package io.github.cosmiobeans.cosmiocraft.client.map;

import io.github.cosmiobeans.cosmiocraft.links.PlaceText;
import io.github.cosmiobeans.cosmiocraft.links.PlaceText.Place;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * A click on a place link in the chat opens Xaero's World Map there ({@link WorldMapAt}), with a mark on the place. The
 * link carries its place as the text that a click with Shift writes, with the dimension. Where the map can't open, the
 * game does what the link says to a game without the mod: it copies the numbers.
 */
public final class PlaceClicks {
    private PlaceClicks() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(ScreenEvent.MouseButtonPressed.Pre.class, PlaceClicks::onClick);
        WorldMapAt.register();
    }

    private static void onClick(ScreenEvent.MouseButtonPressed.Pre event) {
        if (!(event.getScreen() instanceof ChatScreen) || event.getButton() != 0 || Screen.hasShiftDown()) {
            return;
        }
        GlobalPos place = place(Minecraft.getInstance().gui.getChat()
                .getClickedComponentStyleAt(event.getMouseX(), event.getMouseY()));
        if (place != null && WorldMapAt.open(place, true)) {
            event.setCanceled(true);
        }
    }

    /** The place a piece of chat links to, or null. */
    @Nullable
    static GlobalPos place(@Nullable Style style) {
        ClickEvent click = style == null ? null : style.getClickEvent();
        if (click == null || click.getAction() != ClickEvent.Action.COPY_TO_CLIPBOARD) {
            return null;
        }
        Place place = PlaceText.only(style.getInsertion());
        ResourceLocation dimension = place == null || place.dimension() == null ? null
                : ResourceLocation.tryParse(place.dimension());
        // The map is flat: the height of a place without one is never shown.
        return dimension == null ? null : GlobalPos.of(ResourceKey.create(Registries.DIMENSION, dimension),
                new BlockPos(place.x(), place.y() == null ? 0 : place.y(), place.z()));
    }
}
