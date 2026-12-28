package io.github.cosmiobeans.cosmiocraft.client.sky;

import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import java.util.Map;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.resources.ResourceLocation;
import org.joml.Matrix4f;

/**
 * The sky of Northstar's worlds without air, which are the Moon, Mercury and the orbits: the pack's star map
 * ({@link StarSky}) in place of Northstar's (0.6.6) three layers of white stars. Northstar keeps the rest of the
 * work, so the map turns with the time of day, has the brightness that Northstar gives its stars, and is drawn in the
 * step of the frame that a shader pack knows as the stars.
 *
 * <p>These worlds have no weather either ({@link OwnSkies#airless}), with the switch on or off.
 */
public final class SpaceSky extends WorldSky {
    private static final Sun AS_FROM_EARTH = new Sun(1, false);
    /** Each world without air, with its sun. */
    private static final Map<String, Sun> WORLDS = Map.of("northstar:moon", AS_FROM_EARTH,
            "northstar:earth_orbit", AS_FROM_EARTH, "northstar:mercury", new Sun(2.6, true),
            "northstar:mercury_orbit", new Sun(2.6, true), "northstar:venus_orbit", new Sun(1.4, false),
            "northstar:mars_orbit", new Sun(MarsAir.SUN_WIDTH, false));

    /**
     * @param width  the sun's width against its width from Earth
     * @param corona whether it has a corona in place of the light around it
     */
    private record Sun(double width, boolean corona) {
    }

    SpaceSky() {
        super("space", ShaderPatches.SPACE, () -> ClientSettings.SPACE_SKY.get(),
                WORLDS.keySet().toArray(String[]::new));
    }

    @Override
    boolean stars(ClientLevel level, Matrix4f pose, Matrix4f projection, boolean first) {
        if (first) {
            StarSky.space(pose, projection);
        }
        return true;
    }

    @Override
    double sunWidth(ResourceLocation world) {
        return WORLDS.getOrDefault(world.toString(), AS_FROM_EARTH).width();
    }

    @Override
    boolean corona(ResourceLocation world) {
        return WORLDS.getOrDefault(world.toString(), AS_FROM_EARTH).corona();
    }
}
