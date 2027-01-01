package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import com.llamalad7.mixinextras.sugar.Local;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import java.util.OptionalInt;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only: Xaero's Minimap (26.6) gives the dot of every player the one color of their kind, which is
 * white. In place of that white the dot has the player's own color; another color picked in the map's settings stays.
 */
@Pseudo
@Mixin(targets = "xaero.hud.minimap.radar.color.RadarColorHelper", remap = false)
abstract class MapPlayerColorMixin {
    @ModifyReturnValue(method = "getRadarColorHex", at = @At("RETURN"), require = 0)
    private int cosmiocraft$playerColor(int color, @Local(argsOnly = true) Entity entity) {
        if (!(entity instanceof Player) || (color & 0xFFFFFF) != 0xFFFFFF) {
            return color;
        }
        OptionalInt own = OtherPlayers.color(entity.getUUID());
        return own.isPresent() ? color & 0xFF000000 | own.getAsInt() : color;
    }
}
