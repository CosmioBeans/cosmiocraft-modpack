package io.github.cosmiobeans.cosmiocraft.client.mixin;

import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * A player's game only: the color a window with slots lays over the slot under the mouse, a field NeoForge adds to
 * the game's class. The pack's dark look sets it ({@link io.github.cosmiobeans.cosmiocraft.client.look.Look}).
 */
@Mixin(AbstractContainerScreen.class)
public interface AbstractContainerScreenAccessor {
    @Accessor(value = "slotColor", remap = false)
    int cosmiocraft$slotColor();

    @Accessor(value = "slotColor", remap = false)
    void cosmiocraft$setSlotColor(int color);
}
