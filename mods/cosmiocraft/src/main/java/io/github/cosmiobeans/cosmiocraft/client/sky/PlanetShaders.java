package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.function.Function;
import net.irisshaders.iris.gl.shader.StandardMacros;
import net.irisshaders.iris.pipeline.WorldRenderingPhase;
import net.irisshaders.iris.shaderpack.ShaderPack;
import net.irisshaders.iris.shaderpack.include.AbsolutePackPath;
import net.irisshaders.iris.shaderpack.materialmap.NamespacedId;
import net.irisshaders.iris.shaderpack.option.OptionSet;
import net.irisshaders.iris.shaderpack.programs.ProgramSet;
import net.irisshaders.iris.shaderpack.properties.ShaderProperties;
import org.slf4j.Logger;

/**
 * Gives a planet its own version of the shader pack in use. Iris (1.8) builds one set of programs per world; for a world
 * that {@link ShaderPatches} knows, this reads the pack a second time with the options for that planet, changes its code
 * and hands Iris those programs. The player's own settings of the pack stay as they are and count there too. A pack this
 * mod doesn't know, or one that fails, is drawn as without this. Only classes of the Iris mixins use it, so a game
 * without Iris never loads it.
 */
public final class PlanetShaders {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String FILE = "/assets/cosmiocraft/planet_shaders.json";
    private static final NamespacedId EVERY_WORLD = new NamespacedId("*", "*");
    /** How each pack in use was read. */
    private static final Map<ShaderPack, Origin> ORIGINS = new WeakHashMap<>();
    /** The programs Iris chose, by the planet's that took their place. */
    private static final Map<ProgramSet, ProgramSet> CHOSEN = new WeakHashMap<>();

    private PlanetShaders() {
    }

    /** What the mixin on Iris' {@code ShaderPack} opens. */
    public interface Opened {
        Function<AbsolutePackPath, String> cosmiocraft$sources();

        ShaderProperties cosmiocraft$properties();
    }

    private record Origin(Path root, Map<String, String> settings, boolean zip, Map<String, ProgramSet> planets) {
    }

    /** Called when Iris has read a pack. */
    public static void read(ShaderPack pack, Path root, Map<String, String> settings, boolean zip) {
        ORIGINS.put(pack, new Origin(root, Map.copyOf(settings), zip, new HashMap<>()));
    }

    /** The programs for a world: the planet's own, or the ones Iris chose. */
    public static ProgramSet programs(ShaderPack pack, NamespacedId world, ProgramSet chosen) {
        Origin origin = ORIGINS.get(pack);
        if (origin == null) {
            return chosen;
        }
        try {
            ShaderPatches patches = patches();
            Optional<String> kind = patches.world(world.toString());
            if (kind.isEmpty()) {
                return chosen;
            }
            OptionSet options = pack.getShaderPackOptions().getOptionSet();
            Set<String> names = new HashSet<>(options.getBooleanOptions().keySet());
            names.addAll(options.getStringOptions().keySet());
            Optional<ShaderPatches.Pack> known = patches.pack(names);
            if (known.isEmpty()) {
                LOGGER.info("No planet settings for this shader pack; {} is drawn like the Overworld", world);
                return chosen;
            }
            ProgramSet planet = origin.planets.get(kind.get());
            if (planet == null) {
                planet = build(origin, patches, known.get(), kind.get());
                origin.planets.put(kind.get(), planet);
            }
            LOGGER.info("{}: {} with the settings for a world with {}", world, known.get().name(),
                    kind.get().equals(ShaderPatches.SPACE) ? "no air" : "its own air");
            CHOSEN.put(planet, chosen);
            return planet;
        } catch (IOException | RuntimeException | LinkageError e) {
            LOGGER.warn("The shader pack could not be fitted to {}; it is drawn like the Overworld", world, e);
            return chosen;
        }
    }

    private static ProgramSet build(Origin origin, ShaderPatches patches, ShaderPatches.Pack known, String kind) throws IOException {
        Map<String, String> settings = new HashMap<>(origin.settings);
        settings.putAll(known.options(kind));
        ShaderPack pack = new ShaderPack(origin.root, settings, StandardMacros.createStandardEnvironmentDefines(),
                origin.zip);
        Opened opened = (Opened) pack;
        Function<AbsolutePackPath, String> sources = opened.cosmiocraft$sources();
        patches.uniforms(kind).forEach(uniform -> opened.cosmiocraft$properties().getCustomUniforms()
                .addVariable(uniform.type(), uniform.name(), uniform.value(), true));
        String folder = pack.getDimensionMap().getOrDefault(EVERY_WORLD, "");
        ProgramSet programs = new ProgramSet(AbsolutePackPath.fromAbsolutePath("/" + folder),
                path -> stages(known.change(path.getPathString(), sources.apply(path), kind)),
                opened.cosmiocraft$properties(), pack);
        // All of the pack's programs are read by now.
        List<String> unused = known.unused(kind);
        if (!unused.isEmpty()) {
            LOGGER.warn("{} has other code than its changes were written for; these fit none of its programs: {}",
                    known.name(), String.join(" | ", unused));
        }
        return programs;
    }

    /**
     * Builds the drawing with these programs. Where a planet's programs fail, the ones Iris chose take their place:
     * Iris itself would turn the shaders off.
     */
    public static <T> T draw(ProgramSet programs, Function<ProgramSet, T> build) {
        ProgramSet chosen = CHOSEN.remove(programs);
        if (chosen == null) {
            return build.apply(programs);
        }
        try {
            return build.apply(programs);
        } catch (RuntimeException e) {
            LOGGER.warn("The shader pack's programs for this planet failed; it is drawn like the Overworld", e);
            return build.apply(chosen);
        }
    }

    /** The numbers Iris gives the parts of the sky; a pack's own code has them filled in before this mod sees it. */
    private static String stages(String source) {
        return source == null ? null : source.replace("COSMIOCRAFT_STARS", "" + WorldRenderingPhase.STARS.ordinal())
                .replace("COSMIOCRAFT_SKY", "" + WorldRenderingPhase.SKY.ordinal());
    }

    private static ShaderPatches patches() throws IOException {
        try (InputStream in = PlanetShaders.class.getResourceAsStream(FILE)) {
            if (in == null) {
                throw new IOException(FILE + " is missing");
            }
            try (Reader reader = new InputStreamReader(in, StandardCharsets.UTF_8)) {
                return ShaderPatches.read(reader);
            }
        }
    }
}
