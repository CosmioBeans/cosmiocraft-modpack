package io.github.cosmiobeans.cosmiocraft.mixin;

import io.github.cosmiobeans.cosmiocraft.enchanting.BookTaken;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.GrindstoneMenu;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Taking the enchanted book out of a grindstone leaves the item and the other books in it and pays no experience
 * ({@link BookTaken}). The game would empty both slots.
 */
@Mixin(targets = "net.minecraft.world.inventory.GrindstoneMenu$4")
abstract class GrindstoneResultSlotMixin {
    @Shadow
    @Final
    GrindstoneMenu this$0;

    @Inject(method = "onTake", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$bookTaken(Player player, ItemStack stack, CallbackInfo info) {
        if (((BookTaken) this$0).cosmiocraft$bookTaken(player)) {
            info.cancel();
        }
    }
}
