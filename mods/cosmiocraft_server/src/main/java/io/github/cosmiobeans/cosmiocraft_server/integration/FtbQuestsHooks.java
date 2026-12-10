package io.github.cosmiobeans.cosmiocraft_server.integration;

import com.mojang.logging.LogUtils;
import dev.architectury.event.EventResult;
import dev.ftb.mods.ftbquests.events.ObjectCompletedEvent;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import org.slf4j.Logger;

/**
 * FTB Quests events. Load this class only when FTB Quests is installed. FTB Quests fires its completion events on
 * the server and again in players' games, so each listener checks the side.
 */
public final class FtbQuestsHooks {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static boolean registered;

    private FtbQuestsHooks() {
    }

    public static synchronized void register() {
        if (registered) {
            return;
        }
        registered = true;
        ObjectCompletedEvent.QUEST.register(event -> {
            if (event.getData().getFile().isServerSide() && ServerToolsConfig.LOG_OPTIONAL_MOD_EVENTS.get()) {
                LOGGER.info("FTB Quests: team {} completed quest {} at {}", event.getData().getTeamId(),
                        event.getQuest().getCodeString(), event.getTime().toInstant());
            }
            return EventResult.pass();
        });
    }
}
