package io.github.cosmiobeans.cosmiocraft_server.integration;

import com.mojang.logging.LogUtils;
import dev.architectury.event.EventResult;
import dev.ftb.mods.ftbquests.events.ObjectCompletedEvent;
import dev.ftb.mods.ftbquests.quest.BaseQuestFile;
import dev.ftb.mods.ftbquests.quest.Chapter;
import dev.ftb.mods.ftbquests.quest.QuestObjectBase;
import dev.ftb.mods.ftbquests.quest.translation.TranslationKey;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.server.level.ServerPlayer;
import org.slf4j.Logger;

/**
 * FTB Quests events. Load this class only when FTB Quests is installed. FTB Quests fires its completion events on
 * the server and again in players' games, so each listener checks the side. The events sit outside FTB Quests'
 * stable API package, so each FTB Quests update in the pack needs a test run.
 */
public final class FtbQuestsHooks {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static boolean registered;

    private FtbQuestsHooks() {
    }

    public static synchronized void register() {
        ServerTools tools = ServerTools.active();
        if (tools != null) {
            tools.milestones.setChapterTitles(FtbQuestsHooks::titleById);
        }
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
        ObjectCompletedEvent.CHAPTER.register(event -> {
            try {
                if (!event.getData().getFile().isServerSide()) {
                    return EventResult.pass();
                }
                ServerTools current = ServerTools.active();
                if (current == null) {
                    return EventResult.pass();
                }
                Chapter chapter = event.getChapter();
                List<String> members = event.getOnlineMembers().stream()
                        .map(ServerPlayer::getGameProfile).map(profile -> profile.getName()).sorted().toList();
                current.milestones.onChapter(chapter.getCodeString(), englishTitle(chapter),
                        event.getData().getTeamId().toString(), event.getData().getName(), members,
                        event.getTime().toInstant());
                if (ServerToolsConfig.LOG_OPTIONAL_MOD_EVENTS.get()) {
                    LOGGER.info("FTB Quests: team {} completed chapter {}", event.getData().getTeamId(),
                            chapter.getCodeString());
                }
            } catch (RuntimeException e) {
                LOGGER.warn("CosmioCraft server tools: recording a chapter completion failed", e);
            }
            return EventResult.pass();
        });
    }

    private static String englishTitle(Chapter chapter) {
        String title = chapterTitle(chapter, Translations.FALLBACK);
        return title != null ? title : clean(chapter.getTitle().getString());
    }

    /** The chapter's title in a language, from FTB Quests' own translation files; null when it has none. */
    private static String titleById(String codeString, String language) {
        BaseQuestFile file = ServerQuestFiles.current();
        if (file == null) {
            return null;
        }
        long id = QuestObjectBase.parseCodeString(codeString);
        return file.getBase(id) instanceof Chapter chapter ? chapterTitle(chapter, language) : null;
    }

    private static String chapterTitle(Chapter chapter, String language) {
        try {
            return chapter.getQuestFile().getTranslationManager()
                    .getStringTranslation(chapter, language.toLowerCase(java.util.Locale.ROOT), TranslationKey.TITLE)
                    .map(FtbQuestsHooks::clean)
                    .filter(text -> !text.isBlank())
                    .orElse(null);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Drops FTB's and Minecraft's colour codes. */
    private static String clean(String text) {
        String plain = ChatFormatting.stripFormatting(text);
        return plain == null ? "" : plain.replaceAll("&[0-9a-fk-or]", "").trim();
    }

    /** The server's quest file, behind its own class so nothing loads it before FTB Quests is there. */
    private static final class ServerQuestFiles {
        static BaseQuestFile current() {
            return dev.ftb.mods.ftbquests.quest.ServerQuestFile.INSTANCE;
        }
    }
}
