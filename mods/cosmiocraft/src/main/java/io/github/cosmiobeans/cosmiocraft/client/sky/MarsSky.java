package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.BufferUploader;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.logging.LogUtils;
import com.mojang.math.Axis;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.Util;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.material.FogType;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The sky of Mars ({@link MarsAir}). Northstar (0.6.6) draws no sky there, only its stars, the sun, the planets and
 * the moons over the fog's color, so the whole sky is one flat cream. Before those are drawn, the sky gets its
 * colors here, butterscotch at the top and the fog's color at the horizon, and a blue glow around a low sun; in
 * place of Northstar's stars the pack's star map shows, dimmed by the dust.
 *
 * <p>A shader pack draws the sky itself, from the same two colors of the game (the {@code air} changes in
 * {@code planet_shaders.json}), so only the glow is drawn then, as a part of the stars.
 */
public final class MarsSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final ResourceLocation MARS = ResourceLocation.fromNamespaceAndPath("northstar", "mars");
    private static final float[] SKY = MarsAir.sky();
    private static VertexBuffer glow;
    private static boolean shaders;
    private static long shadersAskedAt;
    private static boolean told;

    private MarsSky() {
    }

    public static boolean here(Level level) {
        return level.dimension().location().equals(MARS);
    }

    /** The sky's color: on Mars the one Northstar gives its biomes turned to butterscotch, elsewhere as it is. */
    public static Vec3 skyColor(Level level, Vec3 color) {
        if (!here(level)) {
            return color;
        }
        double[] tinted = MarsAir.tint(color.x, color.y, color.z);
        return new Vec3(tinted[0], tinted[1], tinted[2]);
    }

    /**
     * Before Northstar draws the stars and the bodies of a sky: on Mars the sky itself and the glow of a low sun.
     * A dust storm, which is the weather there, takes both into the fog's color, and so does a rocket's climb out
     * of the air, where Northstar darkens that color to space.
     *
     * @param fog sets the sky's fog again
     */
    public static void before(ClientLevel level, float partialTick, PoseStack pose, Camera camera, Matrix4f projection,
            Runnable fog) {
        if (!here(level) || camera.getFluidInCamera() != FogType.NONE || blind(camera)) {
            return;
        }
        float clear = (1 - level.getRainLevel(partialTick)) * (1 - NorthstarSky.aboveAir());
        float timeOfDay = level.getTimeOfDay(partialTick);
        float light = MarsAir.glow(Mth.cos(timeOfDay * Mth.TWO_PI)) * clear;
        boolean pack = shaders();
        if (pack && light <= 0) {
            return;
        }
        if (!told) {
            told = true;
            LOGGER.info("Mars has a sky of its own colors, a glow around a low sun and the star map for its stars");
        }
        float[] before = RenderSystem.getShaderColor().clone();
        float[] horizon = RenderSystem.getShaderFogColor().clone();
        RenderSystem.depthMask(false);
        RenderSystem.disableCull();
        FogRenderer.setupNoFog();
        if (!pack) {
            RenderSystem.disableBlend();
            RenderSystem.setShaderColor(1, 1, 1, 1);
            RenderSystem.setShader(GameRenderer::getPositionColorShader);
            BufferUploader.drawWithShader(sky(pose.last().pose(), level.getSkyColor(camera.getPosition(), partialTick),
                    horizon, clear));
        }
        if (light > 0) {
            if (glow == null) {
                glow = StarSky.buffer(MarsAir.glow(), VertexBuffer.Usage.STATIC);
            }
            // The sky as it has turned with the time of day: the sun stands straight up in it.
            pose.pushPose();
            pose.mulPose(Axis.YP.rotationDegrees(-90));
            pose.mulPose(Axis.XP.rotationDegrees(timeOfDay * 360));
            Matrix4f turned = new Matrix4f(pose.last().pose());
            pose.popPose();
            Runnable draw = () -> {
                RenderSystem.enableBlend();
                RenderSystem.blendFuncSeparate(GlStateManager.SourceFactor.SRC_ALPHA,
                        GlStateManager.DestFactor.ONE_MINUS_SRC_ALPHA, GlStateManager.SourceFactor.ONE,
                        GlStateManager.DestFactor.ZERO);
                RenderSystem.setShaderColor(1, 1, 1, light);
                glow.bind();
                glow.drawWithShader(turned, projection, GameRenderer.getPositionColorShader());
                VertexBuffer.unbind();
            };
            if (Extras.iris()) {
                // A shader pack draws it as it draws the stars: in its colors, over its own sky.
                ShaderStage.stars(draw);
            } else {
                draw.run();
            }
        }
        RenderSystem.disableBlend();
        RenderSystem.defaultBlendFunc();
        RenderSystem.enableCull();
        RenderSystem.depthMask(true);
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
        fog.run();
    }

    /**
     * In place of Northstar's stars on Mars: the map through the dust. The stars come out with the light the game
     * gives its own for the time of day, the Milky Way once the sky is dark, and a dust storm hides both. In a
     * rocket's flight the dust and the air are left below, and the map gains all of its light.
     */
    static void stars(Matrix4f pose, Matrix4f projection, ClientLevel level) {
        float partialTick = Minecraft.getInstance().getTimer().getGameTimeDeltaPartialTick(false);
        float clear = 1 - level.getRainLevel(partialTick);
        float above = NorthstarSky.aboveAir();
        float night = Mth.lerp(above, StarSky.night(level, partialTick, clear), 1);
        if (night <= 0) {
            return;
        }
        float dark = Mth.lerp(above, StarSky.dark(level.getTimeOfDay(partialTick)) * clear, 1);
        float[] before = RenderSystem.getShaderColor().clone();
        StarSky.air(pose, projection, new float[] {1, 1, 1, 1}, StarSky.seconds(level, partialTick),
                night * Mth.lerp(above, MarsAir.STARS, 1), dark * Mth.lerp(above, MarsAir.MILKY_WAY, 1),
                Mth.lerp(above, MarsAir.STILL, 1));
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
    }

    /** The sky's squares for a frame: each corner between the horizon's color and the sky's. */
    private static MeshData sky(Matrix4f pose, Vec3 top, float[] horizon, float clear) {
        BufferBuilder builder = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS,
                DefaultVertexFormat.POSITION_COLOR);
        for (int at = 0; at < SKY.length; at += MarsAir.SKY_CORNER) {
            float share = SKY[at + 3] * clear;
            builder.addVertex(pose, SKY[at], SKY[at + 1], SKY[at + 2]).setColor(
                    Mth.lerp(share, horizon[0], (float) top.x), Mth.lerp(share, horizon[1], (float) top.y),
                    Mth.lerp(share, horizon[2], (float) top.z), 1);
        }
        return builder.buildOrThrow();
    }

    /** With blindness or darkness the game hides the sky. */
    private static boolean blind(Camera camera) {
        return camera.getEntity() instanceof LivingEntity living
                && (living.hasEffect(MobEffects.BLINDNESS) || living.hasEffect(MobEffects.DARKNESS));
    }

    /** Whether a shader pack is on. Iris is asked once a second. */
    private static boolean shaders() {
        long now = Util.getMillis();
        if (now - shadersAskedAt > 1000) {
            shadersAskedAt = now;
            shaders = Boolean.TRUE.equals(Extras.shadersOn());
        }
        return shaders;
    }
}
