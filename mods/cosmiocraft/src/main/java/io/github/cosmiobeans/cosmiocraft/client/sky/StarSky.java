package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * Draws the pack's star map ({@link StarMap}) in place of the stars of two other mods.
 *
 * <p>Where Northstar (0.6.6) draws its stars on its worlds without air, which are the Moon, Mercury and the orbits:
 * Northstar keeps the rest of the work, so the map turns with the time of day, has the brightness that Northstar gives
 * its stars, and is drawn in the step of the frame that a shader pack knows as the stars.
 *
 * <p>Where ATMOSPHERICS (2.6.5) draws its stars over the Overworld: the map is seen through air there, so the Milky
 * Way is fainter and the stars twinkle, in groups that each cover the whole sky. Northstar draws stars over the
 * Overworld too, after ATMOSPHERICS; those are left out, and in a rocket's flight, where ATMOSPHERICS steps aside,
 * the map takes their place: the higher the rocket, the less air it is seen through.
 *
 * <p>The Aether's night shows the map through its own thin air ({@link AetherSky}), and the night of Mars through
 * its dust ({@link MarsSky}), in place of Northstar's stars there too.
 */
public final class StarSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** The groups of stars that twinkle apart from each other. */
    private static final int GROUPS = 12;
    /** Through air at midnight: the share of their light in space that the stars keep, and the Milky Way's. */
    private static final float AIR_STARS = 0.9F;
    private static final float AIR_MILKY_WAY = 0.4F;
    private static VertexBuffer map;
    private static VertexBuffer milkyWay;
    private static VertexBuffer[] groups;
    private static int drawn;
    private static boolean throughAir;
    private static boolean told;

    private StarSky() {
    }

    /** Before the sky of a frame is drawn. */
    public static void newSky() {
        throughAir = false;
    }

    /** Before Northstar draws its three layers of stars. */
    public static void begin() {
        drawn = 0;
    }

    /**
     * In place of each of Northstar's three layers: the first draws the map, the others nothing. False where
     * Northstar's own stars stay, which is on Venus.
     */
    public static boolean draw(Matrix4f pose, Matrix4f projection) {
        ClientLevel level = Minecraft.getInstance().level;
        if (level == null) {
            return false;
        }
        if (OwnSkies.airless(level)) {
            if (drawn++ == 0) {
                VertexBuffer stars = map();
                stars.bind();
                stars.drawWithShader(pose, projection, GameRenderer.getPositionColorShader());
            }
            return true;
        }
        if (MarsSky.here(level)) {
            if (drawn++ == 0) {
                MarsSky.stars(pose, projection, level);
            }
            return true;
        }
        if (level.dimension() != Level.OVERWORLD) {
            return false;
        }
        float above = NorthstarSky.aboveAir();
        if (above <= 0) {
            // On the ground the map is drawn in place of ATMOSPHERICS' stars, or not at all.
            return throughAir;
        }
        if (drawn++ == 0) {
            overworld();
            // Northstar lets its stars come out as the air ends, from none. The map is already in view where the
            // air starts to thin, with the night's light, so it goes on from that light to all of it.
            float partialTick = Minecraft.getInstance().getTimer().getGameTimeDeltaPartialTick(false);
            float night = night(level, partialTick, 1 - level.getRainLevel(partialTick));
            float[] before = RenderSystem.getShaderColor().clone();
            air(pose, projection, new float[] {1, 1, 1, Mth.lerp(above, night, 1)}, seconds(level, partialTick),
                    Mth.lerp(above, AIR_STARS, 1), Mth.lerp(above, AIR_MILKY_WAY, 1), above);
            RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
        }
        return true;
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

    /**
     * In place of the stars ATMOSPHERICS draws over the Overworld, with the light it gives them: the game's for the
     * time of day, less in rain. False where its own stars stay.
     */
    public static boolean throughAir(Matrix4f pose, Matrix4f projection, ClientLevel level, float partialTick,
            float clear) {
        if (level.dimension() != Level.OVERWORLD) {
            return false;
        }
        float light = night(level, partialTick, clear);
        if (light > 0) {
            overworld();
            float[] before = RenderSystem.getShaderColor().clone();
            float[] color = {1, 1, 1, light};
            FogRenderer.setupNoFog();
            if (Extras.iris()) {
                ShaderStage.stars(() -> air(pose, projection, color, seconds(level, partialTick), AIR_STARS,
                        AIR_MILKY_WAY, 0));
            } else {
                air(pose, projection, color, seconds(level, partialTick), AIR_STARS, AIR_MILKY_WAY, 0);
            }
            VertexBuffer.unbind();
            RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
        }
        throughAir = true;
        return true;
    }

    /** Says once in a game that the map took the place of the Overworld's stars. */
    private static void overworld() {
        if (!told) {
            told = true;
            LOGGER.info("The star map is drawn in place of the Overworld's stars: {} groups of stars that twinkle",
                    GROUPS);
        }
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
