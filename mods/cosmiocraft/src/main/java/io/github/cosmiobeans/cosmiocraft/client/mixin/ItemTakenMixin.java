package io.github.cosmiobeans.cosmiocraft.client.mixin;

import io.github.cosmiobeans.cosmiocraft.client.found.NewItemMarks;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.network.protocol.game.ClientboundTakeItemEntityPacket;
import net.minecraft.world.entity.item.ItemEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player's game only: the server's word that somebody has picked up an item lying in the world. NeoForge has an
 * event for it on the server alone. What this player picked up is marked in the inventory ({@link NewItemMarks}).
 */
@Mixin(ClientPacketListener.class)
abstract class ItemTakenMixin {
    @Shadow
    private ClientLevel level;

    // After the game has moved the packet to its own thread, and before it takes the count off the item on the ground.
    @Inject(method = "handleTakeItemEntity", at = @At(value = "INVOKE",
            target = "Lnet/minecraft/client/multiplayer/ClientLevel;getEntity(I)Lnet/minecraft/world/entity/Entity;",
            ordinal = 0))
    private void cosmiocraft$pickedUp(ClientboundTakeItemEntityPacket packet, CallbackInfo callback) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.player != null && packet.getPlayerId() == minecraft.player.getId()
                && level.getEntity(packet.getItemId()) instanceof ItemEntity item) {
            NewItemMarks.pickedUp(item.getItem());
        }
    }
}
