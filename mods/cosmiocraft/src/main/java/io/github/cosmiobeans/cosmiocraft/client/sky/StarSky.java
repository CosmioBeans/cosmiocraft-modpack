package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.logging.LogUtils;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.util.Mth;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * Draws the pack's star map ({@link StarMap}) for the skies that show it ({@link Skies}): whole, as it is seen
 * without air ({@link SpaceSky}), and through air, where the Milky Way is fainter and the stars twinkle
 * ({@link OverworldSky}, {@link AetherSky}, {@link MarsSky}).
 */
final class StarSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** The groups of stars that twinkle apart from each other. */
    static final int GROUPS = 12;
    private static VertexBuffer map;
    private static VertexBuffer milkyWay;
    private static VertexBuffer[] groups;

    private StarSky() {
    }

    /** The map without air: all of it in one drawing, with the color that is set. */
    static void space(Matrix4f pose, Matrix4f projection) {
        VertexBuffer stars = map();
        stars.bind();
        stars.drawWithShader(pose, projection, GameRenderer.getPositionColorShader());
    }

    /** The light of the stars on the ground, from 0 by day to 1 at midnight. */
    static float night(ClientLevel level, float partialTick, float clear) {
        // The game's stars have half their light at midnight.
        return Mth.clamp(2 * level.getStarBrightness(partialTick) * clear, 0, 1);
    }

    /**
     * How dark a sky is at a time of day, from 0 to 1, where the sky's color fades with the sun's height as the
     * game's does: nothing until the color has lost half of its light, which is at sunset, and all once it is gone.
     */
    static float dark(float timeOfDay) {
        float color = Mth.clamp(Mth.cos(timeOfDay * Mth.TWO_PI) * 2 + 0.5F, 0, 1);
        float dark = Mth.clamp((0.5F - color) / 0.5F, 0, 1);
        return dark * dark;
    }

    static double seconds(ClientLevel level, float partialTick) {
        // A day's worth is enough to tell the time by, and keeps the numbers small.
        return (level.getGameTime() % 24000 + partialTick) / 20.0;
    }

    /**
     * The map through air: the Milky Way, then each group of stars with its own light; the color stays as it was
     * given.
     *
     * @param starLight     the share of their light in space that the stars have
     * @param milkyWayLight the share of its light in space that the Milky Way has
     * @param still         how still the stars are, from 0 on the Overworld's ground, where they twinkle, to 1 in
     *                      space
     */
    static void air(Matrix4f pose, Matrix4f projection, float[] color, double seconds, float starLight,
            float milkyWayLight, float still) {
        if (groups == null) {
            milkyWay = buffer(StarMap.milkyWayQuads(), VertexBuffer.Usage.STATIC);
            float[][] quads = StarMap.starQuads(GROUPS);
            groups = new VertexBuffer[GROUPS];
            for (int group = 0; group < GROUPS; group++) {
                groups[group] = buffer(quads[group], VertexBuffer.Usage.STATIC);
            }
        }
        if (milkyWayLight > 0) {
            RenderSystem.setShaderColor(color[0], color[1], color[2], color[3] * milkyWayLight);
            milkyWay.bind();
            milkyWay.drawWithShader(pose, projection, GameRenderer.getPositionColorShader());
        }
        for (int group = 0; group < GROUPS; group++) {
            float twinkle = Mth.lerp(still, (float) StarMap.twinkle(group, seconds), 1);
            RenderSystem.setShaderColor(color[0], color[1], color[2], color[3] * starLight * twinkle);
            groups[group].bind();
            groups[group].drawWithShader(pose, projection, GameRenderer.getPositionColorShader());
        }
        RenderSystem.setShaderColor(color[0], color[1], color[2], color[3]);
    }

    private static VertexBuffer map() {
        if (map == null) {
            float[] quads = StarMap.quads();
            map = buffer(quads, VertexBuffer.Usage.STATIC);
            LOGGER.info("The star map is drawn in place of Northstar's stars: {} squares",
                    quads.length / (4 * StarMap.CORNER));
        }
        return map;
    }

    static VertexBuffer buffer(float[] quads, VertexBuffer.Usage usage) {
        BufferBuilder builder = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS,
                DefaultVertexFormat.POSITION_COLOR);
        for (int at = 0; at < quads.length; at += StarMap.CORNER) {
            builder.addVertex(quads[at], quads[at + 1], quads[at + 2])
                    .setColor(quads[at + 3], quads[at + 4], quads[at + 5], quads[at + 6]);
        }
        VertexBuffer buffer = new VertexBuffer(usage);
        buffer.bind();
        buffer.upload(builder.buildOrThrow());
        return buffer;
    }
}
