package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.io.IOException;
import java.io.InputStream;
import java.io.Reader;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.IllegalFormatException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.util.GsonHelper;
import org.slf4j.Logger;

/**
 * Text on the loading screen before the game's own font and texts have loaded, which happens late in the first load.
 * The letters come from the game's font pictures (the bitmap fonts in minecraft:font/include/default.json, placed as
 * the game places them) and the pack's loading texts from its language files, in the language the game is set to;
 * both are read straight from the resources. A text with a letter those pictures lack, such as Chinese, shows in
 * English until the game's font has loaded.
 */
final class EarlyText {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final ResourceLocation FONTS = ResourceLocation.withDefaultNamespace("font/include/default.json");
    private static final String KEYS = "cosmiocraft.loading.";
    /** The game's space is 4 units wide, from a font of its own. */
    private static final int SPACE = 4;
    private static boolean tried;
    private static Map<Integer, Glyph> glyphs = Map.of();
    private static Map<String, String> chosen = Map.of();
    private static Map<String, String> english = Map.of();

    /** One letter: where it is in its picture, how large it is drawn, how far above the line it starts, its width. */
    private record Glyph(ResourceLocation sheet, int sheetWidth, int sheetHeight, int u, int v, int width, int height,
            float scale, float top, int advance) {
    }

    private EarlyText() {
    }

    /** Whether the letters have loaded. */
    static boolean ready() {
        load();
        return !glyphs.isEmpty();
    }

    /** The text in the game's language, in English when a letter is missing, or null when neither can be shown. */
    static String text(String key, Object... args) {
        for (Map<String, String> texts : List.of(chosen, english)) {
            String text = format(texts.get(key), args);
            if (text != null && shows(text)) {
                return text;
            }
        }
        return null;
    }

    /** The text in lines no wider than {@code width} units, broken between words. */
    static List<String> lines(String text, int width) {
        List<String> lines = new ArrayList<>();
        StringBuilder line = new StringBuilder();
        for (String word : text.split(" ")) {
            String longer = line.isEmpty() ? word : line + " " + word;
            if (!line.isEmpty() && width(longer) > width) {
                lines.add(line.toString());
                line.setLength(0);
                line.append(word);
            } else {
                line.setLength(0);
                line.append(longer);
            }
        }
        if (!line.isEmpty()) {
            lines.add(line.toString());
        }
        return lines;
    }

    /** Draws the text with its top left at x, y, as the game draws a line without a shadow. */
    static void draw(GuiGraphics graphics, String text, int x, int y, int color) {
        float a = (color >>> 24) / 255.0F;
        float r = (color >> 16 & 0xFF) / 255.0F;
        float g = (color >> 8 & 0xFF) / 255.0F;
        float b = (color & 0xFF) / 255.0F;
        graphics.setColor(r, g, b, a);
        RenderSystem.enableBlend();
        float left = x;
        for (int codepoint : text.codePoints().toArray()) {
            if (codepoint == ' ') {
                left += SPACE;
                continue;
            }
            Glyph glyph = glyphs.get(codepoint);
            if (glyph == null) {
                continue;
            }
            graphics.pose().pushPose();
            graphics.pose().translate(left, y + glyph.top(), 0);
            graphics.pose().scale(glyph.scale(), glyph.scale(), 1);
            graphics.blit(glyph.sheet(), 0, 0, glyph.width(), glyph.height(), glyph.u(), glyph.v(), glyph.width(),
                    glyph.height(), glyph.sheetWidth(), glyph.sheetHeight());
            graphics.pose().popPose();
            left += glyph.advance();
        }
        RenderSystem.disableBlend();
        graphics.setColor(1, 1, 1, 1);
    }

    /** How wide the text is drawn, in units. */
    static int width(String text) {
        int width = 0;
        for (int codepoint : text.codePoints().toArray()) {
            Glyph glyph = glyphs.get(codepoint);
            width += codepoint == ' ' ? SPACE : glyph == null ? 0 : glyph.advance();
        }
        return width;
    }

    /** Whether the letters have every letter of the text. */
    static boolean shows(String text) {
        return text.codePoints().allMatch(codepoint -> codepoint == ' ' || glyphs.containsKey(codepoint));
    }

