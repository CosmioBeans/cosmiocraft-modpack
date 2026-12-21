package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.util.Mth;
import org.slf4j.Logger;

/**
 * The pack's loading screen, which the game shows while it loads its mods and whenever it reloads its resources: the
 * cube and the pack's name, a green bar, a line with what loads and how far it got, a ring of squares that turns as
 * long as the game draws frames, and a note to leave the mouse and keyboard alone, on the menus' dark ground. Until
 * the game's own font and texts have loaded, late in the first load, {@link EarlyText} draws the line and the note.
 * The name is loaded once, straight from the resources, so a reload of the textures doesn't take it away while it
 * shows.
 */
public final class LoadingLook {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final ResourceLocation BRAND_FILE = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID,
            "textures/menu/brand_large.png");
    private static final ResourceLocation BRAND = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID,
            "menu/loading_brand");
    /** The block and the name, 2048 by 288 pixels, drawn 256 by 36 units. */
    private static final int BRAND_PIXELS_WIDE = 2048;
    private static final int BRAND_PIXELS_HIGH = 288;
    private static final int BAR_WIDTH = 262;
    private static final String NOTE = "cosmiocraft.loading.hands_off";
    /** Where the note's first line starts, and how far apart its lines are. */
    private static final int NOTE_TOP = 35;
    private static final int LINE_HEIGHT = 10;
    /** The ring's squares, clockwise from its top left corner: 3 units each, 1 unit apart, 11 units across. */
    private static final int[][] RING = {{0, 0}, {4, 0}, {8, 0}, {8, 4}, {8, 8}, {4, 8}, {0, 8}, {0, 4}};
    private static final int RING_SQUARE = 3;
    private static final int RING_SIZE = 11;
    /** How long the lit square stays on one place. */
    private static final int RING_STEP_MS = 100;
    private static boolean brandTried;
    private static boolean brandLoaded;

    private LoadingLook() {
    }

    /**
     * Draws the loading screen over whatever is below it.
     *
     * @param groundAlpha  how opaque the dark ground is
     * @param contentAlpha how opaque the name, the bar and the line are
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
        float factor = (float) (pixels / window.getGuiScale());
        float guiPixel = (float) (1 / window.getGuiScale());
        graphics.pose().pushPose();
        graphics.pose().translate(window.getWidth() / 2 * guiPixel, window.getHeight() / 2 * guiPixel, 0);
        graphics.pose().scale(factor, factor, 1);
        if (brand(minecraft)) {
            graphics.setColor(1, 1, 1, contentAlpha);
            MenuLook.picture(graphics, BRAND, -128, -58, 256, 36, BRAND_PIXELS_WIDE, BRAND_PIXELS_HIGH);
            graphics.setColor(1, 1, 1, 1);
        }
        int filled = Mth.ceil(260 * Mth.clamp(progress, 0, 1));
        graphics.fill(RenderType.guiOverlay(), -131, 0, -131 + BAR_WIDTH, 10, withAlpha(MenuLook.STRONG, contentAlpha));
        graphics.fill(RenderType.guiOverlay(), -130, 1, 130, 9, withAlpha(MenuLook.FIELD, contentAlpha));
        graphics.fill(RenderType.guiOverlay(), -130, 1, -130 + filled, 9, withAlpha(MenuLook.ACCENT, contentAlpha));
        String key = mods ? "cosmiocraft.loading.mods" : "cosmiocraft.loading.resources";
        int percent = Math.round(Mth.clamp(progress, 0, 1) * 100);
        int soft = withAlpha(MenuLook.TEXT_SOFT, contentAlpha);
        Font font = minecraft.font;
        if (fontLoaded(font) && I18n.exists(key) && I18n.exists(NOTE)) {
            graphics.drawString(font, Component.translatable(key, percent), -131, 17, soft, false);
            int y = NOTE_TOP;
            for (FormattedCharSequence line : font.split(Component.translatable(NOTE), BAR_WIDTH)) {
                graphics.drawString(font, line, -131, y, soft, false);
                y += LINE_HEIGHT;
            }
        } else if (EarlyText.ready()) {
            String line = EarlyText.text(key, percent);
            if (line != null) {
                EarlyText.draw(graphics, line, -131, 17, soft);
            }
            String note = EarlyText.text(NOTE);
            if (note != null) {
                int y = NOTE_TOP;
                for (String noteLine : EarlyText.lines(note, BAR_WIDTH)) {
                    EarlyText.draw(graphics, noteLine, -131, y, soft);
                    y += LINE_HEIGHT;
                }
            }
        }
        ring(graphics, 131 - RING_SIZE, 16, contentAlpha);
        graphics.pose().popPose();
    }

    /**
     * A ring of eight squares at the end of the line, where a lit square goes round with two fading behind it. It moves
     * with every frame the game draws, so a still ring means the game is busy with one long step.
     */
    private static void ring(GuiGraphics graphics, int x, int y, float alpha) {
        int lit = (int) (Util.getMillis() / RING_STEP_MS % RING.length);
        for (int i = 0; i < RING.length; i++) {
            int behind = Math.floorMod(lit - i, RING.length);
            int color = switch (behind) {
                case 0 -> withAlpha(MenuLook.ACCENT, alpha);
                case 1 -> withAlpha(MenuLook.ACCENT, alpha * 0.6F);
                case 2 -> withAlpha(MenuLook.ACCENT, alpha * 0.3F);
                default -> withAlpha(MenuLook.STRONG, alpha);
            };
            int left = x + RING[i][0];
            int top = y + RING[i][1];
            graphics.fill(RenderType.guiOverlay(), left, top, left + RING_SQUARE, top + RING_SQUARE, color);
        }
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
