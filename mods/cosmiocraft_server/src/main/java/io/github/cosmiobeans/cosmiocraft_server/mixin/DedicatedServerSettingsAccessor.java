package io.github.cosmiobeans.cosmiocraft_server.mixin;

import net.minecraft.server.dedicated.DedicatedServerProperties;
import net.minecraft.server.dedicated.DedicatedServerSettings;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

/** Replaces the properties in use without writing the file, which the game's own {@code update} does. */
@Mixin(DedicatedServerSettings.class)
public interface DedicatedServerSettingsAccessor {
    @Accessor("properties")
    void cosmiocraft_server$setProperties(DedicatedServerProperties properties);
}
