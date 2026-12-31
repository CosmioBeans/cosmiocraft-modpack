package io.github.cosmiobeans.cosmiocraft.client.mixin;

import net.minecraft.world.inventory.Slot;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.gen.Accessor;

/** A player's game only: where a window draws a slot, for a window of the mod that lays out the game's slots anew. */
@Mixin(Slot.class)
public interface SlotAccessor {
    @Mutable
    @Final
    @Accessor("x")
    void cosmiocraft$setX(int x);

    @Mutable
    @Final
    @Accessor("y")
    void cosmiocraft$setY(int y);
}
