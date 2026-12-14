package io.github.cosmiobeans.cosmiocraft.integration;

import de.maxhenkel.voicechat.api.ForgeVoicechatPlugin;
import de.maxhenkel.voicechat.api.VoicechatConnection;
import de.maxhenkel.voicechat.api.VoicechatPlugin;
import de.maxhenkel.voicechat.api.events.ClientVoicechatConnectionEvent;
import de.maxhenkel.voicechat.api.events.CreateGroupEvent;
import de.maxhenkel.voicechat.api.events.EventRegistration;
import de.maxhenkel.voicechat.api.events.JoinGroupEvent;
import de.maxhenkel.voicechat.api.events.MicrophonePacketEvent;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * Simple Voice Chat finds this plugin by its annotation and loads it only when it is installed. It only listens: in a
 * player's game it records whether the voice connection is up, for the voice chat hint; on the server it reports
 * speech and voice groups to {@link Speaking}.
 */
@ForgeVoicechatPlugin
public final class VoiceChatPlugin implements VoicechatPlugin {
    @Override
    public String getPluginId() {
        return CosmioCraft.MOD_ID;
    }

    @Override
    public void registerEvents(EventRegistration registration) {
        registration.registerEvent(ClientVoicechatConnectionEvent.class,
                event -> VoiceChatState.connectionChanged(event.isConnected(), event.getVoicechat().isDisabled()));
        registration.registerEvent(MicrophonePacketEvent.class,
                event -> withPlayer(event.getSenderConnection(), Speaking::spokeOverVoice));
        registration.registerEvent(JoinGroupEvent.class,
                event -> withPlayer(event.getConnection(), Speaking::joinedVoiceGroup));
        registration.registerEvent(CreateGroupEvent.class,
                event -> withPlayer(event.getConnection(), Speaking::joinedVoiceGroup));
    }

    /** The connection's player UUID, when there is one (a group made through the API has no connection). */
    private static void withPlayer(VoicechatConnection connection, Consumer<UUID> action) {
        if (connection != null && connection.getPlayer() != null) {
            action.accept(connection.getPlayer().getUuid());
        }
    }
}
