package io.github.cosmiobeans.cosmiocraft.client.hud;

import com.mojang.blaze3d.systems.RenderSystem;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.EquipmentSlot;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.CustomizeGuiOverlayEvent;
import net.neoforged.neoforge.client.event.RenderGuiEvent;
import net.neoforged.neoforge.client.event.RenderGuiLayerEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.opengl.GL11;

/**
 * Puts the chat and Northstar's oxygen display where {@link HudPlace} says, each by a setting of the player's.
 *
 * <p>The chat moves by NeoForge's own event for its place. That event is for the chat on the HUD only: while a
 * message is typed the game draws the chat itself and reads the mouse against the place it knows, so there the
 * chat stays where the game puts it.
 *
 * <p>The oxygen display is a layer of the HUD that Northstar registers under {@link #OXYGEN}; it is drawn shifted,
 * between the moments NeoForge tells before and after that layer. With another name for the layer nothing moves:
 * the pack's check of the HUD ({@code tools/check-hud.py}) then finds the display on a held gun's picture again.
 *
 * <p>What mods draw after the layers (the notes of picked-up items, Jade's tooltip, FTB Quests' pinned quests) is drawn
 * in front of them. NeoForge draws each layer nearer than the one before and tells of the HUD's end at the depth of
 * the first, so without this a note that reaches a line of chat loses its start behind the chat's background, and
 * "12x" reads as "2x". On an interface 426 pixels wide the two still share a place; the note is the one read whole.
 */
public final class HudPlaces {
    /** Northstar's layer for the oxygen left in a space suit (its NorthstarClient). */
    static final ResourceLocation OXYGEN = ResourceLocation.fromNamespaceAndPath("northstar", "remaining_oxygen");
    private static boolean shifted;

    private HudPlaces() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(HudPlaces::chat);
        // The last to hear of the layer's start and the first to hear of its end: once this listener runs the
        // layer is drawn, so its end comes too, and no other listener draws with the shift.
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, false, RenderGuiLayerEvent.Pre.class, HudPlaces::before);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, false, RenderGuiLayerEvent.Post.class, HudPlaces::after);
        // Before any mod draws at the HUD's end.
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, false, RenderGuiEvent.Post.class, HudPlaces::inFront);
    }

    /** Forgets how deep the layers were drawn, as the game does itself once the HUD is done. */
    private static void inFront(RenderGuiEvent.Post event) {
        event.getGuiGraphics().flush();
        RenderSystem.clear(GL11.GL_DEPTH_BUFFER_BIT, Minecraft.ON_OSX);
    }

    private static void chat(CustomizeGuiOverlayEvent.Chat event) {
        if (!ClientSettings.CHAT_ABOVE_BARS.get()) {
            return;
        }
        Gui gui = Minecraft.getInstance().gui;
        ChatComponent chat = gui.getChat();
        GuiGraphics graphics = event.getGuiGraphics();
        // The chat begins 4 pixels in and its background ends 8 pixels past its width, both at the chat's own scale.
        int right = event.getPosX() + chat.getWidth() + Mth.ceil(12 * chat.getScale());
        event.setPosY(HudPlace.chatBottom(event.getPosY(), graphics.guiWidth(), graphics.guiHeight(), right,
                gui.leftHeight, gui.rightHeight));
    }

    private static void before(RenderGuiLayerEvent.Pre event) {
        if (!event.getName().equals(OXYGEN) || !ClientSettings.OXYGEN_ROW.get()) {
            return;
        }
        HudPlace.Shift shift = HudPlace.oxygenShift(Minecraft.getInstance().gui.rightHeight);
        event.getGuiGraphics().pose().pushPose();
        event.getGuiGraphics().pose().translate(shift.x(), shift.y(), 0);
        shifted = true;
    }

    private static void after(RenderGuiLayerEvent.Post event) {
        if (!shifted || !event.getName().equals(OXYGEN)) {
            return;
        }
        shifted = false;
        event.getGuiGraphics().pose().popPose();
        Minecraft minecraft = Minecraft.getInstance();
        if (suitOn(minecraft)) {
            minecraft.gui.rightHeight += HudPlace.oxygenRows();
        }
    }

    /**
     * Whether Northstar's display may be showing: the layer says nothing of what it drew, so the chat and the held
     * item's name make room whenever a suit of Northstar's is worn in a game mode with bars, also where the air
     * can be breathed and the display stays away.
     */
    private static boolean suitOn(Minecraft minecraft) {
        LocalPlayer player = minecraft.player;
        if (player == null || minecraft.gameMode == null || !minecraft.gameMode.canHurtPlayer()) {
            return false;
        }
        ResourceLocation chest = BuiltInRegistries.ITEM.getKey(player.getItemBySlot(EquipmentSlot.CHEST).getItem());
        return chest.getNamespace().equals(OXYGEN.getNamespace());
    }
}
