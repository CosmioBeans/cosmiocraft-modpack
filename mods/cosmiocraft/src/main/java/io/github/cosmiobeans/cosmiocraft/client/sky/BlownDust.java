package io.github.cosmiobeans.cosmiocraft.client.sky;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.ParticleStatus;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.ParticleRenderType;
import net.minecraft.client.particle.TextureSheetParticle;
import net.minecraft.client.renderer.texture.AbstractTexture;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/**
 * What the wind carries through the air of a world that has air and nothing in it: dust that drifts over the ground of
 * Mars, and ash that sinks from the clouds of Venus. Northstar gives neither world any on the surface. The specks are
 * around the player, only under the open sky and never under a roof, glass included. The wind turns slowly and is the
 * same for every player of a world. A speck belongs to its world's sky and comes with its switch ({@link Skies}); the
 * game's Particles setting thins them out, and at Minimal there are none.
 */
final class BlownDust {
    /** A plain white square: the game's own specks are a dot in the middle of an empty picture. */
    private static final ResourceLocation SPECK = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "speck");
    /** How far from the player the specks appear, to the sides and up and down. */
    private static final int WIDE = 18;
    private static final int HIGH = 9;
    /** Seconds in which the wind turns once around. */
    private static final double TURN = 900;

    /**
     * One world's specks.
     *
     * @param light, dark the colors between which each speck has its own
     * @param each        how many appear in a tick
     * @param wind        the way the wind carries them in a tick, in blocks
     * @param sink        the way they sink in a tick
     * @param size        half the width of the largest, in blocks
     */
    record Kind(int light, int dark, float each, double wind, double sink, float size) {
    }

    private static final Map<WorldSky, Kind> KINDS = Map.of(
            Skies.MARS, new Kind(0xE2AE78, 0xA8683E, 9.0F, 0.11, 0.006, 0.038F),
            Skies.VENUS, new Kind(0xD8CDB4, 0x6E665A, 7.0F, 0.022, 0.028, 0.042F));

    private BlownDust() {
    }

    /** Once a game tick, with the sky of the world the player is in. */
    static void tick(Minecraft minecraft, WorldSky sky) {
        Kind kind = KINDS.get(sky);
        ClientLevel level = minecraft.level;
        if (kind == null || level == null || minecraft.player == null || minecraft.isPaused()) {
            return;
        }
        float share = share(minecraft.options.particles().get());
        AbstractTexture atlas = minecraft.getTextureManager().getTexture(TextureAtlas.LOCATION_PARTICLES);
        if (share <= 0 || !(atlas instanceof TextureAtlas sprites)) {
            return;
        }
        RandomSource random = level.random;
        float wanted = kind.each * share;
        int count = (int) wanted + (random.nextFloat() < wanted - (int) wanted ? 1 : 0);
        Vec3 around = minecraft.player.getEyePosition();
        Vec3 wind = wind(level.getGameTime() / 20.0).scale(kind.wind);
        for (int n = 0; n < count; n++) {
            double x = around.x + (random.nextDouble() * 2 - 1) * WIDE;
            double y = around.y + (random.nextDouble() * 2 - 1) * HIGH;
            double z = around.z + (random.nextDouble() * 2 - 1) * WIDE;
            if (open(level, x, y, z)) {
                minecraft.particleEngine.add(new Speck(level, x, y, z, wind, kind, sprites.getSprite(SPECK)));
            }
        }
    }

    static float share(ParticleStatus status) {
        return switch (status) {
            case ALL -> 1;
            case DECREASED -> 0.4F;
            case MINIMAL -> 0;
        };
    }

    /** The way the wind blows at a time in seconds: level, of length one, turning slowly. */
    static Vec3 wind(double seconds) {
        double turn = 2 * Math.PI * (seconds % TURN) / TURN;
        return new Vec3(Math.cos(turn), 0, Math.sin(turn));
    }

    private static boolean open(ClientLevel level, double x, double y, double z) {
        return y > level.getHeight(Heightmap.Types.MOTION_BLOCKING, Mth.floor(x), Mth.floor(z));
    }

    /** One speck: it comes in and goes out softly, sways a little, and ends where it meets a block or a roof. */
    private static final class Speck extends TextureSheetParticle {
        private static final float STRONGEST = 0.85F;
        private final double sway;
        private final double blownX;
        private final double blownZ;
        private final double sink;

        Speck(ClientLevel level, double x, double y, double z, Vec3 wind, Kind kind, TextureAtlasSprite sprite) {
            super(level, x, y, z);
            setSprite(sprite);
            float between = random.nextFloat();
            setColor(Mth.lerp(between, kind.light >> 16 & 255, kind.dark >> 16 & 255) / 255,
                    Mth.lerp(between, kind.light >> 8 & 255, kind.dark >> 8 & 255) / 255,
                    Mth.lerp(between, kind.light & 255, kind.dark & 255) / 255);
            quadSize = kind.size * (0.4F + 0.6F * random.nextFloat());
            lifetime = 60 + random.nextInt(80);
            hasPhysics = false;
            double speed = 0.6 + 0.8 * random.nextDouble();
            blownX = wind.x * speed;
            blownZ = wind.z * speed;
            sink = kind.sink * (0.6 + 0.8 * random.nextDouble());
            sway = random.nextDouble() * Math.PI * 2;
            alpha = 0;
        }

        @Override
        public void tick() {
            xo = x;
            yo = y;
            zo = z;
            if (age++ >= lifetime || age % 8 == 0 && !(open(level, x, y, z)
                    && level.getBlockState(BlockPos.containing(x, y, z)).isAir())) {
                remove();
                return;
            }
            double swing = sway + age * 0.09;
            setPos(x + blownX + 0.006 * Math.cos(swing), y - sink + 0.008 * Math.sin(swing * 1.3),
                    z + blownZ + 0.006 * Math.sin(swing));
            alpha = STRONGEST * Math.min(1, Math.min(age, lifetime - age) / 15F);
        }

        @Override
        public ParticleRenderType getRenderType() {
            return ParticleRenderType.PARTICLE_SHEET_TRANSLUCENT;
        }
    }
}
