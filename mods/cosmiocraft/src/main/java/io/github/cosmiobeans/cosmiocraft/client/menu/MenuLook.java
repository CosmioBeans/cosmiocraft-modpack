package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.systems.RenderSystem;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.music.MusicPlayer;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;

/**
 * The colors and pictures the pack's menus share, and the band across the bottom of the main menu and the pause menu.
 * Measures are in the menus' own units ({@link MenuSpace}).
 */
final class MenuLook {
    // The app's own colors, from GROUND to INK and CELL_HOVER: tools/test-tools.py fails when one differs from its
    // name in app/src/renderer/design/tokens.css, which the dashboard is made from too.
    static final int GROUND = 0xFF171614;
    static final int SIDE = 0xFF1D1B18;
    static final int FIELD = 0xFF121110;
    static final int LINE = 0xFF33302A;
    static final int STRONG = 0xFF45413A;
    static final int TEXT = 0xFFEEE8DC;
    static final int TEXT_SOFT = 0xFFB9B2A3;
    static final int TEXT_DIM = 0xFF948D7F;
    static final int ACCENT = 0xFF3FCB7E;
    static final int ACCENT_HOVER = 0xFF55D68E;
    static final int ACCENT_EDGE = 0xFF24834F;
    static final int INK = 0xFF0C1A11;
    /** A state that wants a look, and one that is bad: a meter that fills, a server of another version or offline. */
    static final int AMBER = 0xFFFFC15E;
    static final int RED = 0xFFE2574C;
    static final int CELL_HOVER = 0xFF35312B;

    /**
     * The pack's name in its own letters, without the block: 1064 by 176 pixels, drawn 133 by 22 units, twice the
     * pixels most windows need, smoothed down. tools/draw-brand.py draws it, and the other pictures of the block and
     * the name.
     */
    static final ResourceLocation BRAND = texture("brand.png");
    static final int BRAND_WIDTH = 133;
    static final int BRAND_HEIGHT = 22;
    static final int BRAND_PIXELS_WIDE = 1064;
    static final int BRAND_PIXELS_HIGH = 176;
    /** The Moon base, 3840 by 1080 pixels. */
    static final ResourceLocation MOON = texture("moon.png");
    private static final int MOON_WIDTH = 3840;
    private static final int MOON_HEIGHT = 1080;

    /** Height of the band, its top line included. */
    static final int BAND = 56;
    /** Top of a button in the band, from the bottom of the window. */
    static final int ROW_TOP = 39;
    static final int ROW_HEIGHT = 22;
    /** The green button of a band: the room beside its label, its height, and the gap to the buttons after it. */
    static final int GO_PADDING = 15;
    static final int GO_HEIGHT = 24;
    static final int GO_GAP = 12;
    /** From the band's top up to a line of text above it, and from the window's side to that line. */
    static final int TEXT_ABOVE_BAND = 13;
    static final int TEXT_SIDE = 6;

    private MenuLook() {
    }

    private static ResourceLocation texture(String name) {
        return ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "textures/menu/" + name);
    }

    /** The band across the bottom, {@code width} by {@code height} units being the whole window. */
    static void band(GuiGraphics graphics, int width, int height) {
        graphics.fill(0, height - BAND, width, height - BAND + 1, LINE);
        graphics.fill(0, height - BAND + 1, width, height, SIDE);
    }

    /** The top of a line of text above the band, over the {@code rows} lines already there. */
    static int lineTop(Font font, int height, int rows) {
        return height - BAND - TEXT_ABOVE_BAND - rows * (font.lineHeight + 2);
    }

    /**
     * The song that plays now, as a line above the band on the left, over the {@code rows} lines of text already
     * there. Draws nothing while no music plays. Returns the line's width.
     */
    static int music(GuiGraphics graphics, Font font, int height, int rows) {
        Optional<MenuWords> line = MusicPlayer.song().map(MenuLook::song);
        line.ifPresent(parts -> parts.draw(graphics, font, TEXT_SIDE, lineTop(font, height, rows) - 1));
        return line.map(parts -> parts.width(font)).orElse(0);
    }

    /** A song as a line of words: the title, and the artist where the song has one. */
    static MenuWords song(MusicPlayer.Song song) {
        MenuWords line = new MenuWords().strong(Component.literal(song.title()));
        return song.artist().isEmpty() ? line : line.soft(Component.literal(song.artist()));
    }

    /** A picture with transparent parts, {@code pixelsWide} by {@code pixelsHigh}, drawn {@code width} by {@code height}. */
    static void picture(GuiGraphics graphics, ResourceLocation picture, int x, int y, int width, int height, int pixelsWide,
            int pixelsHigh) {
        RenderSystem.enableBlend();
        graphics.blit(picture, x, y, width, height, 0, 0, pixelsWide, pixelsHigh, pixelsWide, pixelsHigh);
        RenderSystem.disableBlend();
    }

    /** The Moon base, filling the window and cut evenly at the sides or at the top and bottom. */
    static void moon(GuiGraphics graphics) {
        Window window = Minecraft.getInstance().getWindow();
        int width = window.getWidth();
        int height = window.getHeight();
        double scale = Math.max((double) width / MOON_WIDTH, (double) height / MOON_HEIGHT);
        int drawnWidth = (int) Math.ceil(MOON_WIDTH * scale);
        int drawnHeight = (int) Math.ceil(MOON_HEIGHT * scale);
        float pixel = (float) (1 / window.getGuiScale());
        graphics.pose().pushPose();
        graphics.pose().scale(pixel, pixel, 1);
        graphics.blit(MOON, (width - drawnWidth) / 2, (height - drawnHeight) / 2, drawnWidth, drawnHeight, 0, 0,
                MOON_WIDTH, MOON_HEIGHT, MOON_WIDTH, MOON_HEIGHT);
        graphics.pose().popPose();
    }
}
