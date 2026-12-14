package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import dev.architectury.event.EventResult;
import dev.ftb.mods.ftbquests.events.ObjectCompletedEvent;
import dev.ftb.mods.ftbquests.quest.Quest;
import dev.ftb.mods.ftbquests.quest.task.AdvancementTask;
import dev.ftb.mods.ftbquests.quest.task.Task;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.util.Collection;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.advancements.AdvancementProgress;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import org.slf4j.Logger;

/**
 * Lets a repeatable quest count one of the mod's own advancements again. FTB Quests' advancement task only asks
 * whether the advancement is done, and an advancement stays done, so a repeatable quest that needs one would complete
 * again as soon as it reset. When such a quest completes on the server, each of the mod's advancements it needs is
 * revoked from the team's members who are online, and the next one counts afresh (a Blood Moon survived, say).
 * Load this class only when FTB Quests is installed. The event sits outside FTB Quests' stable API package, so each
 * FTB Quests update in the pack needs a test run.
 */
public final class QuestRepeats {
    public static final String MOD_ID = "ftbquests";
    private static final Logger LOGGER = LogUtils.getLogger();

    private QuestRepeats() {
    }

    public static void register() {
        ObjectCompletedEvent.QUEST.register(event -> {
            try {
                // FTB Quests fires its completion events on the server and again in players' games.
                if (event.getData().getFile().isServerSide() && event.getQuest().canBeRepeated()) {
                    revoke(event.getQuest(), event.getOnlineMembers());
                }
            } catch (RuntimeException e) {
                LOGGER.warn("CosmioCraft: resetting the advancements of quest {} failed", event.getQuest(), e);
            }
            return EventResult.pass();
        });
    }

    private static void revoke(Quest quest, Collection<ServerPlayer> members) {
        if (members.isEmpty()) {
            return;
        }
        ServerPlayer any = members.iterator().next();
        for (Task task : quest.getTasks()) {
            if (!(task instanceof AdvancementTask)) {
                continue;
            }
            // The task keeps its advancement private; its saved data names it.
            CompoundTag data = new CompoundTag();
            task.writeData(data, any.registryAccess());
            ResourceLocation id = ResourceLocation.tryParse(data.getString("advancement"));
            if (id == null || !id.getNamespace().equals(CosmioCraft.MOD_ID)) {
                continue;
            }
            AdvancementHolder advancement = any.server.getAdvancements().get(id);
            if (advancement == null) {
                continue;
            }
            for (ServerPlayer member : members) {
                AdvancementProgress progress = member.getAdvancements().getOrStartProgress(advancement);
                for (String criterion : progress.getCompletedCriteria()) {
                    member.getAdvancements().revoke(advancement, criterion);
                }
            }
        }
    }
}
