package io.github.cosmiobeans.cosmiocraft.client.map;

import io.github.cosmiobeans.cosmiocraft.PlaceNames;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.links.PlaceLinks;
import io.github.cosmiobeans.cosmiocraft.links.PlaceText.Place;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * One chat line, only in this game, as a player comes back after a death: the place of it, as "Place of Death:
 * Overworld [120, 64, -300]". The numbers are a place link like those that players send ({@link PlaceLinks}): a click
 * opens the map there, and a click with Shift writes the place into the chat line. The player's own game knows the
 * place, so no server has to tell it.
 */
public final class DeathPlace {
    private DeathPlace() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(ClientPlayerNetworkEvent.Clone.class, DeathPlace::onReturn);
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
        BlockPos at = place.pos();
        ResourceLocation dimension = place.dimension().location();
        return Component.translatable("cosmiocraft.death.place", PlaceNames.dimension(dimension))
                .withStyle(ChatFormatting.GRAY)
                .append(Component.literal(" "))
                .append(PlaceLinks.link(new Place(at.getX(), at.getY(), at.getZ(), null), dimension,
                        Component.translatable(WorldMapAt.there() ? "cosmiocraft.links.map" : "cosmiocraft.links.copy")));
    }
}
