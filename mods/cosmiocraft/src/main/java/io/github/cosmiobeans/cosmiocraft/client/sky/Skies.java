package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.vertex.PoseStack;
import io.github.cosmiobeans.cosmiocraft.integration.Extras;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.Util;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.material.FogType;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.joml.Matrix4f;

/**
 * Every sky the pack draws, and the places in the game and in other mods where one is drawn. A new world's sky is a
 * class ({@link WorldSky}) and a line in {@link #ALL}: the hooks come here and reach the sky of the world in view, if
 * its switch is on. A world that the shader packs don't know is in {@code planet_shaders.json} as well, under the name
 * its sky gives ({@link WorldSky#shaderWorld}).
 */
public final class Skies {
    static final OverworldSky OVERWORLD = new OverworldSky();
    static final SpaceSky SPACE = new SpaceSky();
    static final MarsSky MARS = new MarsSky();
    static final VenusSky VENUS = new VenusSky();
    static final AetherSky AETHER = new AetherSky();
    static final EndSky END = new EndSky();
    static final List<WorldSky> ALL = List.of(OVERWORLD, SPACE, MARS, VENUS, AETHER, END);
    private static final Map<ResourceLocation, WorldSky> BY_WORLD = byWorld();
    /** Northstar's layers of stars that a sky has been asked for in this frame. */
    private static int layers;
    /** ATMOSPHERICS has drawn the Overworld's stars in this frame, its own or the map. */
    private static boolean atmosphericsStars;
    /** The switches a shader pack's programs were made with; -1 outside a world. */
    private static int shaderSwitches = -1;
    private static boolean shaders;
    private static long shadersAskedAt;

    private Skies() {
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(ClientTickEvent.Post.class, event -> tick());
    }

    private static Map<ResourceLocation, WorldSky> byWorld() {
        Map<ResourceLocation, WorldSky> skies = new HashMap<>();
        for (WorldSky sky : ALL) {
            for (ResourceLocation world : sky.worlds()) {
                if (skies.put(world, sky) != null) {
                    throw new IllegalStateException(world + " has two skies");
                }
            }
        }
        return Map.copyOf(skies);
    }

    /** The sky of a world with its switch on or off; null where the pack draws none. */
    static WorldSky in(Level level) {
        return BY_WORLD.get(level.dimension().location());
    }

    /** The sky of a world, if its switch is on. */
    private static WorldSky drawn(Level level) {
        WorldSky sky = in(level);
        return sky != null && sky.on() ? sky : null;
    }

    /** Whether the pack draws the sky of a world now. */
    static boolean draws(String world) {
        ResourceLocation id = ResourceLocation.tryParse(world);
        WorldSky sky = id == null ? null : BY_WORLD.get(id);
        return sky != null && sky.on();
    }

    /**
     * Before the sky of a frame is drawn.
     *
     * @param view the way the camera looks, so the sky as it stands over the land
     */
    public static void newSky(Matrix4f view) {
        atmosphericsStars = false;
        OVERWORLD.view(view);
    }

    /** The sky's color in a world, from the one the game has worked out. */
    public static Vec3 color(ClientLevel level, Vec3 color) {
        WorldSky sky = drawn(level);
        return sky == null ? color : sky.color(color);
    }

    /**
     * Before Northstar draws the stars and the bodies of a sky.
     *
     * @param fog sets the sky's fog again
     */
    public static void beforeBodies(ClientLevel level, float partialTick, PoseStack pose, Camera camera,
            Matrix4f projection, Runnable fog) {
        WorldSky sky = drawn(level);
        if (sky != null && inView(camera)) {
            sky.beforeBodies(level, partialTick, pose, camera, projection, fog);
        }
    }

    /** Before Northstar draws its three layers of stars. */
    public static void beforeStars() {
        layers = 0;
    }

    /** In place of each of Northstar's three layers of stars. False where Northstar's own stay. */
    public static boolean stars(Matrix4f pose, Matrix4f projection) {
        ClientLevel level = Minecraft.getInstance().level;
        if (level == null) {
            return false;
        }
        WorldSky sky = drawn(level);
        if (sky != null && sky.stars(level, pose, projection, layers++ == 0)) {
            return true;
        }
        // Northstar draws its stars over the Overworld's ground too, after ATMOSPHERICS: those are left out.
        return atmosphericsStars;
    }

