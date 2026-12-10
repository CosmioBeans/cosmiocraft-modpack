package io.github.cosmiobeans.cosmiocraft;

import com.mojang.logging.LogUtils;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLEnvironment;
import org.slf4j.Logger;

/**
 * The both-sides mod, on the server and in every player's game. Code here and outside the {@code client} package
 * runs on both sides and must never use client classes ({@code net.minecraft.client}, {@code com.mojang.blaze3d},
 * {@code net.neoforged.neoforge.client} or this mod's {@code client} package): a dedicated server does not have them.
 * {@code gradlew check} enforces that. The game's side of the mod starts in
 * {@link io.github.cosmiobeans.cosmiocraft.client.CosmioCraftClient}.
 */
@Mod(CosmioCraft.MOD_ID)
public final class CosmioCraft {
    public static final String MOD_ID = "cosmiocraft";
    private static final Logger LOGGER = LogUtils.getLogger();

    public CosmioCraft(IEventBus modBus, ModContainer container) {
        LOGGER.info("CosmioCraft {} loaded ({})", container.getModInfo().getVersion(), FMLEnvironment.dist);
    }
}
