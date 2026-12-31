package io.github.cosmiobeans.cosmiocraft.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookTransfer;
import net.minecraft.world.Container;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;

/** Either of a grindstone's two slots takes plain books ({@link BookTransfer}), while the other one holds none. */
@Mixin(targets = {"net.minecraft.world.inventory.GrindstoneMenu$2", "net.minecraft.world.inventory.GrindstoneMenu$3"})
abstract class GrindstoneInputSlotMixin extends Slot {
    private GrindstoneInputSlotMixin(Container container, int slot, int x, int y) {
        super(container, slot, x, y);
    }

    @ModifyReturnValue(method = "mayPlace", at = @At("RETURN"))
    private boolean cosmiocraft$takesBooks(boolean fits, ItemStack stack) {
        return fits || BookTransfer.isPlainBook(stack)
                && !BookTransfer.isPlainBook(container.getItem(1 - getContainerSlot()));
    }
}
