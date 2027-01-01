package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Local;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.multiplayer.PlayerInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/** A player's game only: Xaero's World Map (1.47) writes a player's name in white; here it has the player's color. */
@Pseudo
@Mixin(targets = "xaero.map.radar.tracker.PlayerTrackerMapElementRenderer", remap = false)
abstract class WorldMapPlayerMixin {
    @WrapOperation(method = "renderElement", require = 0, at = @At(value = "INVOKE",
            target = "Lnet/minecraft/client/gui/GuiGraphics;drawString(Lnet/minecraft/client/gui/Font;Ljava/lang/String;III)I"))
    private int cosmiocraft$name(GuiGraphics graphics, Font font, String name, int x, int y, int color,
            Operation<Integer> original, @Local PlayerInfo info) {
        int own = info == null ? 0xFFFFFF : OtherPlayers.color(info.getProfile().getId()).orElse(0xFFFFFF);
        // The color's upper byte is how far the name has faded in.
        return original.call(graphics, font, name, x, y, color & 0xFF000000 | own);
    }
}
