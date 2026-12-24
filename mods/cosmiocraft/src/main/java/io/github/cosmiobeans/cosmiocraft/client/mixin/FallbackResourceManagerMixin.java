package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import java.io.InputStream;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.PackResources;
import net.minecraft.server.packs.resources.FallbackResourceManager;
import net.minecraft.server.packs.resources.IoSupplier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * A player's game only: every file the game takes from its resource packs passes {@link Look}, which repaints the
 * pictures of windows. The method is the one place where a pack's file becomes a resource, whether the game asks for
 * one file or lists a folder, so one hook reaches single pictures and the sheets the game builds from many.
 */
@Mixin(FallbackResourceManager.class)
abstract class FallbackResourceManagerMixin {
    @ModifyVariable(method = "createResource", at = @At("HEAD"), argsOnly = true, ordinal = 0)
    private static IoSupplier<InputStream> cosmiocraft$darkLook(IoSupplier<InputStream> stream, PackResources source,
            ResourceLocation location) {
        return Look.picture(location, stream);
    }
}