    /**
     * In place of the stars ATMOSPHERICS draws in a sky. False where its own stay, which is with the Overworld's
     * switch off.
     */
    public static boolean atmosphericsStars(Matrix4f pose, Matrix4f projection, ClientLevel level, float partialTick,
            float clear) {
        if (in(level) != OVERWORLD) {
            return false;
        }
        atmosphericsStars = true;
        if (!OVERWORLD.on()) {
            return false;
        }
        OVERWORLD.throughAir(pose, projection, level, partialTick, clear);
        return true;
    }

    /**
     * In place of the stars the Aether draws in its night. False where they stay, which is with the Aether's switch
     * off.
     *
     * @param turned the sky as it has turned with the time of day
     * @param still  the sky as it stands over the land
     */
    public static boolean aetherStars(Matrix4f turned, Matrix4f still, Matrix4f projection, ClientLevel level,
            float partialTick) {
        if (!AETHER.on()) {
            return false;
        }
        AETHER.night(turned, still, projection, level, partialTick);
        return true;
    }

    /** After the sky of a frame, with the matrices it was drawn with. */
    public static void after(ClientLevel level, float partialTick, Camera camera, Matrix4f view, Matrix4f projection) {
        NorthstarSky.afterSky(level, partialTick, camera, view, projection);
        WorldSky sky = drawn(level);
        if (sky != null && inView(camera)) {
            sky.after(level, partialTick, camera, view, projection);
        }
    }

    /** The sun's width in a world against its width from Earth. */
    static double sunWidth(Level level) {
        WorldSky sky = in(level);
        return sky == null ? 1 : sky.sunWidth(level.dimension().location());
    }

    /** True where the sun has a corona in place of the light around it. */
    static boolean corona(Level level) {
        WorldSky sky = in(level);
        return sky != null && sky.corona(level.dimension().location());
    }

    /** True where nothing of the sun shows. */
    public static boolean sunHidden(Level level) {
        WorldSky sky = in(level);
        return sky != null && sky.sunHidden();
    }

    /** Whether a shader pack is on. Iris is asked once a second. */
    static boolean shaderPack() {
        long now = Util.getMillis();
        if (now - shadersAskedAt > 1000) {
            shadersAskedAt = now;
            shaders = Boolean.TRUE.equals(Extras.shadersOn());
        }
        return shaders;
    }

    /** Under water or lava, and with blindness or darkness, the game hides the sky. */
    private static boolean inView(Camera camera) {
        return camera.getFluidInCamera() == FogType.NONE && !(camera.getEntity() instanceof LivingEntity living
                && (living.hasEffect(MobEffects.BLINDNESS) || living.hasEffect(MobEffects.DARKNESS)));
    }

    /**
     * Once a game tick. Where a shader pack leaves out its own stars for the pack's ({@link ShaderPatches#HOME}) or
     * has room for the End's dust ({@link ShaderPatches#END}), its programs were made for the switch as it stood, so
     * a change of one has Iris make them again.
     */
    private static void tick() {
        OVERWORLD.tick(Minecraft.getInstance());
        if (Minecraft.getInstance().level != null) {
            WorldSky sky = drawn(Minecraft.getInstance().level);
            if (sky != null) {
                BlownDust.tick(Minecraft.getInstance(), sky);
            }
        }
        if (Minecraft.getInstance().level == null) {
            shaderSwitches = -1;
            return;
        }
        int now = 0;
        for (int at = 0; at < ALL.size(); at++) {
            WorldSky sky = ALL.get(at);
            boolean known = ShaderPatches.HOME.equals(sky.shaderWorld()) || ShaderPatches.END.equals(sky.shaderWorld());
            if (known && sky.on()) {
                now |= 1 << at;
            }
        }
        if (now == shaderSwitches) {
            return;
        }
        boolean changed = shaderSwitches >= 0;
        shaderSwitches = now;
        if (changed && Boolean.TRUE.equals(Extras.shadersOn())) {
            PlanetShaders.again();
        }
    }
}
