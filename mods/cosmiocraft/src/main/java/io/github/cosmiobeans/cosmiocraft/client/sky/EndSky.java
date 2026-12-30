package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.client.renderer.GameRenderer;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.slf4j.Logger;

/**
 * The End's sky ({@link EndDust}), drawn after the sky the game or ATMOSPHERICS (2.6.5) draws there: clouds of dust
 * that drift along their band, and one far galaxy that stands still, so it tells the way. The End has no stars.
 *
 * <p>A shader pack draws an End sky of its own in place of the game's. The packs with a rich one keep it as it is; one
 * marked {@code end} in {@code planet_shaders.json} gets the dust and the galaxy in it, named as the stars.
 */
public final class EndSky extends WorldSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Game ticks in which the dust drifts once around its band: an hour of the clock. */
    private static final double DRIFT_TICKS = 72000;
    private VertexBuffer dust;
    private VertexBuffer galaxy;

    EndSky() {
        super("end", ShaderPatches.END, () -> ClientSettings.END_SKY.get(), "minecraft:the_end");
    }

    @Override
    void after(ClientLevel level, float partialTick, Camera camera, Matrix4f view, Matrix4f projection) {
        if (!Skies.shaderPack()) {
            draw(level, partialTick, view, projection);
        } else if (PlanetShaders.end()) {
            ShaderStage.stars(() -> draw(level, partialTick, view, projection));
        }
    }

    private void draw(ClientLevel level, float partialTick, Matrix4f view, Matrix4f projection) {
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
}
