package io.github.cosmiobeans.cosmiocraft.client;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.logging.LogUtils;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import net.minecraft.client.Camera;
import net.minecraft.client.renderer.FogRenderer;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * Keeps the game's own fog off where Distant Horizons turns it off. Distant Horizons draws its far terrain with its own
 * fog and pushes the game's fog out of sight at the end of the fog setup; a mod that sets the fog distances after it
 * (ATMOSPHERICS sets them per biome) brings the game's fog back, and the nearby chunks then sit under a haze that ends
 * in a wall where Distant Horizons' clear terrain begins. After every fog setup this asks Distant Horizons' own check
 * ({@code MixinVanillaFogCommon_neoforge.cancelFog}: its rendering on, its "vanilla fog" setting off, the camera out of
 * water and lava, no blindness or darkness, terrain fog) and, when it says so, sets Distant Horizons' own distances
 * again. Without Distant Horizons, or with a version that lacks the check, it does nothing.
 */
public final class DistantHorizonsFog {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String CHECK_CLASS = "com.seibel.distanthorizons.common.commonMixins.MixinVanillaFogCommon_neoforge";
    /** The distances Distant Horizons' own fog mixin sets (Distant Horizons 3.4). */
    private static final float START = 4.206942E14F;
    private static final float END = 4.206942E19F;
    private static MethodHandle cancelFog;
    private static boolean looked;

    private DistantHorizonsFog() {
    }

    public static void afterFogSetup(Camera camera, FogRenderer.FogMode fogMode) {
        if (!looked) {
            looked = true;
            cancelFog = find();
        }
        if (cancelFog == null) {
            return;
        }
        try {
            if ((boolean) cancelFog.invokeExact(camera, fogMode)) {
                RenderSystem.setShaderFogStart(START);
                RenderSystem.setShaderFogEnd(END);
            }
        } catch (Throwable e) {
            cancelFog = null;
            LOGGER.warn("Distant Horizons' fog check failed; the fog distances are left to the other mods", e);
        }
    }

    private static MethodHandle find() {
        if (!ModList.get().isLoaded("distanthorizons")) {
            return null;
        }
        try {
            Class<?> check = Class.forName(CHECK_CLASS, true, DistantHorizonsFog.class.getClassLoader());
            MethodHandle handle = MethodHandles.publicLookup().findStatic(check, "cancelFog",
                    MethodType.methodType(boolean.class, Camera.class, FogRenderer.FogMode.class));
            LOGGER.info("Distant Horizons found: the game's fog stays off where it turns it off");
            return handle;
        } catch (ReflectiveOperationException | LinkageError e) {
            LOGGER.warn("Distant Horizons has no fog check this mod knows; the fog distances are left to the other mods", e);
            return null;
        }
    }
}
