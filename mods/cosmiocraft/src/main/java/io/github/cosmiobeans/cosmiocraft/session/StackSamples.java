package io.github.cosmiobeans.cosmiocraft.session;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What a thread was doing while it was watched: its stack, read many times, boiled down to the place it was in most
 * and the mod nearest to it. The mod is a likely one, not a proven one.
 */
public final class StackSamples {
    /** How many of the game's own frames, from the top, are looked at for a mod. Further down every frame is the same. */
    private static final int NEAR_TOP = 12;
    /** The lines of the stack kept for a report. */
    private static final int STACK_LINES = 14;
    /** The name Mixin gives a method it adds to a class: "handler$zza000$modid$name". */
    private static final Pattern MIXIN_METHOD = Pattern.compile("^[A-Za-z]+\\$[a-z]{3}[0-9]{3}\\$([^$]+)\\$.*");
    private static final String GLFW = "org.lwjgl.glfw.GLFW";

    private final Predicate<String> isMod;
    private final Map<String, Integer> places = new HashMap<>();
    private final Map<String, Integer> mods = new HashMap<>();
    private final Map<String, StackTraceElement[]> stacks = new HashMap<>();
    private int samples;
    private int driver;
    private int window;

    /** @param isMod whether a name is the id of a loaded mod, other than the game and NeoForge */
    public StackSamples(Predicate<String> isMod) {
        this.isMod = isMod;
    }

    /**
     * @param at     the class and method the thread was in most, such as "net.minecraft.client.Minecraft.tick"; null
     *               without samples
     * @param mod    the id of the mod nearest to it in at least half of the samples, or null
     * @param stack  the top of the stack there
     * @param driver the thread was in a graphics driver call in at least half of the samples
     * @param window the thread waited for the system's window messages in at least half of the samples
     */
    public record Result(String at, String mod, List<String> stack, boolean driver, boolean window, int samples) {
        public static final Result NONE = new Result(null, null, List.of(), false, false, 0);
    }

    public void add(StackTraceElement[] stack) {
        if (stack.length == 0) {
            return;
        }
        samples++;
        String call = null;
        String place = null;
        String mod = null;
        int game = 0;
        for (StackTraceElement element : stack) {
            String name = element.getClassName();
            if (isLibrary(name)) {
                // The call the game made, below LWJGL's own helpers (org.lwjgl.system.JNI).
                if (place == null && call == null && name.startsWith("org.lwjgl.") && !name.startsWith("org.lwjgl.system.")) {
                    call = name + "." + element.getMethodName();
                }
                continue;
            }
            if (place == null) {
                place = name + "." + element.getMethodName();
            }
            if (mod == null) {
                mod = modOf(element);
            }
            if (mod != null || ++game >= NEAR_TOP) {
                break;
            }
        }
        if (call != null) {
            if (call.startsWith(GLFW + ".glfwPollEvents") || call.startsWith(GLFW + ".glfwWaitEvents")) {
                window++;
            } else if (call.startsWith("org.lwjgl.opengl.") || call.endsWith(".glfwSwapBuffers")) {
                driver++;
            }
        }
        String key = place == null ? stack[0].getClassName() + "." + stack[0].getMethodName() : place;
        places.merge(key, 1, Integer::sum);
        stacks.putIfAbsent(key, stack);
        if (mod != null) {
            mods.merge(mod, 1, Integer::sum);
        }
    }

    public int samples() {
        return samples;
    }

    public Result result() {
        if (samples == 0) {
            return Result.NONE;
        }
        String at = most(places);
        String mod = most(mods);
        if (mod != null && mods.get(mod) * 2 < samples) {
            mod = null;
        }
        List<String> lines = new ArrayList<>();
        for (StackTraceElement element : stacks.get(at)) {
            if (lines.size() == STACK_LINES) {
                break;
            }
            lines.add(element.getClassName() + "." + element.getMethodName()
                    + (element.getLineNumber() > 0 ? ":" + element.getLineNumber() : ""));
        }
        return new Result(at, mod, List.copyOf(lines), driver * 2 >= samples, window * 2 >= samples, samples);
    }

    /** The mod a stack element belongs to: the one that added the method with Mixin, or the one the class is in. */
    private String modOf(StackTraceElement element) {
        Matcher mixin = MIXIN_METHOD.matcher(element.getMethodName());
        if (mixin.matches() && isMod.test(mixin.group(1))) {
            return mixin.group(1);
        }
        String module = element.getModuleName();
        return module != null && isMod.test(module) ? module : null;
    }

    private static boolean isLibrary(String className) {
        return className.startsWith("java.") || className.startsWith("javax.") || className.startsWith("jdk.")
                || className.startsWith("sun.") || className.startsWith("com.sun.") || className.startsWith("org.lwjgl.")
                || className.startsWith("it.unimi.dsi.") || className.startsWith("com.google.")
                || className.startsWith("io.netty.");
    }

    private static String most(Map<String, Integer> counts) {
        return counts.entrySet().stream()
                .max(Map.Entry.<String, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey()))
                .map(Map.Entry::getKey)
                .orElse(null);
    }
}
