package io.github.cosmiobeans.cosmiocraft.client.map;

import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.PlaceNames;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * One chat line, only in this game, as a player comes back after a death: the place of it, as "Place of Death:
 * Overworld [120, 64, -300]". A click on the numbers opens Xaero's World Map there ({@link WorldMapAt}); where that map
 * can't open, the click copies them. The player's own game knows the place, so no server has to tell it.
 */
public final class DeathPlace {
    private DeathPlace() {
    }

    /** The link of such a line: the game's own click copies the numbers, and {@link #onClick} comes before it. */
    private static final class Link extends ClickEvent {
        private final GlobalPos place;

        Link(GlobalPos place) {
            super(Action.COPY_TO_CLIPBOARD, numbers(place.pos(), " "));
            this.place = place;
        }
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(ClientPlayerNetworkEvent.Clone.class, DeathPlace::onReturn);
        NeoForge.EVENT_BUS.addListener(ScreenEvent.MouseButtonPressed.Pre.class, DeathPlace::onClick);
        WorldMapAt.register();
    }

    /** The game makes a new player after a death, and also on the way to another dimension: then the old one lives. */
    private static void onReturn(ClientPlayerNetworkEvent.Clone event) {
        LocalPlayer old = event.getOldPlayer();
        if (old.isDeadOrDying() && ClientSettings.DEATH_PLACE.get()) {
            Minecraft.getInstance().gui.getChat()
                    .addMessage(line(GlobalPos.of(old.level().dimension(), old.blockPosition())));
        }
    }

    static MutableComponent line(GlobalPos place) {
        Style link = Style.EMPTY.withColor(WebLinks.COLOR).withClickEvent(new Link(place))
                .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, Component.translatable(
                        WorldMapAt.there() ? "cosmiocraft.death.map" : "cosmiocraft.death.copy")));
        return Component.translatable("cosmiocraft.death.place", PlaceNames.dimension(place.dimension().location()))
                .withStyle(ChatFormatting.GRAY)
                .append(Component.literal(" "))
                .append(Component.literal("[" + numbers(place.pos(), ", ") + "]").withStyle(link));
    }

    static String numbers(BlockPos pos, String between) {
        return pos.getX() + between + pos.getY() + between + pos.getZ();
    }

    private static void onClick(ScreenEvent.MouseButtonPressed.Pre event) {
        if (!(event.getScreen() instanceof ChatScreen) || event.getButton() != 0 || Screen.hasShiftDown()) {
            return;
        }
        Style style = Minecraft.getInstance().gui.getChat().getClickedComponentStyleAt(event.getMouseX(), event.getMouseY());
        if (style != null && style.getClickEvent() instanceof Link link && WorldMapAt.open(link.place)) {
            event.setCanceled(true);
        }
    }
}
