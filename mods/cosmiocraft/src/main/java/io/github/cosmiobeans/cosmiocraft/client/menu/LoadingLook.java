package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.DynamicTexture;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.util.Mth;
import org.slf4j.Logger;

/**
 * The pack's loading screen, which the game shows while it loads its mods and whenever it reloads its resources: the
 * cube and the pack's name, a green bar, and a line with what loads and how far it got, on the menus' dark ground. The
 * line shows once the game's own font and texts have loaded, which happens late in the first load. The name is loaded
 * once, straight from the resources, so a reload of the textures doesn't take it away while it shows.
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
        Font font = minecraft.font;
        if (fontLoaded(font) && I18n.exists(key)) {
            int percent = Math.round(Mth.clamp(progress, 0, 1) * 100);
            graphics.drawString(font, Component.translatable(key, percent), -131, 17,
                    withAlpha(MenuLook.TEXT_SOFT, contentAlpha), false);
        }
        graphics.pose().popPose();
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
