package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.logging.LogUtils;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.neoforged.fml.ModList;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * Northstar's share of the Overworld's sky: the planets at night, and the dark sky with its stars during a flight.
 * Northstar (0.6.6) adds both inside the game's own sky drawing, which ATMOSPHERICS (2.6.5) replaces. In a flight
 * ATMOSPHERICS steps aside ({@link OwnSkies}); on the ground the planets are drawn after its sky.
 */
public final class NorthstarSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static MethodHandle blend;
    private static MethodHandle planetsAndStars;
    private static boolean looked;

    private NorthstarSky() {
    }

    /** True above the Overworld's air, where Northstar darkens the sky. */
    static boolean inFlight() {
        return aboveAir() > 0;
    }

    /** How much of the Overworld's air is below the player: 0 up to where it thins, 1 where it ends. */
    static float aboveAir() {
        find();
        if (blend == null) {
            return 0;
        }
        try {
            return Mth.clamp((float) blend.invokeExact(), 0, 1);
        } catch (Throwable e) {
            giveUp(e);
            return 0;
        }
    }

    /** Draws the planets over the Overworld's sky; called after the sky, with the matrices it was drawn with. */
    public static void afterSky(ClientLevel level, float partialTick, Camera camera, Matrix4f view, Matrix4f projection) {
        if (level.dimension() != Level.OVERWORLD || !ModList.get().isLoaded("atmospherics") || inFlight()
                || planetsAndStars == null) {
            return;
        }
        PoseStack pose = new PoseStack();
        pose.mulPose(view);
        try {
            planetsAndStars.invokeExact(level, partialTick, pose, camera, projection, (Runnable) FogRenderer::setupNoFog);
        } catch (Throwable e) {
            giveUp(e);
        }
    }

    private static void find() {
        if (looked) {
            return;
        }
        looked = true;
        if (!ModList.get().isLoaded("northstar")) {
            return;
        }
        try {
            MethodHandles.Lookup lookup = MethodHandles.publicLookup();
            ClassLoader loader = NorthstarSky.class.getClassLoader();
            blend = lookup.findStatic(Class.forName("com.lightning.northstar.NorthstarClient", true, loader),
                    "getAtmosphereBlend", MethodType.methodType(float.class));
            planetsAndStars = lookup.findStatic(
                    Class.forName("com.lightning.northstar.client.renderer.effect.SpaceEffects", true, loader),
                    "renderPlanetsAndStars", MethodType.methodType(void.class, ClientLevel.class, float.class,
                            PoseStack.class, Camera.class, Matrix4f.class, Runnable.class));
        } catch (ReflectiveOperationException | LinkageError e) {
            LOGGER.warn("Northstar has no sky drawing this mod knows; its planets stay out of the Overworld's sky", e);
        }
    }

    private static void giveUp(Throwable e) {
        blend = null;
        planetsAndStars = null;
        LOGGER.warn("Northstar's sky drawing failed; its planets stay out of the Overworld's sky", e);
    }
}
