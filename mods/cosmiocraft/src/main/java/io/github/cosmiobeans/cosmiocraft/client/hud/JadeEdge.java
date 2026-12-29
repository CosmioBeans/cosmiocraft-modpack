package io.github.cosmiobeans.cosmiocraft.client.hud;

import net.minecraft.client.renderer.Rect2i;
import snownee.jade.api.IWailaClientRegistration;
import snownee.jade.api.IWailaPlugin;
import snownee.jade.api.WailaPlugin;

/**
 * Jade's tooltip for the block or creature looked at keeps the HUD's margin from the window's edges. Jade puts it
 * against the top edge as it comes, and wherever a player's settings of Jade say; before each drawing Jade tells of
 * the place, and here the place is moved inside the margin. A frame with round corners, Jade's own look, is drawn
 * around that place, so the place stands its width further in. Jade finds the class by its mark and loads it only
 * when Jade is there.
 */
@WailaPlugin
public final class JadeEdge implements IWailaPlugin {
    /** The width of the lines Jade draws outside the place for a frame with round corners, in the tooltip's pixels. */
    private static final int ROUND_FRAME = 1;

    @Override
    public void registerClient(IWailaClientRegistration registration) {
        registration.addBeforeRenderCallback((root, place, graphics, accessor) -> {
            int margin = HudPlaces.margin();
            if (margin > 0) {
                Rect2i box = place.rect;
                int frame = root.getStyle().hasRoundCorner() ? (int) Math.ceil(ROUND_FRAME * place.scale) : 0;
                int width = Math.round(box.getWidth() * place.scale);
                int height = Math.round(box.getHeight() * place.scale);
                box.setX(HudPlace.inside(box.getX(), width, frame, graphics.guiWidth(), margin));
                box.setY(HudPlace.inside(box.getY(), height, frame, graphics.guiHeight(), margin));
            }
            // Jade draws the tooltip itself.
            return false;
        });
    }
}
