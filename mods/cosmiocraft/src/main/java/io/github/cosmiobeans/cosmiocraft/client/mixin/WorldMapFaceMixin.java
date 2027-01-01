package io.github.cosmiobeans.cosmiocraft.client.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import com.llamalad7.mixinextras.sugar.Local;
import io.github.cosmiobeans.cosmiocraft.client.map.MapFrames;
import java.util.Map;
import net.minecraft.client.multiplayer.PlayerInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;

/** A player's game only: Xaero's World Map (1.47) keeps the picture of a face for each color too ({@link MapFrames}). */
@Pseudo
@Mixin(targets = "xaero.map.radar.tracker.TrackedPlayerIconManager", remap = false)
abstract class WorldMapFaceMixin {
    @WrapOperation(method = "getIcon", require = 0,
            at = @At(value = "INVOKE", target = "Ljava/util/Map;get(Ljava/lang/Object;)Ljava/lang/Object;"))
    private Object cosmiocraft$kept(Map<?, ?> icons, Object skin, Operation<Object> original,
            @Local(argsOnly = true) PlayerInfo info) {
        return original.call(icons, MapFrames.key(skin, info));
    }

    @WrapOperation(method = "getIcon", require = 0, at = @At(value = "INVOKE",
            target = "Ljava/util/Map;put(Ljava/lang/Object;Ljava/lang/Object;)Ljava/lang/Object;"))
    private Object cosmiocraft$keep(Map<?, ?> icons, Object skin, Object icon, Operation<Object> original,
            @Local(argsOnly = true) PlayerInfo info) {
        return original.call(icons, MapFrames.key(skin, info), icon);
    }
}
