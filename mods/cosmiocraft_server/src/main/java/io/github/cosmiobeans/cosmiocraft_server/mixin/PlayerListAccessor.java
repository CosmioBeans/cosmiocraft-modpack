package io.github.cosmiobeans.cosmiocraft_server.mixin;

import net.minecraft.server.players.PlayerList;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.gen.Accessor;

/** The player limit, which the game reads from server.properties only when it starts. */
@Mixin(PlayerList.class)
public interface PlayerListAccessor {
    @Mutable
    @Accessor("maxPlayers")
    void cosmiocraft_server$setMaxPlayers(int maxPlayers);
}
