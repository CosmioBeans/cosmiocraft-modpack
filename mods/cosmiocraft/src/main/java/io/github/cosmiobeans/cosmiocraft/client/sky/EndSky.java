package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.Util;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.material.FogType;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.slf4j.Logger;

/**
 * The End's sky ({@link EndDust}), drawn after the sky the game or ATMOSPHERICS (2.6.5) draws there: clouds of dust
 * that drift along their band, and one far galaxy that stands still, so it tells the way. The End has no stars.
 *
 * <p>A shader pack draws an End sky of its own in place of the game's; that one stays as the pack made it.
 */
public final class EndSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Game ticks in which the dust drifts once around its band: an hour of the clock. */
    private static final double DRIFT_TICKS = 72000;
    private static VertexBuffer dust;
    private static VertexBuffer galaxy;
    private static boolean shaders;
    private static long shadersAskedAt;

    private EndSky() {
    }

    /** Called after the sky of a frame, with the matrices it was drawn with. */
    public static void after(ClientLevel level, float partialTick, Camera camera, Matrix4f view, Matrix4f projection) {
        if (level.dimension() != Level.END || camera.getFluidInCamera() != FogType.NONE || blind(camera)
                || shaders()) {
            return;
        }
        if (dust == null) {
            float[] dustQuads = EndDust.dust();
            float[] galaxyQuads = EndDust.galaxy();
            dust = StarSky.buffer(dustQuads, VertexBuffer.Usage.STATIC);
            galaxy = StarSky.buffer(galaxyQuads, VertexBuffer.Usage.STATIC);
            LOGGER.info("The End's sky has dust and a far galaxy: {} and {} squares",
                    dustQuads.length / (4 * EndDust.CORNER), galaxyQuads.length / (4 * EndDust.CORNER));
        }
        float[] before = RenderSystem.getShaderColor().clone();
        PoseStack pose = new PoseStack();
        pose.mulPose(view);
        Matrix4f still = new Matrix4f(pose.last().pose());
        double drift = (level.getGameTime() % (long) DRIFT_TICKS + partialTick) / DRIFT_TICKS * Math.PI * 2;
        pose.mulPose(new Quaternionf().rotationAxis((float) drift, (float) EndDust.POLE[0], (float) EndDust.POLE[1],
                (float) EndDust.POLE[2]));
        RenderSystem.depthMask(false);
        RenderSystem.disableCull();
        FogRenderer.setupNoFog();
        RenderSystem.enableBlend();
        RenderSystem.blendFuncSeparate(GlStateManager.SourceFactor.SRC_ALPHA,
                GlStateManager.DestFactor.ONE_MINUS_SRC_ALPHA, GlStateManager.SourceFactor.ONE,
                GlStateManager.DestFactor.ZERO);
        RenderSystem.setShaderColor(1, 1, 1, 1);
        dust.bind();
        dust.drawWithShader(pose.last().pose(), projection, GameRenderer.getPositionColorShader());
        // The galaxy's light is added to what is behind it.
        RenderSystem.blendFuncSeparate(GlStateManager.SourceFactor.SRC_ALPHA, GlStateManager.DestFactor.ONE,
                GlStateManager.SourceFactor.ONE, GlStateManager.DestFactor.ZERO);
        galaxy.bind();
        galaxy.drawWithShader(still, projection, GameRenderer.getPositionColorShader());
        VertexBuffer.unbind();
        RenderSystem.disableBlend();
        RenderSystem.defaultBlendFunc();
        RenderSystem.enableCull();
        RenderSystem.depthMask(true);
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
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
