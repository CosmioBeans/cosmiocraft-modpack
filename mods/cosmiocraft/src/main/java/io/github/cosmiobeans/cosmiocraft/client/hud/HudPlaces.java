package io.github.cosmiobeans.cosmiocraft.client.hud;

import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.systems.RenderSystem;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import javax.annotation.Nullable;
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
import net.neoforged.neoforge.client.gui.VanillaGuiLayers;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.opengl.GL11;

/**
 * Puts the chat and Northstar's oxygen display where {@link HudPlace} says, each by a setting of the player's, and
 * keeps the parts that stand at the window's edge the margin of {@link #margin()} from it.
 *
 * <p>The chat moves by NeoForge's own event for its place. That event is for the chat on the HUD only: while a
 * message is typed the game draws the chat itself and reads the mouse against the place it knows, so there the
 * chat stays where the game puts it.
 *
 * <p>The oxygen display is a layer of the HUD that Northstar registers under {@link #OXYGEN}; it is drawn shifted,
 * between the moments NeoForge tells before and after that layer. With another name for the layer nothing moves:
 * the pack's check of the HUD ({@code tools/check-hud.py}) then finds the display on a held gun's picture again.
 *
 * <p>The margin moves the game's effects here, as a layer drawn shifted. The notes that slide in at the top right
 * ({@code ToastEdgeMixin}), Jade's tooltip ({@link JadeEdge}) and FTB Quests' pinned quests
 * ({@code PinnedQuestsEdgeMixin}) ask for it. Xaero's minimap, the notes of picked-up items and a held gun's picture keep
 * a margin of their own; the hotbar, the bars and the chat stay the game's.
 *
 * <p>What mods draw after the layers (the notes of picked-up items, Jade's tooltip, FTB Quests' pinned quests) is drawn
 * in front of them. NeoForge draws each layer nearer than the one before and tells of the HUD's end at the depth of
 * the first, so without this a note that reaches a line of chat loses its start behind the chat's background, and
 * "12x" reads as "2x". On an interface 426 pixels wide the two still share a place; the note is the one read whole.
 */
public final class HudPlaces {
    /** Northstar's layer for the oxygen left in a space suit (its NorthstarClient). */
    static final ResourceLocation OXYGEN = ResourceLocation.fromNamespaceAndPath("northstar", "remaining_oxygen");
    /** The layer that is being drawn shifted, between its start and its end. */
    @Nullable
    private static ResourceLocation shifted;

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

    /**
     * How far the parts at the window's edge stay from it, in the interface's pixels at the window's size now; 0
     * leaves each where its mod or the game puts it.
     */
    public static int margin() {
        if (!ClientSettings.SPEC.isLoaded()) {
            return 0;
        }
        Window window = Minecraft.getInstance().getWindow();
        return HudPlace.margin(ClientSettings.EDGE_MARGIN.get(), window.getWidth(), window.getHeight(),
                window.getGuiScale());
    }

    private static void before(RenderGuiLayerEvent.Pre event) {
        HudPlace.Shift shift = shift(event.getName());
        if (shift == null || shifted != null) {
            return;
        }
        event.getGuiGraphics().pose().pushPose();
        event.getGuiGraphics().pose().translate(shift.x(), shift.y(), 0);
        shifted = event.getName();
    }

    /** The shift a layer is drawn with, or null for a layer that stays. */
    @Nullable
    private static HudPlace.Shift shift(ResourceLocation layer) {
        if (layer.equals(OXYGEN)) {
            return ClientSettings.OXYGEN_ROW.get() ? HudPlace.oxygenShift(Minecraft.getInstance().gui.rightHeight) : null;
        }
        if (layer.equals(VanillaGuiLayers.EFFECTS)) {
            HudPlace.Shift shift = HudPlace.effectsShift(margin());
            return shift.x() == 0 && shift.y() == 0 ? null : shift;
        }
        return null;
    }

    private static void after(RenderGuiLayerEvent.Post event) {
        if (!event.getName().equals(shifted)) {
            return;
        }
        shifted = null;
        event.getGuiGraphics().pose().popPose();
        Minecraft minecraft = Minecraft.getInstance();
        if (event.getName().equals(OXYGEN) && suitOn(minecraft)) {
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
