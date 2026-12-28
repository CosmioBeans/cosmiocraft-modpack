package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.util.Mth;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The Overworld's night: the pack's star map ({@link StarSky}) in place of the stars of two other mods.
 *
 * <p>Where ATMOSPHERICS (2.6.5) draws its stars: the map is seen through air there, so the Milky Way is fainter and
 * the stars twinkle, in groups that each cover the whole sky. Northstar (0.6.6) draws stars over the Overworld too,
 * after ATMOSPHERICS; those are left out ({@link Skies#stars}).
 *
 * <p>In a rocket's flight, where ATMOSPHERICS steps aside ({@link OwnSkies}), the map takes the place of Northstar's
 * stars: the higher the rocket, the less air it is seen through.
 */
public final class OverworldSky extends WorldSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Through air at midnight: the share of their light in space that the stars keep, and the Milky Way's. */
    private static final float AIR_STARS = 0.9F;
    private static final float AIR_MILKY_WAY = 0.4F;
    private boolean told;

    OverworldSky() {
        super("overworld", ShaderPatches.HOME, () -> ClientSettings.OVERWORLD_SKY.get(), "minecraft:overworld");
    }

    /**
     * In place of the stars ATMOSPHERICS draws, with the light it gives them: the game's for the time of day, less in
     * rain.
     */
    void throughAir(Matrix4f pose, Matrix4f projection, ClientLevel level, float partialTick, float clear) {
        float light = StarSky.night(level, partialTick, clear);
        if (light <= 0) {
            return;
        }
        tell();
        float[] before = RenderSystem.getShaderColor().clone();
        float[] color = {1, 1, 1, light};
        FogRenderer.setupNoFog();
        if (Extras.iris()) {
            ShaderStage.stars(() -> StarSky.air(pose, projection, color, StarSky.seconds(level, partialTick),
                    AIR_STARS, AIR_MILKY_WAY, 0));
        } else {
            StarSky.air(pose, projection, color, StarSky.seconds(level, partialTick), AIR_STARS, AIR_MILKY_WAY, 0);
        }
        VertexBuffer.unbind();
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
    }

    /** In a flight the map in place of Northstar's stars; on the ground ATMOSPHERICS' place has it. */
    @Override
    boolean stars(ClientLevel level, Matrix4f pose, Matrix4f projection, boolean first) {
        float above = NorthstarSky.aboveAir();
        if (above <= 0) {
            return false;
        }
        if (first) {
            tell();
            // Northstar lets its stars come out as the air ends, from none. The map is already in view where the
            // air starts to thin, with the night's light, so it goes on from that light to all of it.
            float partialTick = Minecraft.getInstance().getTimer().getGameTimeDeltaPartialTick(false);
            float night = StarSky.night(level, partialTick, 1 - level.getRainLevel(partialTick));
            float[] before = RenderSystem.getShaderColor().clone();
            StarSky.air(pose, projection, new float[] {1, 1, 1, Mth.lerp(above, night, 1)},
                    StarSky.seconds(level, partialTick), Mth.lerp(above, AIR_STARS, 1),
                    Mth.lerp(above, AIR_MILKY_WAY, 1), above);
            RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
        }
        return true;
    }

    /** Says once in a game that the map took the place of the Overworld's stars. */
    private void tell() {
        if (!told) {
            told = true;
            LOGGER.info("The star map is drawn in place of the Overworld's stars: {} groups of stars that twinkle",
                    StarSky.GROUPS);
        }
    }
}
