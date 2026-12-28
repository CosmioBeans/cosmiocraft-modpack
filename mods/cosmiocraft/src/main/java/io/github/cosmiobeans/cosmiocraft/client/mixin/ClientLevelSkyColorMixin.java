package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import io.github.cosmiobeans.cosmiocraft.client.sky.MarsSky;
import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/**
 * A player's game only: a sky of the pack's ({@link Skies}) can change the color the game gives its world's sky, as
 * Mars does to butterscotch ({@link MarsSky}). The game has no other place to
 * change a world's sky color for both its own drawing and a shader pack, which Iris hands this color to.
 */
@Mixin(ClientLevel.class)
abstract class ClientLevelSkyColorMixin {
    @ModifyReturnValue(method = "getSkyColor", at = @At("RETURN"))
    private Vec3 cosmiocraft$skyColor(Vec3 color) {
        return Skies.color((ClientLevel) (Object) this, color);
    }
}
