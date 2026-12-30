package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.VertexBuffer;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.ClientSettings;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.FogRenderer;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.level.levelgen.Heightmap;
import org.joml.Matrix4f;
import org.slf4j.Logger;

/**
 * The Overworld's night: the pack's star map ({@link StarSky}) in place of the stars of two other mods.
 *
 * <p>Where ATMOSPHERICS (2.6.5) draws its stars: the map is seen through air there, so the Milky Way is fainter and
 * the stars twinkle, in groups that each cover the whole sky. Northstar (0.6.6) draws stars over the Overworld too,
 * after ATMOSPHERICS; those are left out ({@link Skies#stars}).
 *
 * <p>Two things come to its nights, told from the number of the day ({@link Nights}), so every player of a server has
 * them at the same time: an aurora in the north over cold land ({@link Aurora}, the Aether's), and a meteor shower
 * ({@link Meteors}), which a line in the chat names. Both are gone in rain, and in a flight. Some shader packs draw an
 * aurora over snow themselves; with those the mod draws none ({@link PlanetShaders#aurora}).
 *
 * <p>In a rocket's flight, where ATMOSPHERICS steps aside ({@link OwnSkies}), the map takes the place of Northstar's
 * stars: the higher the rocket, the less air it is seen through.
 */
public final class OverworldSky extends WorldSky {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Through air at midnight: the share of their light in space that the stars keep, and the Milky Way's. */
    private static final float AIR_STARS = 0.9F;
    private static final float AIR_MILKY_WAY = 0.4F;
    /** The aurora's light against the Aether's, and the ticks it takes to come and go at the edge of the cold land. */
    private static final float AURORA = 0.85F;
    private static final float COLD_TICKS = 160;
    private final MovingLight curtains = new MovingLight();
    private final MovingLight shower = new MovingLight();
    private final float[] auroraQuads = new float[Aurora.length()];
    private final float[] showerQuads = new float[Meteors.length()];
    /** The way the camera looks in this frame, without the turn of the stars. */
    private final Matrix4f still = new Matrix4f();
    /** How much of the land here is cold: 0 or 1, and between them for a while after a border. */
    private float cold;
    private boolean inOverworld;
    /** The night whose shower was named in the chat. */
    private long namedNight = Long.MIN_VALUE;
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
        long night = Nights.of(level.getDayTime());
        float dark = StarSky.dark(level.getTimeOfDay(partialTick)) * clear;
        float aurora = AURORA * cold * dark * Nights.aurora(night);
        FogRenderer.setupNoFog();
        Runnable draw = () -> {
            StarSky.air(pose, projection, color, StarSky.seconds(level, partialTick), AIR_STARS, AIR_MILKY_WAY, 0);
            double seconds = MovingLight.seconds(level, partialTick);
            if (aurora > 0 && (!Skies.shaderPack() || PlanetShaders.aurora())) {
                Aurora.curtains(seconds, auroraQuads);
                curtains.draw(auroraQuads, still, projection, aurora);
            }
            if (Nights.shower(night)) {
                Meteors.quads(seconds, showerQuads);
                shower.draw(showerQuads, still, projection, light);
            }
        };
        if (Extras.iris()) {
            ShaderStage.stars(draw);
        } else {
            draw.run();
        }
        VertexBuffer.unbind();
        RenderSystem.setShaderColor(before[0], before[1], before[2], before[3]);
    }

    /** The way the camera looks in the frame that begins. */
    void view(Matrix4f view) {
        still.set(view);
    }

    /** Once a game tick: whether the land is cold here, and the chat's line as a night with a shower begins. */
    void tick(Minecraft minecraft) {
        ClientLevel level = minecraft.level;
        if (level == null || minecraft.player == null || !on() || !worlds().contains(level.dimension().location())) {
            inOverworld = false;
            if (level == null) {
                // The next world has nights of its own.
                namedNight = Long.MIN_VALUE;
            }
            return;
        }
        BlockPos here = minecraft.player.blockPosition();
        // Up in the air every land is cold: what counts is the ground.
        BlockPos ground = level.getHeightmapPos(Heightmap.Types.MOTION_BLOCKING, here);
        float now = level.getBiome(ground).value().coldEnoughToSnow(ground) ? 1 : 0;
        cold = inOverworld ? Mth.approach(cold, now, 1 / COLD_TICKS) : now;
        inOverworld = true;
        long night = Nights.of(level.getDayTime());
        if (night != namedNight && Nights.shower(night) && StarSky.night(level, 1, 1 - level.getRainLevel(1)) > 0.5F) {
            namedNight = night;
            minecraft.gui.getChat().addMessage(
                    Component.translatable("cosmiocraft.sky.shower").withStyle(ChatFormatting.GRAY));
        }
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
