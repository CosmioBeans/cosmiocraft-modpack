package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.util.Mth;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The night of the Aether (1.5.10), drawn where its own sky draws the game's stars: the pack's star map, a violet
 * haze and an aurora ({@link Aurora}). The Aether floats above the clouds, so the map is seen through thin air: the
 * Milky Way has more of its light than over the Overworld, the stars have more than in space, and they twinkle less.
 * The stars come out with the light the game gives its own for the time of day, as the Aether's did; the Milky Way,
 * the haze and the aurora wait for the sky to be dark. The Aether's sky keeps its colors, its sun and its moon. None
 * of this shows before the Aether has a night.
 */
public final class AetherSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** How still the stars are, from 0 on the Overworld's ground to 1 in space. */
    private static final float STILL = 0.6F;
    /** The stars' light against their light in space: faint stars come out, the brightest can't gain. */
    private static final float STARS = 1.3F;
    /** The Milky Way's light against its light in space. */
    private static final float MILKY_WAY = 0.7F;
    private static VertexBuffer haze;
    private static VertexBuffer curtains;
    private static float[] quads;

    private AetherSky() {
    }

    /**
     * In place of the stars in the Aether's sky.
     *
     * @param turned the sky as it has turned with the time of day, for the stars
     * @param still  the sky as it stands over the land, for the haze and the aurora
     */
    public static void night(Matrix4f turned, Matrix4f still, Matrix4f projection, ClientLevel level,
            float partialTick) {
        float clear = 1 - level.getRainLevel(partialTick);
        float light = StarSky.night(level, partialTick, clear);
        if (light <= 0) {
            return;
        }
        float dark = dark(level.getTimeOfDay(partialTick)) * clear;
        if (haze == null) {
            haze = StarSky.buffer(Aurora.haze(), VertexBuffer.Usage.STATIC);
            curtains = new VertexBuffer(VertexBuffer.Usage.DYNAMIC);
            quads = new float[Aurora.length()];
            LOGGER.info("The star map is drawn in place of the Aether's stars, with a haze and an aurora of {} columns",
                    quads.length / (2 * 4 * Aurora.CORNER));
        }
        // The aurora's time runs through a day of the clock, so its steps stay fine.
        double seconds = (level.getGameTime() % 1_728_000 + partialTick) / 20.0;
        float[] before = RenderSystem.getShaderColor().clone();
        Runnable draw = () -> {
            StarSky.air(turned, projection, new float[] {1, 1, 1, 1}, StarSky.seconds(level, partialTick),
                    light * STARS, dark * MILKY_WAY, STILL);
            if (dark > 0) {
                RenderSystem.setShaderColor(1, 1, 1, dark);
                haze.bind();
                haze.drawWithShader(still, projection, GameRenderer.getPositionColorShader());
                Aurora.curtains(seconds, quads);
                MeshData mesh = mesh(quads);
                curtains.bind();
                curtains.upload(mesh);
                curtains.drawWithShader(still, projection, GameRenderer.getPositionColorShader());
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

    /**
     * How dark the Aether's sky is at a time of day, from 0 to 1: nothing until its color, which the Aether fades
     * out with the sun's height, has lost half of its light, which is at sunset, and all once the color is gone.
     */
    static float dark(float timeOfDay) {
        float color = Mth.clamp(Mth.cos(timeOfDay * Mth.TWO_PI) * 2 + 0.5F, 0, 1);
        float dark = Mth.clamp((0.5F - color) / 0.5F, 0, 1);
        return dark * dark;
    }

    private static MeshData mesh(float[] quads) {
        BufferBuilder builder = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS,
                DefaultVertexFormat.POSITION_COLOR);
        for (int at = 0; at < quads.length; at += Aurora.CORNER) {
            builder.addVertex(quads[at], quads[at + 1], quads[at + 2])
                    .setColor(quads[at + 3], quads[at + 4], quads[at + 5], quads[at + 6]);
        }
        return builder.buildOrThrow();
    }
}
