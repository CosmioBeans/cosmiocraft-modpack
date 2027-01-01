package io.github.cosmiobeans.cosmiocraft;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import io.github.cosmiobeans.cosmiocraft.integration.CarriedBlocks;
import io.github.cosmiobeans.cosmiocraft.integration.Claims;
import io.github.cosmiobeans.cosmiocraft.integration.Emotes;
import io.github.cosmiobeans.cosmiocraft.integration.Ae2ViewCells;
import io.github.cosmiobeans.cosmiocraft.integration.EtchedStructures;
import io.github.cosmiobeans.cosmiocraft.integration.LunarEvents;
import io.github.cosmiobeans.cosmiocraft.integration.QuestRepeats;
import io.github.cosmiobeans.cosmiocraft.integration.Speaking;
import io.github.cosmiobeans.cosmiocraft.links.ItemLinks;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import io.github.cosmiobeans.cosmiocraft.music.MusicDiscs;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.pack.VeinminerDownloads;
import io.github.cosmiobeans.cosmiocraft.players.Players;
import io.github.cosmiobeans.cosmiocraft.sorting.HeldWindows;
import io.github.cosmiobeans.cosmiocraft.spawn.OwnDimensions;
import io.github.cosmiobeans.cosmiocraft.spawn.SpawnModifiers;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLEnvironment;
import net.neoforged.fml.loading.FMLPaths;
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
    private static volatile PackIdentity identity;
    private static String modVersion = "";

    public CosmioCraft(IEventBus modBus, ModContainer container) {
        modVersion = container.getModInfo().getVersion().toString();
        identity = PackIdentity.resolve(FMLPaths.GAMEDIR.get(), PackIdentity.loadedModFiles(), FMLEnvironment.dist.isClient(),
                versionOf("minecraft"), versionOf("neoforge"), modVersion);
        LOGGER.info("CosmioCraft {} loaded ({}): pack {} ({}), fingerprint {}", modVersion, FMLEnvironment.dist,
                identity.version().orElse("unknown"), identity.versionSource(), identity.fingerprint());
        identity.differences().forEach(d -> LOGGER.warn("CosmioCraft: a mod both sides need differs from the release data: {}", d));
        VeinminerDownloads.remove(FMLPaths.CONFIGDIR.get());
        Networking.register(modBus);
        HeldWindows.register();
        Players.register(modBus);
        ItemLinks.register();
        WebLinks.register(modBus);
        Triggers.register(modBus);
        SpawnModifiers.register(modBus);
        OwnDimensions.register();
        Emotes.register(modBus);
        Speaking.register();
        Claims.register();
        LunarEvents.register(modBus);
        EtchedStructures.register(modBus);
        Ae2ViewCells.register(modBus);
        CarriedBlocks.register(modBus);
        MusicDiscs.register(modBus);
        if (ModList.get().isLoaded(QuestRepeats.MOD_ID)) {
            QuestRepeats.register();
        }
    }

    /** This side's pack version and fingerprint, worked out as the mod loads. */
    public static PackIdentity identity() {
        PackIdentity known = identity;
        if (known == null) {
            throw new IllegalStateException("CosmioCraft has not loaded yet");
        }
        return known;
    }

    public static String modVersion() {
        return modVersion;
    }

    /** A loaded mod's version ("minecraft" and "neoforge" count as mods), or "unknown". */
    public static String versionOf(String modId) {
        return ModList.get().getModContainerById(modId).map(c -> c.getModInfo().getVersion().toString()).orElse("unknown");
    }
}
