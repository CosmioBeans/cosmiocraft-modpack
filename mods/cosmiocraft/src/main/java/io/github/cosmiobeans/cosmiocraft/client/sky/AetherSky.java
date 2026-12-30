package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The night of the Aether (1.5.10), drawn where its own sky draws the game's stars: the pack's star map, a violet
 * haze and an aurora ({@link Aurora}). The Aether floats above the clouds, so the map is seen through thin air: the
 * Milky Way has more of its light than over the Overworld, the stars have more than in space, and they twinkle less.
 * The stars come out with the light the game gives its own for the time of day, as the Aether's did; the Milky Way,
 * the haze and the aurora wait for the sky to be dark ({@link StarSky#dark}). The Aether's sky keeps its colors,
 * its sun and its moon. None of this shows before the Aether has a night.
 */
public final class AetherSky extends WorldSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** How still the stars are, from 0 on the Overworld's ground to 1 in space. */
    private static final float STILL = 0.6F;
    /** The stars' light against their light in space: faint stars come out, the brightest can't gain. */
    private static final float STARS = 1.3F;
    /** The Milky Way's light against its light in space. */
    private static final float MILKY_WAY = 0.7F;
    private VertexBuffer haze;
    private final MovingLight curtains = new MovingLight();
    private float[] quads;

    AetherSky() {
        super("aether", ShaderPatches.HOME, () -> ClientSettings.AETHER_SKY.get(), "aether:the_aether");
    }

    /**
     * In place of the stars in the Aether's sky.
     *
     * @param turned the sky as it has turned with the time of day, for the stars
     * @param still  the sky as it stands over the land, for the haze and the aurora
     */
    void night(Matrix4f turned, Matrix4f still, Matrix4f projection, ClientLevel level,
            float partialTick) {
        float clear = 1 - level.getRainLevel(partialTick);
        float light = StarSky.night(level, partialTick, clear);
        if (light <= 0) {
            return;
        }
        float dark = StarSky.dark(level.getTimeOfDay(partialTick)) * clear;
        if (haze == null) {
            haze = StarSky.buffer(Aurora.haze(), VertexBuffer.Usage.STATIC);
            quads = new float[Aurora.length()];
            LOGGER.info("The star map is drawn in place of the Aether's stars, with a haze and an aurora of {} columns",
                    quads.length / (2 * 4 * Aurora.CORNER));
        }
        double seconds = MovingLight.seconds(level, partialTick);
        float[] before = RenderSystem.getShaderColor().clone();
        Runnable draw = () -> {
            StarSky.air(turned, projection, new float[] {1, 1, 1, 1}, StarSky.seconds(level, partialTick),
                    light * STARS, dark * MILKY_WAY, STILL);
            if (dark > 0) {
                RenderSystem.setShaderColor(1, 1, 1, dark);
                haze.bind();
                haze.drawWithShader(still, projection, GameRenderer.getPositionColorShader());
                Aurora.curtains(seconds, quads);
                curtains.draw(quads, still, projection, dark);
            }
        };
        if (Extras.iris()) {
            // A shader pack draws it as it draws the stars: in their colors, over its own sky.
            ShaderStage.stars(draw);
        } else {
            draw.run();
        }
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
    }
}
