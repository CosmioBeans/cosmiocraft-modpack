package io.github.cosmiobeans.cosmiocraft.integration;

import net.neoforged.fml.ModList;

/** The pack's optional extras that change frame rates: Iris (shaders) and Distant Horizons. */
public final class Extras {
    public static final String IRIS = "iris";
    public static final String DISTANT_HORIZONS = "distanthorizons";

    private Extras() {
    }

    public static boolean iris() {
        return ModList.get().isLoaded(IRIS);
    }

    public static boolean distantHorizons() {
        return ModList.get().isLoaded(DISTANT_HORIZONS);
    }

    /**
     * Whether Iris has a shader pack on, through its public API ({@code net.irisshaders.iris.api.v0.IrisApi}); null
     * when Iris isn't loaded or doesn't answer. Reflection keeps Iris off the build.
     */
    public static Boolean shadersOn() {
        if (!iris()) {
            return null;
        }
        try {
            Class<?> api = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
            Object instance = api.getMethod("getInstance").invoke(null);
            Object inUse = api.getMethod("isShaderPackInUse").invoke(instance);
            return inUse instanceof Boolean on ? on : null;
        } catch (ReflectiveOperationException | RuntimeException | LinkageError e) {
            return null;
        }
    }
}
