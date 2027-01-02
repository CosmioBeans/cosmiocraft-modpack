package io.github.cosmiobeans.cosmiocraft.client.guide;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;

/**
 * The Guide's colors and grounds: a face of the pack's block, the night sky under a rim of grass, as the game's other
 * windows have it ({@code client.look.NightLook}) and the quest book.
 */
final class GuideLook {
    static final int OUTLINE = 0xFF04070E;
    static final int FIELD = 0xFF0A1226;
    static final int SLOT = 0xFF0C1630;
    static final int SLOT_EDGE = 0xFF070C1A;
    static final int LIST = 0x9E070C1A;
    static final int CHOSEN = 0xFF1D3465;
    static final int OVER = 0x661D3465;
    static final int LINE = 0xFF2A477F;
    static final int TITLE = 0xFFF0E9DA;
    static final int TITLE_SHADE = 0xFF4A4230;
    static final int TEXT = 0xFFC9D4F2;
    static final int DIM = 0xFF8FA5D6;
    static final int KEY_IN_TEXT = 0xFF56D690;
    static final int GREEN = 0xFF3FCB7E;
    static final int GREEN_OVER = 0xFF56D690;
    static final int GREEN_EDGE = 0xFF1F7A49;
    static final int INK = 0xFF0C1A11;
    static final int BUTTON_OVER = 0xFF2A477F;
    static final int BUTTON_EDGE = 0xFF142347;
    private static final int[] GRASS = {0xFF1F7A49, 0xFF2A9A5C, 0xFF3FCB7E, 0xFF2A9A5C, 0xFF3FCB7E, 0xFF56D690};
    /** The ground behind the quests, and the same without its stars. */
    private static final ResourceLocation SKY = ground("quest_book/sky");
    private static final ResourceLocation NIGHT = ground("guide/night");
    private static final int SIZE = 256;

    private GuideLook() {
    }

    private static ResourceLocation ground(String name) {
        return ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "textures/gui/" + name + ".png");
    }

    /** The night, with stars in its top {@code starry} units. Both move up by {@code up} with what stands on them. */
    static void night(GuiGraphics graphics, int left, int top, int right, int bottom, int starry, int up) {
        int stars = Math.clamp(top + starry - up, top, bottom);
        if (stars > top) {
            graphics.blit(SKY, left, top, 0F, up, right - left, stars - top, SIZE, SIZE);
        }
        if (bottom > stars) {
            graphics.blit(NIGHT, left, stars, 0F, stars - top + up, right - left, bottom - stars, SIZE, SIZE);
        }
    }

    /**
     * The rim of grass along a window's top: every blade one unit wide, its height by its place alone. All of it goes to
     * the graphics card at once: one blade at a time took longer than everything else in the window.
     */
    @SuppressWarnings("deprecation")
    static void grass(GuiGraphics graphics, int left, int top, int right) {
        graphics.drawManaged(() -> blades(graphics, left, top, right));
    }

    private static void blades(GuiGraphics graphics, int left, int top, int right) {
        for (int x = left; x < right; x++) {
            int place = (x - left) * 0x2C1B3C6D;
            place ^= place >>> 15;
            int high = 1 + Math.floorMod(place * 0x297A2D39 >>> 7, 4) + ((place & 15) == 0 ? 1 : 0);
            for (int y = 0; y < high; y++) {
                int shade = y == 0 ? 4 + (place >>> 3 & 1) : Math.floorMod(place >>> 2 * y, 4);
                graphics.fill(x, top + y, x + 1, top + y + 1, GRASS[shade]);
            }
        }
    }

    /** A slot, 18 units wide and high, with what lies in it. */
    static void slot(GuiGraphics graphics, int x, int y, ItemStack stack, boolean lit) {
        ground(graphics, x, y, lit);
        if (!stack.isEmpty()) {
            graphics.renderItem(stack, x + 1, y + 1);
            graphics.renderItemDecorations(net.minecraft.client.Minecraft.getInstance().font, stack, x + 1, y + 1);
        }
    }

    static void ground(GuiGraphics graphics, int x, int y, boolean lit) {
        graphics.fill(x, y, x + 18, y + 18, lit ? TITLE : SLOT_EDGE);
        if (!lit) {
            graphics.fill(x + 1, y + 17, x + 18, y + 18, LINE);
            graphics.fill(x + 17, y + 1, x + 18, y + 18, LINE);
        }
        graphics.fill(x + 1, y + 1, x + 17, y + 17, SLOT);
    }

    /** A key as it looks on a keyboard, {@code wide} by {@code high}, without its name. */
    static void key(GuiGraphics graphics, int x, int y, int wide, int high, int edge) {
        graphics.fill(x + 1, y, x + wide - 1, y + high, OUTLINE);
        graphics.fill(x, y + 1, x + wide, y + high - 1, OUTLINE);
        graphics.fill(x + 1, y + 1, x + wide - 1, y + high - 1, BUTTON_EDGE);
        graphics.fill(x + 1, y + 1, x + wide - 1, y + high - edge, CHOSEN);
        graphics.fill(x + 1, y + 1, x + wide - 1, y + 2, LINE);
    }
}
