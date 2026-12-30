package io.github.cosmiobeans.cosmiocraft.client;

import com.mojang.blaze3d.platform.InputConstants;
import io.github.cosmiobeans.cosmiocraft.tips.Tips;
import java.lang.ref.WeakReference;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.components.AbstractWidget;
import net.minecraft.client.gui.components.events.GuiEventListener;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.GenericMessageScreen;
import net.minecraft.client.gui.screens.LevelLoadingScreen;
import net.minecraft.client.gui.screens.ProgressScreen;
import net.minecraft.client.gui.screens.ReceivingLevelScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.locale.Language;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;

/**
 * One tip at the bottom of the game's loading screens: loading or saving a world, joining a server, moving between
 * dimensions. It is one of the pack's tips ({@link Tips#ALL}) or, about one time in three when the Aether is loaded,
 * one of the Aether's own (its language keys {@code aether.pro_tips.line.*}, which the pack's settings stop the Aether
 * from drawing itself, so the screen has a single tip line). Each time such a screen opens it shows another tip, never
 * the one shown last; resizing the window keeps it. It keeps clear of the bottom corners, and isn't drawn when that
 * leaves too little room or when it would reach the screen's own buttons.
 */
public final class LoadingTips {
    private static final String AETHER_TIPS = "aether.pro_tips.line.";
    private static final int GRAY = 0xA0A0A0;
    private static final int MARGIN = 8;
    /** Room kept free in both bottom corners, where Doggy Talents draws its loading dog. */
    private static final int SIDE_MARGIN = 72;
    private static final int MAX_WIDTH = 360;
    private static final int MIN_WIDTH = 120;
    private static WeakReference<Screen> shownOn = new WeakReference<>(null);
    private static Component tip;
    private static String lastKey;

    private LoadingTips() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(LoadingTips::onInit);
        NeoForge.EVENT_BUS.addListener(LoadingTips::onRender);
    }

    private static boolean loadingScreen(Screen screen) {
        return screen instanceof LevelLoadingScreen || screen instanceof ReceivingLevelScreen
                || screen instanceof ConnectScreen || screen instanceof ProgressScreen
                || screen instanceof GenericMessageScreen;
    }

    private static void onInit(ScreenEvent.Init.Post event) {
        Screen screen = event.getScreen();
        if (loadingScreen(screen) && shownOn.get() != screen) {
            shownOn = new WeakReference<>(screen);
            Component text = pick();
            tip = text == null ? null : Component.translatable("cosmiocraft.tip.label").withStyle(ChatFormatting.WHITE)
                    .append(" ").append(text);
        }
    }

    /**
     * A pack tip whose mod is loaded and whose text this language has (English otherwise), or an Aether tip; never
     * the one picked last, and null when there is none to pick. The pause menu's tip is picked here too.
     */
    public static Component pick() {
        List<Tips.Tip> ours = Tips.ALL.stream()
                .filter(t -> t.mod() == null || ModList.get().isLoaded(t.mod()))
                .filter(t -> I18n.exists(t.langKey()))
                .filter(t -> !t.langKey().equals(lastKey))
                .toList();
        List<String> aether = ModList.get().isLoaded("aether")
                ? Language.getInstance().getLanguageData().keySet().stream()
                        .filter(k -> k.startsWith(AETHER_TIPS) && !k.equals(lastKey))
                        .sorted()
                        .toList()
                : List.of();
        ThreadLocalRandom random = ThreadLocalRandom.current();
        if (!aether.isEmpty() && (ours.isEmpty() || random.nextInt(3) == 0)) {
            lastKey = aether.get(random.nextInt(aether.size()));
            return Component.translatable(lastKey);
        }
        if (ours.isEmpty()) {
            return null;
        }
        Tips.Tip chosen = ours.get(random.nextInt(ours.size()));
        lastKey = chosen.langKey();
        Object[] keys = chosen.keys().stream().map(LoadingTips::key).toArray();
        return Component.translatable(chosen.langKey(), keys);
    }

    /** A key as the game writes it: a binding by the key it is on, and a key itself by its own name. */
    private static Component key(String name) {
        return Tips.isKey(name) ? InputConstants.getKey(name).getDisplayName() : Component.keybind(name);
    }

    private static void onRender(ScreenEvent.Render.Post event) {
        Screen screen = event.getScreen();
        if (tip == null || shownOn.get() != screen) {
            return;
        }
        Font font = Minecraft.getInstance().font;
        int width = Math.min(MAX_WIDTH, screen.width - 2 * SIDE_MARGIN);
        if (width < MIN_WIDTH) {
            return;
        }
        List<FormattedCharSequence> lines = font.split(tip, width);
        int lineHeight = font.lineHeight + 1;
        int top = screen.height - MARGIN - lines.size() * lineHeight;
        if (top < lowestWidget(screen)) {
            return;
        }
        for (int i = 0; i < lines.size(); i++) {
            event.getGuiGraphics().drawCenteredString(font, lines.get(i), screen.width / 2, top + i * lineHeight, GRAY);
        }
    }

    /** The bottom of the screen's lowest button or other widget, or 0 if it has none. */
    private static int lowestWidget(Screen screen) {
        int bottom = 0;
        for (GuiEventListener child : screen.children()) {
            if (child instanceof AbstractWidget widget && widget.visible) {
                bottom = Math.max(bottom, widget.getBottom() + 4);
            }
        }
        return bottom;
    }
}
