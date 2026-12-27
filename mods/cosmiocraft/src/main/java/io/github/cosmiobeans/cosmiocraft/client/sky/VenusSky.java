package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.platform.GlStateManager;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.Tesselator;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.blaze3d.vertex.VertexFormat;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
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
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The sky of Venus ({@link VenusAir}). Northstar (0.6.6) draws nothing there: the sun, the planets and the stars are
 * hidden, so the whole sky is the one flat yellow of its fog. Here the underside of the cloud deck is drawn over that
 * color: cells that drift and roll, a pale patch where the sun stands, and lightning, which the game's option
 * "Hide Lightning Flashes" leaves out.
 *
 * <p>A shader pack draws the air itself, from the same color of the game; the deck is then drawn as a part of the
 * stars, over the pack's sky.
 */
public final class VenusSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final ResourceLocation VENUS = ResourceLocation.fromNamespaceAndPath("northstar", "venus");
    /** The red of Northstar's fog on Venus by day; the fog's red against it tells the light of the air. */
    private static final float DAY_RED = 0.975F;
    /** The times in a second that the deck is worked out anew; between them only the wind moves it. */
    private static final double ROLLS = 3;
    private static VertexBuffer deck;
    private static VertexBuffer lightning;
    private static float[] quads;
    private static float[] lit;
    /** What the deck in the buffer was worked out for: its moment, the wind's whole cells and the air's light. */
    private static long rolled = Long.MIN_VALUE;
    private static long[] drifted = {Long.MIN_VALUE, Long.MIN_VALUE};
    private static float lightThen;

    private VenusSky() {
    }

    public static boolean here(Level level) {
        return level.dimension().location().equals(VENUS);
    }

    /**
     * Before Northstar draws what is left of a sky: on Venus the cloud deck. A rocket's climb out of the air, where
     * Northstar darkens the fog to space, leaves the deck below.
     *
     * @param fog sets the sky's fog again
     */
    public static void before(ClientLevel level, float partialTick, PoseStack pose, Camera camera, Matrix4f projection,
            Runnable fog) {
        if (!here(level) || camera.getFluidInCamera() != FogType.NONE || blind(camera)) {
            return;
        }
        float below = 1 - NorthstarSky.aboveAir();
        if (below <= 0) {
            return;
        }
        if (deck == null) {
            deck = new VertexBuffer(VertexBuffer.Usage.DYNAMIC);
            lightning = new VertexBuffer(VertexBuffer.Usage.DYNAMIC);
            quads = new float[VenusAir.length()];
            lit = new float[VenusAir.lightningLength()];
            LOGGER.info("Venus has a cloud deck for its sky: up to {} cells, a patch for the sun and lightning",
                    quads.length / (4 * VenusAir.CORNER));
        }
        float[] before = RenderSystem.getShaderColor().clone();
        float light = Mth.clamp(RenderSystem.getShaderFogColor()[0] / DAY_RED, 0.05F, 1);
        // The sun's place in the sky as it stands over the land: up at noon, west at sunset.
        float turn = level.getTimeOfDay(partialTick) * Mth.TWO_PI;
        double[] sun = {-Mth.sin(turn), Mth.cos(turn), 0};
        // The deck's time runs through a day of the clock, so its steps stay fine.
        double seconds = (level.getGameTime() % 1_728_000 + partialTick) / 20.0;
        long[] whole = VenusAir.drifted(seconds);
        long roll = (long) Math.floor(seconds * ROLLS);
        boolean anew = roll != rolled || whole[0] != drifted[0] || whole[1] != drifted[1]
                || Math.abs(light - lightThen) > 0.02F;
        int cells = anew ? VenusAir.deck(seconds, sun, light, quads) : 0;
        if (anew) {
            rolled = roll;
            drifted = whole;
            lightThen = light;
        }
        // The game's own option for its lightning, under Accessibility, counts for this lightning too.
        boolean hidden = Minecraft.getInstance().options.hideLightningFlash().get();
        int flashes = hidden ? 0 : VenusAir.lightning(seconds, level.getRainLevel(partialTick), lit);
        // The sheet where the wind has taken it since its last whole cell.
        double[] drift = VenusAir.drift(seconds);
        pose.pushPose();
        pose.translate(drift[0], 0, drift[1]);
        Matrix4f still = new Matrix4f(pose.last().pose());
        pose.popPose();
        RenderSystem.depthMask(false);
        RenderSystem.disableCull();
        FogRenderer.setupNoFog();
        Runnable draw = () -> {
            RenderSystem.enableBlend();
            RenderSystem.blendFuncSeparate(GlStateManager.SourceFactor.SRC_ALPHA,
                    GlStateManager.DestFactor.ONE_MINUS_SRC_ALPHA, GlStateManager.SourceFactor.ONE,
                    GlStateManager.DestFactor.ZERO);
            RenderSystem.setShaderColor(1, 1, 1, below);
            deck.bind();
            if (anew) {
                deck.upload(mesh(quads, cells));
            }
            deck.drawWithShader(still, projection, GameRenderer.getPositionColorShader());
            if (flashes > 0) {
                lightning.bind();
                lightning.upload(mesh(lit, flashes));
                lightning.drawWithShader(still, projection, GameRenderer.getPositionColorShader());
            }
            VertexBuffer.unbind();
        };
        if (Extras.iris()) {
            // A shader pack draws it as it draws the stars: in its colors, over its own sky.
            ShaderStage.stars(draw);
        } else {
            draw.run();
        }
        RenderSystem.disableBlend();
        RenderSystem.defaultBlendFunc();
        RenderSystem.enableCull();
        RenderSystem.depthMask(true);
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
        fog.run();
    }

    private static MeshData mesh(float[] quads, int length) {
        BufferBuilder builder = Tesselator.getInstance().begin(VertexFormat.Mode.QUADS,
                DefaultVertexFormat.POSITION_COLOR);
        for (int at = 0; at < length; at += VenusAir.CORNER) {
            builder.addVertex(quads[at], quads[at + 1], quads[at + 2])
                    .setColor(quads[at + 3], quads[at + 4], quads[at + 5], quads[at + 6]);
        }
        return builder.buildOrThrow();
    }

    /** With blindness or darkness the game hides the sky. */
    private static boolean blind(Camera camera) {
        return camera.getEntity() instanceof LivingEntity living
                && (living.hasEffect(MobEffects.BLINDNESS) || living.hasEffect(MobEffects.DARKNESS));
    }
}
