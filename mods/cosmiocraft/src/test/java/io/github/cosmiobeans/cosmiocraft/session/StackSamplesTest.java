package io.github.cosmiobeans.cosmiocraft.session;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * Naming a mod from the stacks sampled during a freeze: the mod near the top, the mod that added a method with a
 * mixin, not a mod at the bottom of every stack, and the driver and the window.
 */
class StackSamplesTest {
    private static final Set<String> MODS = Set.of("distanthorizons", "quark", "iris");

    private static StackTraceElement in(String module, String type, String method) {
        return new StackTraceElement("TRANSFORMER", module, "1", type, method, null, 10);
    }

    private static StackTraceElement[] stack(StackTraceElement... top) {
        List<StackTraceElement> all = new ArrayList<>(List.of(top));
        for (int i = 0; i < 20; i++) {
            all.add(in("minecraft", "net.minecraft.client.Minecraft", "run" + i));
        }
        all.add(in("iris", "net.irisshaders.iris.Launch", "main"));
        return all.toArray(StackTraceElement[]::new);
    }

    @Test
    void namesTheModNearTheTop() {
        StackSamples samples = new StackSamples(MODS::contains);
        for (int i = 0; i < 3; i++) {
            samples.add(stack(in(null, "java.util.HashMap", "get"), in("distanthorizons", "com.seibel.Renderer", "upload")));
        }
        samples.add(stack(in("minecraft", "net.minecraft.client.Minecraft", "tick")));
        StackSamples.Result result = samples.result();
        assertEquals("distanthorizons", result.mod());
        assertEquals("com.seibel.Renderer.upload", result.at());
        assertEquals("java.util.HashMap.get:10", result.stack().getFirst());
        assertEquals(4, result.samples());
    }

    @Test
    void namesTheModThatAddedAMethodWithMixin() {
        StackSamples samples = new StackSamples(MODS::contains);
        samples.add(stack(in("minecraft", "net.minecraft.client.gui.Gui", "handler$zza000$quark$draw")));
        assertEquals("quark", samples.result().mod());
    }

    @Test
    void aModAtTheBottomOfEveryStackIsNotNamed() {
        StackSamples samples = new StackSamples(MODS::contains);
        samples.add(stack(in("minecraft", "net.minecraft.client.Minecraft", "tick")));
        assertNull(samples.result().mod());
        assertFalse(samples.result().driver());
    }

    @Test
    void tellsTheDriverAndTheWindow() {
        StackSamples driver = new StackSamples(MODS::contains);
        driver.add(stack(in("org.lwjgl.system", "org.lwjgl.system.JNI", "callV"), in("org.lwjgl.opengl", "org.lwjgl.opengl.GL20C", "glLinkProgram"),
                in("minecraft", "com.mojang.blaze3d.platform.GlStateManager", "glLinkProgram")));
        assertTrue(driver.result().driver());
        assertEquals("com.mojang.blaze3d.platform.GlStateManager.glLinkProgram", driver.result().at());
        StackSamples window = new StackSamples(MODS::contains);
        window.add(stack(in("org.lwjgl.system", "org.lwjgl.system.JNI", "invokeV"),
                in("org.lwjgl.glfw", "org.lwjgl.glfw.GLFW", "glfwPollEvents")));
        assertTrue(window.result().window());
        assertEquals(StackSamples.Result.NONE, new StackSamples(MODS::contains).result());
    }
}
