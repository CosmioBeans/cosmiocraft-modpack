package io.github.cosmiobeans.cosmiocraft.client.look;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.client.mixin.AbstractContainerScreenAccessor;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Set;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.contents.TranslatableContents;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.IoSupplier;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.fml.loading.LoadingModList;
import net.neoforged.neoforge.client.event.RenderFrameEvent;
import net.neoforged.neoforge.client.event.RenderTooltipEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;

/**
 * The pack's dark look for the windows of the game and its mods: every window is a face of the pack's block, the
 * night sky under a rim of grass.
 *
 * <p>It has five parts. Pictures are repainted as the game reads them from its resource packs
 * ({@link #picture}, {@link NightLook}), so a window and its parts are dark whoever draws them. The dark text of a
 * window turns light while a screen is drawn, and so does the text of the notes at the top of the window while
 * they are drawn ({@link #text}, {@link #toasts}, {@link LabelColor}). The box around an item's
 * description takes the night's colors, and the slot under the mouse a thin starlight in place of the game's half
 * white. The quest book, which FTB Quests draws from a theme file, takes the look from a theme file of the mod
 * ({@link #file}, {@link QuestBookLook}). The setting {@link ClientSettings#DARK_LOOK} turns it all on and off,
 * and {@link LookSettings} says which pictures and screens.
 *
 * <p>With the mod Mindful Darkness in the game the look stays off: two dark looks would paint over each other.
 */
public final class Look {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** The box around an item's description: the night behind it, a line in the sky's blue around it. */
    private static final int TOOLTIP_GROUND = 0xF0070C1A;
    private static final int TOOLTIP_LINE = 0xFF28447C;
    /** What lies over the slot under the mouse: the game's half white, and the look's starlight, thinner. */
    private static final int GAME_SLOT_LIGHT = 0x80FFFFFF;
    private static final int SLOT_LIGHT = 0x48C9D4F2;
    /** The ground of a list that a mod fills in with a color of its own: darker than a slot. */
    private static final int LIST_GROUND = 0xFF0A1226;

    /** Whether the screen being drawn takes the look for its text. Read and written by the render thread only. */
    private static boolean window;
    /** The screen last judged, and what came of it: a screen is judged once, not for every frame. */
    private static Screen judged;
    private static boolean judgedOwnText;

    private Look() {
    }

    /** The settings, read when the first picture or screen asks for them. */
    private static final class Settings {
        static final boolean ON;
        static final PictureList PICTURES;
        static final Set<String> OWN_TEXT;

        static {
            LookSettings settings = LookSettings.defaults();
            boolean other = LoadingModList.get() != null
                    && LoadingModList.get().getModFileById("mindfuldarkness") != null;
            try {
                settings = LookSettings.read(FMLPaths.CONFIGDIR.get());
            } catch (IOException | RuntimeException e) {
                LOGGER.warn("CosmioCraft: {} could not be read, the dark look is on with the pack's lists: {}",
                        LookSettings.FILE, e.toString());
            }
            // The game reads its first pictures after the mods' settings. Should that change, the look stays on.
            boolean read = ClientSettings.SPEC.isLoaded();
            ON = settings.dark() && (!read || ClientSettings.DARK_LOOK.get()) && !other;
            PICTURES = new PictureList(settings.pictures());
            OWN_TEXT = Set.copyOf(settings.ownText());
            if (!read) {
                LOGGER.warn("CosmioCraft: the mod's settings were not read before the first picture, "
                        + "the setting Dark Look is not looked at");
            }
            if (other) {
                LOGGER.info("CosmioCraft: the dark look is off, Mindful Darkness is in the game");
            } else {
                LOGGER.info("CosmioCraft: the dark look is {}, with {} entries for pictures", ON ? "on" : "off",
                        PICTURES.size());
            }
        }
    }

