package io.github.cosmiobeans.cosmiocraft.mixin;

import com.google.gson.JsonElement;
import io.github.cosmiobeans.cosmiocraft.advancement.RecipeAdvancements;
import java.util.Map;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.ServerAdvancementManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * The advancement files the game loads, at a server's start and at {@code /reload}: those that only unlock recipes
 * are taken out before the game reads any of them ({@link RecipeAdvancements}).
 */
@Mixin(ServerAdvancementManager.class)
abstract class ServerAdvancementManagerMixin {
    @ModifyVariable(
            method = "apply(Ljava/util/Map;Lnet/minecraft/server/packs/resources/ResourceManager;Lnet/minecraft/util/profiling/ProfilerFiller;)V",
            at = @At("HEAD"), argsOnly = true)
    private Map<ResourceLocation, JsonElement> cosmiocraft$withoutRecipeUnlocks(Map<ResourceLocation, JsonElement> files) {
        return RecipeAdvancements.loaded(files);
    }
}
