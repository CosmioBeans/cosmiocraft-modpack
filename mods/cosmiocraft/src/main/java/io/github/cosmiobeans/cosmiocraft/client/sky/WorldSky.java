package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.blaze3d.vertex.PoseStack;
import java.util.Arrays;
import java.util.Set;
import java.util.function.BooleanSupplier;
import java.util.stream.Collectors;
import net.minecraft.client.Camera;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;

/**
 * A world's sky as the pack draws it. Each sky is a class of its own with a line in {@link Skies#ALL}, and takes up
 * only the places it draws in; the others do nothing. A sky has a switch on the mod's settings screen: off, none of
 * its places is called, and the world keeps the sky its own mod draws.
 *
 * <p>What a sky says about the sun counts with its switch off too: that belongs to the cubes ({@link CubeBodies}).
 */
public abstract class WorldSky {
    private final String name;
    private final String shaderWorld;
    private final BooleanSupplier on;
    private final Set<ResourceLocation> worlds;

    /**
     * @param name        the sky's name in the tests
     * @param shaderWorld what {@code planet_shaders.json} calls each of these worlds, or null for a world the shader
     *                    packs know themselves
     * @param on          the sky's switch
     * @param worlds      the worlds with this sky
     */
    WorldSky(String name, String shaderWorld, BooleanSupplier on, String... worlds) {
        this.name = name;
        this.shaderWorld = shaderWorld;
        this.on = on;
        this.worlds = Arrays.stream(worlds).map(ResourceLocation::parse).collect(Collectors.toUnmodifiableSet());
    }

    final String name() {
        return name;
    }

    final String shaderWorld() {
        return shaderWorld;
    }

    final boolean on() {
        return on.getAsBoolean();
    }

    final Set<ResourceLocation> worlds() {
        return worlds;
    }

    /** The sky's color, from the one the game has worked out; Iris hands it to a shader pack. */
    Vec3 color(Vec3 color) {
        return color;
    }

    /**
     * Before Northstar draws the stars and the bodies of a sky that is in view.
     *
     * @param fog sets the sky's fog again
     */
    void beforeBodies(ClientLevel level, float partialTick, PoseStack pose, Camera camera, Matrix4f projection,
            Runnable fog) {
    }

    /**
     * In place of each of Northstar's three layers of stars.
     *
     * @param first true for the first layer, where a sky draws its stars; for the others it draws nothing
     * @return false where Northstar's own stars stay
     */
    boolean stars(ClientLevel level, Matrix4f pose, Matrix4f projection, boolean first) {
        return false;
    }

    /** After the sky of a frame that is in view, with the matrices it was drawn with. */
    void after(ClientLevel level, float partialTick, Camera camera, Matrix4f view, Matrix4f projection) {
    }

    /** The sun's width in one of these worlds against its width from Earth. */
    double sunWidth(ResourceLocation world) {
        return 1;
    }

    /** True where the sun has a corona in place of the light around it. */
    boolean corona(ResourceLocation world) {
        return false;
    }

    /** True where nothing of the sun shows. */
    boolean sunHidden() {
        return false;
    }
}
