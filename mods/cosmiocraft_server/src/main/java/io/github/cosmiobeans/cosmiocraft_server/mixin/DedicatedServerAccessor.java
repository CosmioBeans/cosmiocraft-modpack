package io.github.cosmiobeans.cosmiocraft_server.mixin;

import net.minecraft.server.dedicated.DedicatedServer;
import net.minecraft.server.dedicated.DedicatedServerSettings;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** The holder of server.properties as the game read it at the start. */
@Mixin(DedicatedServer.class)
public interface DedicatedServerAccessor {
    @Accessor("settings")
    DedicatedServerSettings cosmiocraft_server$settings();
}
