package io.github.cosmiobeans.cosmiocraft.client;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.keys.Typing;
import io.github.cosmiobeans.cosmiocraft.client.keys.VoiceKeys;
import io.github.cosmiobeans.cosmiocraft.client.links.ClientLinks;
import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import io.github.cosmiobeans.cosmiocraft.client.menu.Menus;
import io.github.cosmiobeans.cosmiocraft.client.music.PackMusic;
import io.github.cosmiobeans.cosmiocraft.client.refusal.RefusalScreens;
import io.github.cosmiobeans.cosmiocraft.client.session.SessionRecorder;
import io.github.cosmiobeans.cosmiocraft.crash.CrashSection;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import io.github.cosmiobeans.cosmiocraft.network.ClientReceiver;
import io.github.cosmiobeans.cosmiocraft.network.Networking;
import io.github.cosmiobeans.cosmiocraft.network.PackPayload;
import io.github.cosmiobeans.cosmiocraft.network.ServerTickPayload;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import java.nio.file.Path;
import java.util.Map;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.CrashReportCallables;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLPaths;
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
            }

            @Override
            public void onServerTick(ServerTickPayload payload) {
                recorder.onServerTick(payload);
            }
        });
        RefusalScreens.register();
        Menus.register();
        VoiceChatHint.register();
        UpdateNote.register();
        Typing.register();
        VoiceKeys.register();
        LoadingTips.register();
        Look.register();
        ClientLinks.register(modBus);
        PackMusic.register(modBus, container);
        Map<String, Path> loadedFiles = PackIdentity.loadedModFiles();
        CrashReportCallables.registerCrashCallable("CosmioCraft", () -> CrashSection.text(FMLPaths.GAMEDIR.get(),
                FMLPaths.MODSDIR.get(), loadedFiles, CosmioCraft.identity(), Extras::shadersOn, recorder.phaseText()));
        LOGGER.info("CosmioCraft client part loaded");
    }
}
