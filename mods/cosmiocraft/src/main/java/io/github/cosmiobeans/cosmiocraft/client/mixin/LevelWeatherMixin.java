package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.sky.OwnSkies;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * All worlds share the Overworld's weather, so a storm there also dims the light of the Moon, and shader packs hide its
 * stars. In the player's view a world without air ({@link OwnSkies#airless}) never rains; the server's weather stays.
 */
@Mixin(Level.class)
abstract class LevelWeatherMixin {
    @Shadow
    @Final
    public boolean isClientSide;

    @Inject(method = {"getRainLevel", "getThunderLevel"}, at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$noWeatherInSpace(float partialTick, CallbackInfoReturnable<Float> info) {
        if (isClientSide && OwnSkies.airless((Level) (Object) this)) {
            info.setReturnValue(0F);
        }
    }
}
