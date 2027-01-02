package io.github.cosmiobeans.cosmiocraft.client;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.found.NewItemMarks;
import io.github.cosmiobeans.cosmiocraft.client.grindstone.GrindstoneWindow;
import io.github.cosmiobeans.cosmiocraft.client.guide.Guide;
import io.github.cosmiobeans.cosmiocraft.client.hud.HudPlaces;
import io.github.cosmiobeans.cosmiocraft.client.keys.SortKey;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import io.github.cosmiobeans.cosmiocraft.client.keys.VoiceKeys;
import io.github.cosmiobeans.cosmiocraft.client.links.ClientLinks;
import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import io.github.cosmiobeans.cosmiocraft.client.map.DeathPlace;
import io.github.cosmiobeans.cosmiocraft.client.map.MapColors;
import io.github.cosmiobeans.cosmiocraft.client.map.MapPlayers;
import io.github.cosmiobeans.cosmiocraft.client.map.PlaceClicks;
import io.github.cosmiobeans.cosmiocraft.client.menu.MenuBands;
import io.github.cosmiobeans.cosmiocraft.client.menu.Menus;
import io.github.cosmiobeans.cosmiocraft.client.menu.WorldLoading;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicPlayer;
import io.github.cosmiobeans.cosmiocraft.client.music.PackMusic;
import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import io.github.cosmiobeans.cosmiocraft.client.players.PlayerMarks;
import io.github.cosmiobeans.cosmiocraft.client.refusal.RefusalScreens;
import io.github.cosmiobeans.cosmiocraft.client.session.ServerFacts;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionNumbers;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionRecorder;
import io.github.cosmiobeans.cosmiocraft.client.sky.Skies;
import io.github.cosmiobeans.cosmiocraft.crash.CrashSection;
import io.github.cosmiobeans.cosmiocraft.guide.HomesPayload;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import io.github.cosmiobeans.cosmiocraft.network.ClientReceiver;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.network.ServerTickPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.players.PlayersPayload;
import java.nio.file.Path;
import java.util.Map;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.CrashReportCallables;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.client.gui.ConfigurationScreen;
import net.neoforged.neoforge.client.gui.IConfigScreenFactory;
import org.slf4j.Logger;

/**
 * The player's-game side of the mod. NeoForge constructs this class only in a game with a window
 * ({@code dist = Dist.CLIENT}), after {@link CosmioCraft}. Every class that uses client code lives in this package.
 */
@Mod(value = CosmioCraft.MOD_ID, dist = Dist.CLIENT)
public final class CosmioCraftClient {
    private static final Logger LOGGER = LogUtils.getLogger();

    public CosmioCraftClient(IEventBus modBus, ModContainer container) {
        SessionRecorder recorder = SessionRecorder.start();
        Networking.setClientReceiver(new ClientReceiver() {
            @Override
            public void onPack(PackPayload payload) {
                recorder.onPack(payload);
                ServerFacts.onPack(payload);
            }

            @Override
            public void onServerTick(ServerTickPayload payload) {
                recorder.onServerTick(payload);
                ServerFacts.onServerTick(payload);
            }

            @Override
            public void onPlayers(PlayersPayload payload) {
                OtherPlayers.onPlayers(payload);
            }

            @Override
            public void onHomes(HomesPayload payload) {
                Guide.onHomes(payload);
            }
        });
        RefusalScreens.register();
        Menus.register();
        MenuBands.register();
        WorldLoading.register();
        HudPlaces.register();
        ServerFacts.register();
        SessionNumbers.register();
        VoiceChatHint.register();
        UpdateNote.register();
        Typing.register();
        VoiceKeys.register();
        OtherPlayers.register();
        PlayerMarks.register(modBus);
        DeathPlace.register();
        PlaceClicks.register();
        MapColors.prepare(FMLPaths.CONFIGDIR.get());
        MapPlayers.register();
        LoadingTips.register();
        Look.register();
        Skies.register();
        ClientLinks.register(modBus);
        SortKey.register(modBus);
        Guide.register(modBus);
        GrindstoneWindow.register();
        NewItemMarks.register();
        // The mod's settings for the player, with NeoForge's screen for them behind Config in the mod list.
        container.registerConfig(ModConfig.Type.CLIENT, ClientSettings.SPEC);
        container.registerExtensionPoint(IConfigScreenFactory.class, ConfigurationScreen::new);
        PackMusic.register(modBus);
        MusicPlayer.register();
        Map<String, Path> loadedFiles = PackIdentity.loadedModFiles();
        CrashReportCallables.registerCrashCallable("CosmioCraft", () -> CrashSection.text(FMLPaths.GAMEDIR.get(),
                FMLPaths.MODSDIR.get(), loadedFiles, CosmioCraft.identity(), Extras::shadersOn, recorder.phaseText()));
        LOGGER.info("CosmioCraft client part loaded");
    }
}
