package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.map.MapFaces;
import io.github.cosmiobeans.cosmiocraft.client.map.WorldMapAt;
import net.minecraft.client.gui.GuiGraphics;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: after its own marks Xaero's World Map (1.47) draws the players outside its view ({@link
 * MapFaces}) and the pin of a place it was opened at ({@link WorldMapAt}), and a click on such a player moves the view.
 */
@Pseudo
@Mixin(targets = "xaero.map.gui.GuiMap", remap = false)
abstract class WorldMapMarksMixin {
    @Shadow
    private static boolean attachedCamera;
    @Shadow
    private double cameraX;
    @Shadow
    private double cameraZ;
    @Shadow
    private double scale;
    @Shadow
    private double prevPlayerDimDiv;
    @Shadow
    private int[] cameraDestination;

    @Inject(method = "render", require = 0, at = @At(value = "INVOKE", shift = At.Shift.AFTER,
            target = "Lxaero/map/element/MapElementRenderHandler;render(Lxaero/map/gui/GuiMap;Lnet/minecraft/client/gui/GuiGraphics;Lnet/minecraft/client/renderer/MultiBufferSource$BufferSource;Lxaero/map/graphics/renderer/multitexture/MultiTextureRenderTypeRendererProvider;DDIIDDDDDFZLxaero/map/element/HoveredMapElementHolder;Lnet/minecraft/client/Minecraft;F)Lxaero/map/element/HoveredMapElementHolder;"))
    private void cosmiocraft$marks(GuiGraphics graphics, int mouseX, int mouseY, float partialTick, CallbackInfo info) {
        MapFaces.edges(graphics, cameraX, cameraZ, scale, prevPlayerDimDiv);
        WorldMapAt.pin(this, graphics, cameraX, cameraZ, scale);
    }

    @Inject(method = "mapClicked", require = 0, at = @At("HEAD"))
    private void cosmiocraft$toPlayer(int button, int x, int y, CallbackInfo info) {
        int[] place = button == 0 ? MapFaces.clicked(x, y) : null;
        if (place != null) {
            attachedCamera = false;
            cameraDestination = place;
        }
    }
}
