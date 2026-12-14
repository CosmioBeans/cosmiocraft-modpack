package io.github.cosmiobeans.cosmiocraft_server.mixin;

import net.minecraft.server.level.ClientInformation;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/**
 * Reads the client's settings in the configuration phase, before the player exists. A client sends them (with its
 * language) right after the login, so they are there when NeoForge refuses it.
 */
@Mixin(ServerConfigurationPacketListenerImpl.class)
public interface ServerConfigurationAccessor {
    @Accessor("clientInformation")
    ClientInformation cosmiocraft_server$clientInformation();
}