    private static String format(String pattern, Object... args) {
        if (pattern == null) {
            return null;
        }
        try {
            return String.format(Locale.ROOT, pattern, args);
        } catch (IllegalFormatException e) {
            return pattern;
        }
    }

    private static void load() {
        if (tried) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        ResourceManager resources = minecraft.getResourceManager();
        Optional<Resource> fonts = resources.getResource(FONTS);
        if (fonts.isEmpty()) {
            return;
        }
        tried = true;
        try {
            JsonObject list;
            try (Reader reader = fonts.get().openAsReader()) {
                list = JsonParser.parseReader(reader).getAsJsonObject();
            }
            Map<Integer, Glyph> found = new HashMap<>();
            int sheets = 0;
            for (JsonElement element : GsonHelper.getAsJsonArray(list, "providers")) {
                JsonObject provider = element.getAsJsonObject();
                if ("bitmap".equals(GsonHelper.getAsString(provider, "type", ""))) {
                    readSheet(minecraft, resources, provider, sheets++, found);
                }
            }
            chosen = texts(resources, minecraft.options.languageCode);
            english = texts(resources, "en_us");
            glyphs = found;
        } catch (IOException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: the loading screen's early text didn't load", e);
        }
    }

    /** The letters of one font picture. The first picture that has a letter gives it, as in the game. */
    private static void readSheet(Minecraft minecraft, ResourceManager resources, JsonObject provider, int index,
            Map<Integer, Glyph> found) throws IOException {
        ResourceLocation file = ResourceLocation.parse(GsonHelper.getAsString(provider, "file")).withPrefix("textures/");
        int height = GsonHelper.getAsInt(provider, "height", 8);
        int ascent = GsonHelper.getAsInt(provider, "ascent");
        JsonArray rows = GsonHelper.getAsJsonArray(provider, "chars");
        int[][] grid = new int[rows.size()][];
        for (int row = 0; row < grid.length; row++) {
            grid[row] = rows.get(row).getAsString().codePoints().toArray();
        }
        NativeImage image;
        try (InputStream in = resources.open(file)) {
            image = NativeImage.read(NativeImage.Format.RGBA, in);
        }
        int cellWidth = image.getWidth() / grid[0].length;
        int cellHeight = image.getHeight() / grid.length;
        float scale = (float) height / cellHeight;
        ResourceLocation sheet = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "loading/font_" + index);
        for (int row = 0; row < grid.length; row++) {
            for (int column = 0; column < grid[row].length; column++) {
                int codepoint = grid[row][column];
                if (codepoint == 0 || found.containsKey(codepoint)) {
                    continue;
                }
                int inked = inkedWidth(image, cellWidth, cellHeight, column, row);
                found.put(codepoint, new Glyph(sheet, image.getWidth(), image.getHeight(), column * cellWidth,
                        row * cellHeight, cellWidth, cellHeight, scale, 7 - ascent, (int) (0.5 + inked * scale) + 1));
            }
        }
        minecraft.getTextureManager().register(sheet, new DynamicTexture(image));
    }

    /** How many columns of a letter's cell are inked, counted from its left edge to its last inked column. */
    private static int inkedWidth(NativeImage image, int cellWidth, int cellHeight, int column, int row) {
        for (int x = cellWidth - 1; x >= 0; x--) {
            for (int y = 0; y < cellHeight; y++) {
                if (image.getLuminanceOrAlpha(column * cellWidth + x, row * cellHeight + y) != 0) {
                    return x + 1;
                }
            }
        }
        return 0;
    }

    private static Map<String, String> texts(ResourceManager resources, String language) {
        ResourceLocation file = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "lang/" + language + ".json");
        Optional<Resource> resource = resources.getResource(file);
        if (resource.isEmpty()) {
            return Map.of();
        }
        try (Reader reader = resource.get().openAsReader()) {
            Map<String, String> texts = new HashMap<>();
            for (Map.Entry<String, JsonElement> entry : JsonParser.parseReader(reader).getAsJsonObject().entrySet()) {
                if (entry.getKey().startsWith(KEYS)) {
                    texts.put(entry.getKey(), entry.getValue().getAsString());
                }
            }
            return texts;
        } catch (IOException | RuntimeException e) {
            LOGGER.warn("CosmioCraft: the loading texts in {} didn't load", language, e);
            return Map.of();
        }
    }
}
