package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.network.chat.FormattedText;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.util.Mth;
import org.slf4j.Logger;

/**
 * The pack's loading screen, which the game shows while it loads its mods and whenever it reloads its resources, on
 * the menus' dark ground: the cube and the pack's name, a green bar, and under it a line with the stage on the left
 * and how far it got on the right. Slanted stripes run along the bar's filled part as long as the game draws frames,
 * so a bar that stands still means the game is busy with one long step. Below the line is a list of at most five
 * rows with what loads now ({@link LoadingParts}): a green square marks a row that is worked on, a grey one a row
 * whose turn comes next, and when more is loading than fits, the last row counts the rest. The note to leave the
 * mouse and keyboard alone is at the foot of the window, in smaller letters where the window is large enough for
 * them. Until the game's own font and texts have loaded, late in the first load, {@link EarlyText} draws the texts.
 * The name is loaded once, straight from the resources, so a reload of the textures doesn't take it away while it
 * shows.
 *
 * <p>The waits between worlds are the same screen without the list and the note ({@link #between},
 * {@link WorldLoading}).
 */
public final class LoadingLook {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final ResourceLocation BRAND_FILE = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID,
            "textures/menu/brand_large.png");
    private static final ResourceLocation BRAND = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID,
            "menu/loading_brand");
    /** The pack's name in its own letters, 1696 by 288 pixels, drawn 212 by 36 units. */
    private static final int BRAND_PIXELS_WIDE = 1696;
    private static final int BRAND_PIXELS_HIGH = 288;
    private static final int BRAND_WIDTH = 212;
    private static final int BRAND_HEIGHT = 36;
    private static final int BAR_WIDTH = 262;
    /** The left and right edge of the bar, which the line and the list keep to. */
    private static final int LEFT = -BAR_WIDTH / 2;
    private static final int RIGHT = LEFT + BAR_WIDTH;
    /** Where the parts start, in units below the middle of the window. */
    private static final int BRAND_TOP = -66;
    private static final int BAR_TOP = -8;
    private static final int LINE_TOP = 9;
    private static final int ROWS_TOP = 25;
    private static final int LINE_HEIGHT = 10;
    /** The most rows the list has. */
    private static final int ROWS = 5;
    /** The square in front of a row, and where the row's name starts. */
    private static final int MARK = 3;
    private static final int NAME_LEFT = LEFT + 8;
    /** The room between a row's name and its count. */
    private static final int GAP = 6;
    private static final String MORE = "cosmiocraft.loading.more";
    private static final String NOTE = "cosmiocraft.loading.hands_off";
    /** The room under the note and beside it, in units. */
    private static final int NOTE_BOTTOM = 10;
    private static final int NOTE_SIDE = 12;
    /** The fewest window pixels a unit of the note's letters may have when they are drawn smaller than the rest. */
    private static final int SMALL_PIXELS = 2;
    /** The bar's stripes: how wide one is, how far it is to the next, how high a step of its slant is, in units. */
    private static final int STRIPE_WIDTH = 4;
    private static final int STRIPE_EVERY = 12;
    private static final int STRIPE_STEP = 2;
    /** How long the stripes take to move one unit. */
    private static final int STRIPE_MOVE_MS = 60;
    private static boolean brandTried;
    private static boolean brandLoaded;

    private LoadingLook() {
    }

    /** Writes the screen's texts: the game's font once it has loaded, {@link EarlyText} before. */
    private interface Pen {
        /** The text in the game's language, or null when it can't be shown. */
        @Nullable
        String text(String key, Object... args);

        /** Whether every letter of the text can be drawn. */
        boolean shows(String text);

        int width(String text);

        void draw(GuiGraphics graphics, String text, int x, int y, int color);

        /** The text in lines no wider than {@code width}, broken between words. */
        List<String> lines(String text, int width);
    }

    private record GamePen(Font font) implements Pen {
        @Override
        public String text(String key, Object... args) {
            return I18n.exists(key) ? I18n.get(key, args) : null;
        }

        @Override
        public boolean shows(String text) {
            return true;
        }

        @Override
        public int width(String text) {
            return font.width(text);
        }

        @Override
        public void draw(GuiGraphics graphics, String text, int x, int y, int color) {
            graphics.drawString(font, text, x, y, color, false);
        }

        @Override
        public List<String> lines(String text, int width) {
            return font.getSplitter().splitLines(text, width, Style.EMPTY).stream().map(FormattedText::getString)
                    .toList();
        }
    }

    private enum EarlyPen implements Pen {
        INSTANCE;

        @Override
        public String text(String key, Object... args) {
            return EarlyText.text(key, args);
        }

        @Override
        public boolean shows(String text) {
            return EarlyText.shows(text);
        }

        @Override
        public int width(String text) {
            return EarlyText.width(text);
        }

        @Override
        public void draw(GuiGraphics graphics, String text, int x, int y, int color) {
            EarlyText.draw(graphics, text, x, y, color);
        }

        @Override
        public List<String> lines(String text, int width) {
            return EarlyText.lines(text, width);
        }
    }

    /** A row as it is written: its name, its count or nothing, whether it is worked on now, whether it has a square. */
    private record Written(String name, String count, boolean now, boolean marked) {
    }

    /** Whether this screen takes the place of the game's: the player's setting, and yes before the settings are read. */
    public static boolean on() {
        return !ClientSettings.SPEC.isLoaded() || ClientSettings.LOADING_SCREEN.get();
    }

    /**
     * Draws the loading screen over whatever is below it.
     *
     * @param groundAlpha  how opaque the dark ground is
     * @param contentAlpha how opaque the name, the bar and the texts are
     * @param progress     how far the loading got, from 0 to 1
     * @param mods         the game loads its mods, rather than reloading its resources
     */
    public static void draw(GuiGraphics graphics, float groundAlpha, float contentAlpha, float progress, boolean mods) {
        Minecraft minecraft = Minecraft.getInstance();
        graphics.flush();
        RenderSystem.clear(256, Minecraft.ON_OSX);
        graphics.fill(RenderType.guiOverlay(), 0, 0, graphics.guiWidth(), graphics.guiHeight(),
                withAlpha(MenuLook.GROUND, groundAlpha));
        if (contentAlpha < 0.02F) {
            return;
        }
        Window window = minecraft.getWindow();
        int pixels = MenuSpace.pixelsPerUnit(window.getWidth(), window.getHeight(), BAR_WIDTH + 24);
        float guiPixel = (float) (1 / window.getGuiScale());
        String stage = mods ? "cosmiocraft.loading.mods" : "cosmiocraft.loading.resources";
        Pen pen = pen(minecraft.font, stage);
        // The note first: the list gets the rows that fit between the line and the note.
        int noteTop = pen == null ? window.getHeight() : note(graphics, pen, window, pixels, guiPixel, contentAlpha);
        int rowsFit = (noteTop - window.getHeight() / 2) / pixels - ROWS_TOP - LINE_HEIGHT / 2;
        nameAndBar(graphics, minecraft, pixels, contentAlpha, progress);
        if (pen != null) {
            String name = pen.text(stage);
            if (name != null) {
                pen.draw(graphics, name, LEFT, LINE_TOP, withAlpha(MenuLook.TEXT, contentAlpha));
            }
            String percent = Math.round(Mth.clamp(progress, 0, 1) * 100) + "%";
            pen.draw(graphics, percent, RIGHT - pen.width(percent), LINE_TOP,
                    withAlpha(MenuLook.TEXT_SOFT, contentAlpha));
            rows(graphics, pen, written(pen, LoadingParts.rows(), Mth.clamp(rowsFit / LINE_HEIGHT, 0, ROWS)),
                    contentAlpha);
        }
        graphics.pose().popPose();
    }

    /**
     * Draws the screen for a wait between worlds, over whatever is below it: the ground, the name, the bar and one
     * line under it.
     *
     * @param stage    what the game does, in the player's language
     * @param progress how far it got, from 0 to 1, or a negative number where the game can't tell: a piece of the
     *                 bar then travels along it, and the line has no number
     */
    public static void between(GuiGraphics graphics, String stage, float progress) {
        Minecraft minecraft = Minecraft.getInstance();
        graphics.flush();
        RenderSystem.clear(256, Minecraft.ON_OSX);
        graphics.fill(RenderType.guiOverlay(), 0, 0, graphics.guiWidth(), graphics.guiHeight(), MenuLook.GROUND);
        Window window = minecraft.getWindow();
        int pixels = MenuSpace.pixelsPerUnit(window.getWidth(), window.getHeight(), BAR_WIDTH + 24);
        nameAndBar(graphics, minecraft, pixels, 1, progress);
        Pen pen = new GamePen(minecraft.font);
        String percent = progress < 0 ? "" : Math.round(Mth.clamp(progress, 0, 1) * 100) + "%";
        int room = BAR_WIDTH - (percent.isEmpty() ? 0 : pen.width(percent) + GAP);
        pen.draw(graphics, fitted(pen, stage, room), LEFT, LINE_TOP, MenuLook.TEXT);
        pen.draw(graphics, percent, RIGHT - pen.width(percent), LINE_TOP, MenuLook.TEXT_SOFT);
        graphics.pose().popPose();
    }

    /**
     * Moves to the middle of the window, in the screen's units of {@code pixels} window pixels each, and draws the
     * name and the bar there. What is drawn after it is in the same units, until the caller takes the move back.
     */
    private static void nameAndBar(GuiGraphics graphics, Minecraft minecraft, int pixels, float alpha,
            float progress) {
        Window window = minecraft.getWindow();
        float guiPixel = (float) (1 / window.getGuiScale());
        float factor = pixels * guiPixel;
        graphics.pose().pushPose();
        graphics.pose().translate(window.getWidth() / 2 * guiPixel, window.getHeight() / 2 * guiPixel, 0);
        graphics.pose().scale(factor, factor, 1);
        if (brand(minecraft)) {
            graphics.setColor(1, 1, 1, alpha);
            MenuLook.picture(graphics, BRAND, -BRAND_WIDTH / 2, BRAND_TOP, BRAND_WIDTH, BRAND_HEIGHT, BRAND_PIXELS_WIDE,
                    BRAND_PIXELS_HIGH);
            graphics.setColor(1, 1, 1, 1);
        }
        int inner = BAR_WIDTH - 2;
        int[] filled = progress < 0 ? MenuSpace.travelling(Util.getMillis(), inner)
                : new int[] {0, Mth.ceil(inner * Mth.clamp(progress, 0, 1))};
        graphics.fill(RenderType.guiOverlay(), LEFT, BAR_TOP, RIGHT, BAR_TOP + 10, withAlpha(MenuLook.STRONG, alpha));
        graphics.fill(RenderType.guiOverlay(), LEFT + 1, BAR_TOP + 1, RIGHT - 1, BAR_TOP + 9,
                withAlpha(MenuLook.FIELD, alpha));
        graphics.fill(RenderType.guiOverlay(), LEFT + 1 + filled[0], BAR_TOP + 1, LEFT + 1 + filled[1], BAR_TOP + 9,
                withAlpha(MenuLook.ACCENT, alpha));
        stripes(graphics, LEFT + 1 + filled[0], BAR_TOP + 1, filled[1] - filled[0], 8, alpha);
    }

    /** The game's font once it and the texts have loaded, {@link EarlyText} before that, nothing before either. */
    @Nullable
    private static Pen pen(Font font, String stage) {
        if (fontLoaded(font) && I18n.exists(stage) && I18n.exists(NOTE)) {
            return new GamePen(font);
        }
        return EarlyText.ready() ? EarlyPen.INSTANCE : null;
    }

    /**
     * The rows as they are written, at most {@code limit}: a name in the game's language where the pack has a text for
     * it, rows whose letters can't be drawn left out, and when more loads than fits, a last row with how many more.
     */
    private static List<Written> written(Pen pen, List<LoadingParts.Row> rows, int limit) {
        List<Written> all = new ArrayList<>();
        for (LoadingParts.Row row : rows) {
            String name = row.name().key() == null ? null : pen.text(row.name().key());
            if (name == null) {
                name = row.name().plain();
            }
            if (pen.shows(name)) {
                all.add(new Written(name, row.count(), row.now(), true));
            }
        }
        if (all.size() <= limit) {
            return all;
        }
        List<Written> shown = new ArrayList<>(all.subList(0, Math.max(0, limit - 1)));
        String more = pen.text(MORE, all.size() - shown.size());
        if (more != null && limit > 0) {
            shown.add(new Written(more, "", false, false));
        }
        return shown;
    }

    /**
     * The list: a square and a name in each row, and a count at the right edge where the row has one. A row that is
     * worked on has a green square and brighter letters; the row that counts the rest has no square.
     */
    private static void rows(GuiGraphics graphics, Pen pen, List<Written> rows, float alpha) {
        int soft = withAlpha(MenuLook.TEXT_SOFT, alpha);
        int dim = withAlpha(MenuLook.TEXT_DIM, alpha);
        int y = ROWS_TOP;
        for (Written row : rows) {
            int right = RIGHT;
            if (!row.count().isEmpty()) {
                right -= pen.width(row.count());
                pen.draw(graphics, row.count(), right, y, dim);
                right -= GAP;
            }
            if (row.marked()) {
                graphics.fill(RenderType.guiOverlay(), LEFT, y + 2, LEFT + MARK, y + 2 + MARK,
                        withAlpha(row.now() ? MenuLook.ACCENT : MenuLook.STRONG, alpha));
            }
            pen.draw(graphics, fitted(pen, row.name(), right - NAME_LEFT), NAME_LEFT, y, row.now() ? soft : dim);
            y += LINE_HEIGHT;
        }
    }

    /**
     * The text in as few lines as {@code width} allows, and those as even as they get: the narrowest width that needs
     * no further line, so the last line is not a word or two on its own.
     */
    private static List<String> evenLines(Pen pen, String text, int width) {
        List<String> lines = pen.lines(text, width);
        if (lines.size() < 2) {
            return lines;
        }
        int low = pen.width(text) / lines.size();
        int high = width;
        while (low < high) {
            int middle = (low + high) / 2;
            if (pen.lines(text, middle).size() <= lines.size()) {
                high = middle;
            } else {
                low = middle + 1;
            }
        }
        return pen.lines(text, high);
    }

    /** The text, or as much of it as fits in {@code width} with three dots after it. */
    private static String fitted(Pen pen, String text, int width) {
        if (pen.width(text) <= width) {
            return text;
        }
        String dots = "...";
        int end = text.length();
        while (end > 0 && pen.width(text.substring(0, end).stripTrailing() + dots) > width) {
            end = text.offsetByCodePoints(end, -1);
        }
        return text.substring(0, end).stripTrailing() + dots;
    }

    /**
     * The note at the foot of the window, in the middle, dimmer than the rest. Its letters are one window pixel per
     * unit smaller than the rest where that leaves them {@value #SMALL_PIXELS} pixels or more, so they stay sharp
     * and readable; in a smaller window they are as large as the rest. A note that needs more than one line has lines
     * of about the same length.
     *
     * @return where the note starts, in window pixels from the top of the window
     */
    private static int note(GuiGraphics graphics, Pen pen, Window window, int pixels, float guiPixel, float alpha) {
        String note = pen.text(NOTE);
        if (note == null) {
            return window.getHeight();
        }
        int small = pixels > SMALL_PIXELS ? pixels - 1 : pixels;
        int across = window.getWidth() / small;
        List<String> lines = evenLines(pen, note, across - 2 * NOTE_SIDE * pixels / small);
        int top = (window.getHeight() - NOTE_BOTTOM * pixels) / small - lines.size() * LINE_HEIGHT;
        int color = withAlpha(MenuLook.TEXT_DIM, alpha);
        graphics.pose().pushPose();
        graphics.pose().scale(small * guiPixel, small * guiPixel, 1);
        int y = top;
        for (String line : lines) {
            pen.draw(graphics, line, (across - pen.width(line)) / 2, y, color);
            y += LINE_HEIGHT;
        }
        graphics.pose().popPose();
        return top * small;
    }

    /**
     * Slanted stripes of a darker green on the bar's filled part, which move to the right with every frame the game
     * draws: the bar says how far the loading got and, by moving, that the game still draws.
     */
    private static void stripes(GuiGraphics graphics, int left, int top, int width, int height, float alpha) {
        int color = withAlpha(between(MenuLook.ACCENT, MenuLook.ACCENT_EDGE), alpha);
        int moved = (int) (Util.getMillis() / STRIPE_MOVE_MS % STRIPE_EVERY);
        for (int step = 0; step * STRIPE_STEP < height; step++) {
            int y = top + step * STRIPE_STEP;
            // Each step down starts further left, so the stripes lean forward.
            int first = Math.floorMod(moved - step * STRIPE_STEP, STRIPE_EVERY) - STRIPE_EVERY;
            for (int x = first; x < width; x += STRIPE_EVERY) {
                int from = Math.max(0, x);
                int to = Math.min(width, x + STRIPE_WIDTH);
                if (to > from) {
                    graphics.fill(RenderType.guiOverlay(), left + from, y, left + to,
                            Math.min(top + height, y + STRIPE_STEP), color);
                }
            }
        }
    }

    /** The color halfway between two. */
    private static int between(int first, int second) {
        int red = ((first >> 16 & 0xFF) + (second >> 16 & 0xFF)) / 2;
        int green = ((first >> 8 & 0xFF) + (second >> 8 & 0xFF)) / 2;
        int blue = ((first & 0xFF) + (second & 0xFF)) / 2;
        return 0xFF000000 | red << 16 | green << 8 | blue;
    }

    private static int withAlpha(int color, float alpha) {
        return (color & 0xFFFFFF) | (Mth.ceil(Mth.clamp(alpha, 0, 1) * 255) << 24);
    }

    /** Before the game's font loads, every letter is the same box: an i is as wide as a W. */
    private static boolean fontLoaded(Font font) {
        return font.width("i") != font.width("W");
    }

    private static boolean brand(Minecraft minecraft) {
        if (!brandTried) {
            Optional<Resource> resource = minecraft.getResourceManager().getResource(BRAND_FILE);
            if (resource.isPresent()) {
                brandTried = true;
                try (InputStream in = resource.get().open()) {
                    DynamicTexture texture = new DynamicTexture(NativeImage.read(in));
                    texture.setFilter(true, false);
                    minecraft.getTextureManager().register(BRAND, texture);
                    brandLoaded = true;
                } catch (IOException | RuntimeException e) {
                    LOGGER.warn("CosmioCraft: the loading screen's name picture didn't load", e);
                }
            }
        }
        return brandLoaded;
    }
}
