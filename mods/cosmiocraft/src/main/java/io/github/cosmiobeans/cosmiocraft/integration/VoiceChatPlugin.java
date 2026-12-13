package io.github.cosmiobeans.cosmiocraft.integration;

import de.maxhenkel.voicechat.api.ForgeVoicechatPlugin;
import de.maxhenkel.voicechat.api.VoicechatPlugin;
import de.maxhenkel.voicechat.api.events.ClientVoicechatConnectionEvent;
import de.maxhenkel.voicechat.api.events.EventRegistration;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;

/**
 * Simple Voice Chat finds this plugin by its annotation and loads it only when it is installed. It only listens: it
 * records whether the voice connection in a player's game is up, for the voice chat hint.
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
    }
}
