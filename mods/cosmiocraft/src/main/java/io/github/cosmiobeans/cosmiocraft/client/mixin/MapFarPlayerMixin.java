package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyExpressionValue;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Local;
import com.llamalad7.mixinextras.sugar.Share;
import com.llamalad7.mixinextras.sugar.ref.LocalBooleanRef;
import com.mojang.blaze3d.vertex.VertexConsumer;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import java.util.OptionalInt;
import net.minecraft.client.multiplayer.PlayerInfo;
import org.joml.Matrix4f;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only: Xaero's Minimap (26.6) draws a player a source tells of as a face in a white frame; the frame
 * is the player's color here. The first rectangle of the method is the frame, the second lies behind the name.
 *
 * <p>The map leaves out everyone within ten blocks. That is meant for the faces it draws over the world, which would
 * cover the players themselves, and holds only there here. The method asks whether the radar drew a player only on the
 * map, never over the world, which tells the two apart.
 */
@Pseudo
@Mixin(targets = "xaero.hud.minimap.player.tracker.PlayerTrackerMinimapElementRenderer", remap = false)
abstract class MapFarPlayerMixin {
    @ModifyExpressionValue(method = "renderElement", require = 0, at = @At(value = "INVOKE",
            target = "Lxaero/hud/minimap/player/tracker/PlayerTrackerMinimapElement;wasRenderedOnRadar()Z"))
    private boolean cosmiocraft$isOnTheMap(boolean onRadar, @Share("onTheMap") LocalBooleanRef onTheMap) {
        onTheMap.set(true);
        return onRadar;
    }

    @ModifyExpressionValue(method = "renderElement", require = 0,
            at = @At(value = "CONSTANT", args = "doubleValue=10.0", ordinal = 0))
    private double cosmiocraft$nearest(double distance, @Share("onTheMap") LocalBooleanRef onTheMap) {
        return onTheMap.get() ? 0 : distance;
    }

    @WrapOperation(method = "renderElement", require = 0, at = @At(value = "INVOKE", ordinal = 0,
            target = "Lxaero/hud/render/util/RenderBufferUtil;addColoredRect(Lorg/joml/Matrix4f;Lcom/mojang/blaze3d/vertex/VertexConsumer;FFIIFFFF)V"))
    private void cosmiocraft$frame(Matrix4f matrix, VertexConsumer buffer, float x, float y, int width, int height,
            float red, float green, float blue, float alpha, Operation<Void> original, @Local PlayerInfo info) {
        OptionalInt color = info == null ? OptionalInt.empty() : OtherPlayers.color(info.getProfile().getId());
        if (color.isPresent()) {
            int rgb = color.getAsInt();
            original.call(matrix, buffer, x, y, width, height, (rgb >> 16 & 0xFF) / 255F, (rgb >> 8 & 0xFF) / 255F,
                    (rgb & 0xFF) / 255F, alpha);
        } else {
            original.call(matrix, buffer, x, y, width, height, red, green, blue, alpha);
        }
    }
}