    /** Listens for the screens and the boxes that are drawn. A player's game only. */
    public static void register() {
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, RenderFrameEvent.Pre.class, event -> window = false);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, ScreenEvent.Render.Pre.class,
                event -> window = Settings.ON && !hasOwnText(event.getScreen()));
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, ScreenEvent.Render.Post.class, event -> window = false);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGH, RenderTooltipEvent.Color.class, Look::tooltip);
        NeoForge.EVENT_BUS.addListener(EventPriority.LOW, ScreenEvent.Init.Post.class, Look::slotLight);
    }

    /**
     * The way to read a file of a resource pack: the given one, for a picture of the list one that repaints it, and
     * for the mod's own theme file of the quest book an empty one while the look is off. Called for every file the
     * game reads from its packs, from any thread.
     *
     * @param pack the name of the pack the file is in
     */
    public static IoSupplier<InputStream> file(String pack, ResourceLocation location,
            IoSupplier<InputStream> stream) {
        if (QuestBookLook.isOwnTheme(pack, location)) {
            return Settings.ON ? stream : QuestBookLook::noTheme;
        }
        return picture(location, stream);
    }

    /** The way to read a picture of a resource pack: the given one, or one that repaints a picture of the list. */
    public static IoSupplier<InputStream> picture(ResourceLocation location, IoSupplier<InputStream> stream) {
        String path = location.getPath();
        if (!path.startsWith("textures/") || !path.endsWith(".png") || !Settings.ON) {
            return stream;
        }
        PictureList.Answer answer = Settings.PICTURES.answer(location.getNamespace(), path);
        if (answer == PictureList.Answer.NO) {
            return stream;
        }
        return () -> repainted(location, stream, answer);
    }

    /**
     * The game starts or ends drawing its toasts, the notes that slide in at the top of the window: their dark
     * text is lifted as a window's is.
     */
    public static void toasts(boolean drawing) {
        window = drawing && Settings.ON;
    }

    /** The color to write with, for the color a screen asks for. */
    public static int text(int color) {
        return window ? LabelColor.lift(color) : color;
    }

    /** Has {@code drawing} write its text in the colors it asks for: dark letters on a light ground stay dark. */
    public static void asAsked(Runnable drawing) {
        boolean before = window;
        window = false;
        try {
            drawing.run();
        } finally {
            window = before;
        }
    }

    private static InputStream repainted(ResourceLocation location, IoSupplier<InputStream> stream,
            PictureList.Answer answer) throws IOException {
        byte[] file;
        try (InputStream in = stream.get()) {
            file = in.readAllBytes();
        }
        // A picture that can't be read or written here goes to the game as it is, which reports what is wrong.
        try (NativeImage image = NativeImage.read(new ByteArrayInputStream(file))) {
            int width = image.getWidth();
            int height = image.getHeight();
            // The picture keeps its pixels with red and blue the other way round.
            int[] pixels = image.getPixelsRGBA();
            for (int i = 0; i < pixels.length; i++) {
                pixels[i] = redAndBlueSwapped(pixels[i]);
            }
            LookSettings.OwnColors own = LookSettings.ownColors(location.getNamespace(), location.getPath());
            if (own != null) {
                NightLook.recolor(pixels, own.pairs());
            }
            if (own != null && own.parts()) {
                // A part drawn over a window has the look's colors now, and nothing else of it changes.
            } else if (answer == PictureList.Answer.WINDOWS && !NightLook.isWindow(pixels, width, height)) {
                if (own == null) {
                    return new ByteArrayInputStream(file);
                }
            } else if (answer == PictureList.Answer.BAR) {
                NightLook.bar(pixels, width, height);
            } else if (answer == PictureList.Answer.OWN) {
                NightLook.own(pixels, width, height);
            } else {
                NightLook.apply(pixels, width, height, answer == PictureList.Answer.WHOLE);
            }
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    image.setPixelRGBA(x, y, redAndBlueSwapped(pixels[y * width + x]));
                }
            }
            LOGGER.debug("CosmioCraft: the dark look repainted {}", location);
            return new ByteArrayInputStream(image.asByteArray());
        } catch (IOException | RuntimeException e) {
            LOGGER.debug("CosmioCraft: the dark look left {} as it is: {}", location, e.toString());
            return new ByteArrayInputStream(file);
        }
    }

    private static int redAndBlueSwapped(int pixel) {
        return pixel & 0xFF00FF00 | (pixel & 0xFF) << 16 | pixel >> 16 & 0xFF;
    }

    /** Whether a screen keeps the colors of its text: by the key of its title, or by a class it is or extends. */
    private static boolean hasOwnText(Screen screen) {
        if (screen != judged) {
            judged = screen;
            judgedOwnText = false;
            if (screen.getTitle().getContents() instanceof TranslatableContents title) {
                judgedOwnText = Settings.OWN_TEXT.contains(title.getKey());
            }
            Class<?> type = screen.getClass();
            while (!judgedOwnText && type != null && type != Screen.class) {
                judgedOwnText = Settings.OWN_TEXT.contains(type.getSimpleName());
                type = type.getSuperclass();
            }
        }
        return judgedOwnText;
    }

    /** Whether the dark look is on, for what the mod draws itself. */
    public static boolean on() {
        return Settings.ON;
    }

    /** The color for the ground of a list a mod fills in itself: the look's, or the mod's with the look off. */
    public static int listGround(int color) {
        return Settings.ON ? LIST_GROUND : color;
    }

    /** The light over a slot under the mouse that a mod draws itself: the look's, or the game's with the look off. */
    public static int slotLight(int color) {
        return Settings.ON ? SLOT_LIGHT : color;
    }

    /** Sets the light over the slot under the mouse in a window with slots, unless a mod has set its own. */
    private static void slotLight(ScreenEvent.Init.Post event) {
        if (Settings.ON && event.getScreen() instanceof AbstractContainerScreenAccessor screen
                && screen.cosmiocraft$slotColor() == GAME_SLOT_LIGHT) {
            screen.cosmiocraft$setSlotColor(SLOT_LIGHT);
        }
    }

    /** Colors the box around a description, unless another mod has colored it already. */
    private static void tooltip(RenderTooltipEvent.Color event) {
        if (!Settings.ON || event.getBorderStart() != event.getOriginalBorderStart()
                || event.getBackgroundStart() != event.getOriginalBackgroundStart()) {
            return;
        }
        event.setBackground(TOOLTIP_GROUND);
        event.setBorderStart(TOOLTIP_LINE);
        event.setBorderEnd(TOOLTIP_LINE);
    }
}
