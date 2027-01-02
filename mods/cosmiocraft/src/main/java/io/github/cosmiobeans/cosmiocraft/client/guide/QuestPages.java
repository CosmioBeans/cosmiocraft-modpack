package io.github.cosmiobeans.cosmiocraft.client.guide;

import dev.ftb.mods.ftblibrary.icon.Icon;
import dev.ftb.mods.ftbquests.client.ClientQuestFile;
import dev.ftb.mods.ftbquests.quest.Quest;
import dev.ftb.mods.ftbquests.quest.QuestObjectBase;
import dev.ftb.mods.ftbquests.quest.TeamData;
import dev.ftb.mods.ftbquests.quest.task.ItemTask;
import dev.ftb.mods.ftbquests.quest.task.Task;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.PlainText;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import javax.annotation.Nullable;
import net.minecraft.client.Minecraft;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

/**
 * The quest book in the Guide: a page for every quest the player's party can see in the book, so that the Guide gives
 * away no hidden one. Nothing may name this class unless FTB Quests is in the game. Render thread only.
 */
final class QuestPages {
    /** The quest book's own format codes, and its lines that are a picture or the start of a new page. */
    private static final Pattern CODES = Pattern.compile("&[0-9a-fk-orA-FK-OR]");

    private QuestPages() {
    }

    static List<GuidePage> read() {
        List<GuidePage> pages = new ArrayList<>();
        if (!ClientQuestFile.exists()) {
            return pages;
        }
        ClientQuestFile file = ClientQuestFile.INSTANCE;
        TeamData team = file.selfTeamData;
        file.forAllQuests(quest -> {
            if (team != null && quest.isSearchable(team)) {
                pages.add(page(quest));
            }
        });
        return pages;
    }

    private static GuidePage page(Quest quest) {
        StringBuilder text = new StringBuilder(quest.getSubtitle().getString());
        for (String line : quest.getRawDescription()) {
            if (!line.startsWith("{")) {
                text.append('\n').append(CODES.matcher(line).replaceAll(""));
            }
        }
        List<String> names = new ArrayList<>();
        for (ItemStack stack : asks(quest)) {
            names.add(stack.getHoverName().getString());
        }
        return new GuidePage(GuidePage.Kind.QUEST, quest.getCodeString(), quest.getTitle().getString(),
                Component.translatable("cosmiocraft.guide.source.quest", quest.getChapter().getTitle()).getString(),
                PlainText.of(text.toString()), String.join("\n", names), List.of(), picture(quest));
    }

    private static String picture(Quest quest) {
        Icon icon = quest.getIcon();
        if (icon != null && icon.getIngredient() instanceof ItemStack stack && !stack.isEmpty()) {
            return BuiltInRegistries.ITEM.getKey(stack.getItem()).toString();
        }
        List<ItemStack> asks = asks(quest);
        return asks.isEmpty() ? "" : BuiltInRegistries.ITEM.getKey(asks.get(0).getItem()).toString();
    }

    private static List<ItemStack> asks(Quest quest) {
        List<ItemStack> stacks = new ArrayList<>();
        for (Task task : quest.getTasksAsList()) {
            if (task instanceof ItemTask item && !item.getItemStack().isEmpty()) {
                stacks.add(item.getItemStack().copyWithCount((int) Math.clamp(task.getMaxProgress(), 1, 99)));
            }
        }
        return stacks;
    }

    @Nullable
    private static Quest quest(String id) {
        return ClientQuestFile.exists() && ClientQuestFile.INSTANCE.getBase(QuestObjectBase.parseCodeString(id))
                instanceof Quest quest ? quest : null;
    }

    /** The items a quest asks for. */
    static List<ItemStack> asks(String id) {
        Quest quest = quest(id);
        return quest == null ? List.of() : asks(quest);
    }

    /** Whether the player's party has done it. */
    static boolean isDone(String id) {
        Quest quest = quest(id);
        TeamData team = ClientQuestFile.exists() ? ClientQuestFile.INSTANCE.selfTeamData : null;
        return quest != null && team != null && team.isCompleted(quest);
    }

    /** Whether the quest book can show it to the player's party. */
    static boolean canOpen(String id) {
        Quest quest = quest(id);
        TeamData team = ClientQuestFile.exists() ? ClientQuestFile.INSTANCE.selfTeamData : null;
        return quest != null && team != null && quest.isVisible(team);
    }

    /** Whether the quest book takes the place of a chest's window, which the server has to hear of. */
    static boolean closesContainer() {
        Minecraft minecraft = Minecraft.getInstance();
        return minecraft.player != null && minecraft.player.containerMenu != minecraft.player.inventoryMenu;
    }

    /** Opens the quest book at the quest, in place of the window that is open. */
    static void open(String id) {
        Quest quest = quest(id);
        if (quest != null) {
            if (closesContainer()) {
                Minecraft.getInstance().player.closeContainer();
            }
            ClientQuestFile.openBookToQuestObject(quest.id);
        }
    }
}
