package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.List;
import java.util.Optional;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/**
 * The pause menu's section of the place: the dimension and its biome as its first line, in the Overworld the sky as
 * a picture as wide as the section ({@link SkyScene}), and as its last line the world's time of day with its day
 * and, on the right, how long until the night or the day. The weather and the moon are in the picture, and their
 * words are named under the mouse.
 */
final class SkyPanel implements Instrument {
    private static final int WIDTH = 160;
    private static final int GAP = 2;

    private final MenuLine place;
    private final Optional<SkyScene> scene;
    private final MenuLine clock;
    private final MenuLine turn;
    private final List<Component> sky;

    /**
     * @param clock the time of day and the day
     * @param turn how long until the night or the day; an empty line where the place has no such turn
     * @param sky what the picture shows in words, a line each
     */
    SkyPanel(MenuLine place, Optional<SkyScene> scene, MenuLine clock, MenuLine turn, List<Component> sky) {
        this.place = place;
        this.scene = scene;
        this.clock = clock;
        this.turn = turn;
        this.sky = sky;
    }

    @Override
    public int width(Font font) {
        int both = clock.width(font) + (turn.isEmpty() ? 0 : MenuLine.FACT_GAP + turn.width(font));
        return Math.max(scene.isPresent() ? WIDTH : 0, Math.max(place.width(font), both));
    }

    @Override
    public int height(Font font) {
        int line = font.lineHeight + 2;
        return line + GAP + (scene.isPresent() ? SkyScene.HEIGHT + GAP : 0) + line;
    }

    @Override
    public List<Component> draw(GuiGraphics graphics, Font font, int x, int y, int width, int height, int mouseX,
            int mouseY) {
        int line = font.lineHeight + 2;
        int last = y + height - line;
        place.draw(graphics, font, x, y);
        clock.draw(graphics, font, x, last);
        // In a section too narrow for both, the time of day stays.
        if (clock.width(font) + MenuLine.FACT_GAP + turn.width(font) <= width) {
            turn.draw(graphics, font, x + width - turn.width(font), last);
        }
        if (scene.isEmpty()) {
            return List.of();
        }
        int sceneTop = y + line + GAP;
        int sceneBottom = last - GAP;
        scene.get().draw(graphics, font, x, sceneTop, width, sceneBottom - sceneTop);
        return mouseX >= x && mouseX < x + width && mouseY >= sceneTop && mouseY < sceneBottom ? sky : List.of();
    }
}
