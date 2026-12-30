package io.github.cosmiobeans.cosmiocraft.client;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.PackVersion;
import io.github.cosmiobeans.cosmiocraft.links.WebLinks;
import io.github.cosmiobeans.cosmiocraft.pack.SeenVersion;
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Optional;
import net.minecraft.ChatFormatting;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.neoforged.fml.ModList;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * One chat line, only in this game, at the first join after a pack update: "CosmioCraft 1.9.0 is installed." and
 * "[What changed]", which opens that release's page. A new install's first join gets another line, which names the key
 * of the quest book. A game that doesn't know its pack version shows nothing. {@link SeenVersion} decides and keeps the
 * record of the version last told about.
 */
public final class UpdateNote {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Five seconds in the world, so that the line comes after the join's own messages. */
    private static final int WAIT_TICKS = 100;
    private static SeenVersion.Answer answer = SeenVersion.Answer.NOTHING;
    private static int ticksInWorld;

    private UpdateNote() {
    }

    /** Reads the record once, as the game loads: a join then only shows the line. */
    public static void register() {
        Path game = FMLPaths.GAMEDIR.get();
        Optional<String> current = CosmioCraft.identity().version();
        Instant gameStart = Instant.ofEpochMilli(ManagementFactory.getRuntimeMXBean().getStartTime());
        answer = SeenVersion.answer(current, SeenVersion.read(game), SeenVersion.playedBefore(game, gameStart));
        if (answer != SeenVersion.Answer.NOTHING) {
            NeoForge.EVENT_BUS.addListener(UpdateNote::onClientTick);
        }
    }

    private static void onClientTick(ClientTickEvent.Post event) {
        if (answer == SeenVersion.Answer.NOTHING) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.player == null || minecraft.level == null) {
            ticksInWorld = 0;
            return;
        }
        if (++ticksInWorld < WAIT_TICKS) {
            return;
        }
        SeenVersion.Answer told = answer;
        answer = SeenVersion.Answer.NOTHING;
        Path game = FMLPaths.GAMEDIR.get();
        Optional<PackVersion> version = CosmioCraft.identity().version().flatMap(PackVersion::parse);
        if (version.isEmpty()) {
            return;
        }
        String text = version.get().toString();
        if (ClientSettings.UPDATE_NOTE.get()) {
            if (told == SeenVersion.Answer.SHOW) {
                minecraft.gui.getChat().addMessage(
                        line(text, SeenVersion.page(SeenVersion.repository(game), version.get())));
            } else if (told == SeenVersion.Answer.WELCOME && ModList.get().isLoaded("ftbquests")) {
                minecraft.gui.getChat().addMessage(welcome());
            }
        }
        Util.ioPool().execute(() -> {
            try {
                SeenVersion.write(game, text);
            } catch (IOException | RuntimeException e) {
                LOGGER.warn("CosmioCraft: cannot write {}: {}", game.resolve(SeenVersion.FILE), e.toString());
            }
        });
    }

    /** "The quest book opens with Y. Its first chapter, Welcome, shows how the pack works." */
    static MutableComponent welcome() {
        return Component.translatable("cosmiocraft.update.welcome",
                Component.keybind("key.ftbquests.quests").withColor(WebLinks.COLOR)).withStyle(ChatFormatting.GRAY);
    }

    /** "CosmioCraft 1.9.0 is installed. [What changed]", the second part a link to the release's page. */
    static MutableComponent line(String version, String page) {
        Style link = Style.EMPTY.withColor(WebLinks.COLOR)
                .withClickEvent(new ClickEvent(ClickEvent.Action.OPEN_URL, page))
                .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT,
                        Component.translatable("cosmiocraft.update.page", page)));
        return Component.translatable("cosmiocraft.update.installed", version).withStyle(ChatFormatting.GRAY)
                .append(Component.literal(" "))
                .append(Component.translatable("cosmiocraft.update.changes").withStyle(link));
    }
}
