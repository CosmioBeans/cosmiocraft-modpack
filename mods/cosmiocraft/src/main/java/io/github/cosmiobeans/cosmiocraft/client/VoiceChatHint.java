package io.github.cosmiobeans.cosmiocraft.client;

import io.github.cosmiobeans.cosmiocraft.client.session.SessionRecorder;
import io.github.cosmiobeans.cosmiocraft.integration.VoiceChatServerPort;
import io.github.cosmiobeans.cosmiocraft.integration.VoiceChatState;
import io.github.cosmiobeans.cosmiocraft.session.SessionData;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * One chat line, only in this game, when Simple Voice Chat has not connected 20 s after joining a server that runs it:
 * "Voice chat is not connected. The server's UDP port 24454 may be closed; the owner can check it." The port is the
 * one the server's CosmioCraft mod read from Simple Voice Chat's settings, or its default.
 */
public final class VoiceChatHint {
    private static final long WAIT_NANOS = 20_000_000_000L;
    /** Simple Voice Chat's channels for the voice connection's secret: a server that has them runs voice chat. */
    private static final ResourceLocation REQUEST_SECRET = ResourceLocation.fromNamespaceAndPath("voicechat", "request_secret");
    private static final ResourceLocation SECRET = ResourceLocation.fromNamespaceAndPath("voicechat", "secret");
    private static long joinedAt;
    private static boolean checked;

    private VoiceChatHint() {
    }

    public static void register() {
        if (!ModList.get().isLoaded("voicechat")) {
            return;
        }
        NeoForge.EVENT_BUS.addListener(VoiceChatHint::onLoggingIn);
        NeoForge.EVENT_BUS.addListener(VoiceChatHint::onClientTick);
    }

    private static void onLoggingIn(ClientPlayerNetworkEvent.LoggingIn event) {
        joinedAt = 0;
        checked = false;
        VoiceChatState.reset();
    }

    private static void onClientTick(ClientTickEvent.Post event) {
        Minecraft minecraft = Minecraft.getInstance();
        SessionRecorder recorder = SessionRecorder.get();
        if (recorder == null || !recorder.joined() || minecraft.isLocalServer()) {
            return;
        }
        SessionData.WorldVisit visit = recorder.visit();
        long now = System.nanoTime();
        if (joinedAt == 0) {
            joinedAt = now;
            return;
        }
        if (checked) {
            if (visit != null && "not connected".equals(visit.voiceChat) && VoiceChatState.connected()) {
                visit.voiceChat = "connected";
            }
            return;
        }
        if (now - joinedAt < WAIT_NANOS) {
            return;
        }
        checked = true;
        ClientPacketListener connection = minecraft.getConnection();
        boolean serverHasVoiceChat = recorder.serverVoicePort() > 0
                || connection != null && (connection.hasChannel(SECRET) || connection.hasChannel(REQUEST_SECRET));
        if (!serverHasVoiceChat || VoiceChatState.disabled()) {
            return;
        }
        if (VoiceChatState.connected()) {
            if (visit != null) {
                visit.voiceChat = "connected";
            }
            return;
        }
        if (visit != null) {
            visit.voiceChat = "not connected";
        }
        if (!ClientSettings.VOICE_CHAT_HINT.get()) {
            return;
        }
        int port = recorder.serverVoicePort() > 0 ? recorder.serverVoicePort() : VoiceChatServerPort.DEFAULT_PORT;
        minecraft.gui.getChat().addMessage(Component.translatable("cosmiocraft.voice.not_connected", String.valueOf(port))
                .withStyle(ChatFormatting.GRAY));
    }
}
