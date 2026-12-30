package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.function.Function;
import java.util.regex.Matcher;
import net.irisshaders.iris.Iris;
import net.irisshaders.iris.gl.shader.StandardMacros;
import net.irisshaders.iris.pipeline.WorldRenderingPhase;
import net.irisshaders.iris.shaderpack.ShaderPack;
import net.irisshaders.iris.shaderpack.include.AbsolutePackPath;
import net.irisshaders.iris.shaderpack.materialmap.NamespacedId;
import net.irisshaders.iris.shaderpack.option.OptionSet;
import net.irisshaders.iris.shaderpack.programs.ProgramSet;
import net.irisshaders.iris.shaderpack.properties.ShaderProperties;
import net.minecraft.client.Minecraft;
import org.slf4j.Logger;

/**
 * Gives a planet its own version of the shader pack in use. Iris (1.8) builds one set of programs per world; for a world
 * that {@link ShaderPatches} knows, this reads the pack a second time with the options for that planet, changes its code
 * and hands Iris those programs. The player's own settings of the pack stay as they are and count there too. A pack this
 * mod doesn't know, or one that fails, is drawn as without this. Only classes of the Iris mixins use it, and
 * {@link Skies} while a shader pack is on, so a game without Iris never loads it.
 *
 * <p>A pack may keep a world's programs in a folder of their own (MakeUp: {@code world0} for the Overworld, and in its
 * root simpler ones for worlds it doesn't know). The planet's programs are made from the folder Iris itself reads for
 * that world ({@link ShaderPatches#folder}), so two worlds of one kind can have different ones.
 *
 * <p>The Overworld gets the same for its stars alone, and the End for the dust and the galaxy the mod draws there. No option is set there, so the pack is not read a second time:
 * its code as Iris read it is changed. With the switch of such a world's sky off ({@link Skies#draws}), the pack keeps
 * its own stars there.
 */
public final class PlanetShaders {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String FILE = "/assets/cosmiocraft/planet_shaders.json";
    private static final NamespacedId EVERY_WORLD = new NamespacedId("*", "*");
    /** How each pack in use was read; its planets' programs by the world's kind and the folder they were made from. */
    private static final Map<ShaderPack, Origin> ORIGINS = new WeakHashMap<>();
    /** The programs Iris chose, by the planet's that took their place. */
    private static final Map<ProgramSet, ProgramSet> CHOSEN = new WeakHashMap<>();

    private static boolean aurora;
    private static boolean end;

    private PlanetShaders() {
    }

    /** Whether the mod's aurora stands over the Overworld's cold land with the shader pack in use. */
    static boolean aurora() {
        return aurora;
    }

    /** Whether the shader pack in use shows the mod's dust and galaxy in the End. */
    static boolean end() {
        return end;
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
            aurora = known.isPresent() && known.get().aurora();
            end = known.isPresent() && known.get().end();
            boolean home = kind.get().equals(ShaderPatches.HOME);
            boolean inEnd = kind.get().equals(ShaderPatches.END);
            if ((home || inEnd) && !Skies.draws(world.toString()) || inEnd && !end) {
                return chosen;
            }
            if (known.isEmpty()) {
                if (!home) {
                    LOGGER.info("No planet settings for this shader pack; {} is drawn like the Overworld", world);
                }
                return chosen;
            }
            String folder = folder(pack, origin, world);
            // No folder's name holds a line break.
            String made = kind.get() + "\n" + folder;
            ProgramSet planet = origin.planets.get(made);
            if (planet == null) {
                planet = build(pack, origin, patches, known.get(), kind.get(), folder);
                origin.planets.put(made, planet);
            }
            if (home) {
                LOGGER.info("{}: {} with the pack's star map for its stars", world, known.get().name());
            } else if (inEnd) {
                LOGGER.info("{}: {} with the pack's dust and far galaxy in its sky", world, known.get().name());
            } else {
                LOGGER.info("{}: {} with the settings for a world with {}", world, known.get().name(),
                        kind.get().equals(ShaderPatches.SPACE) ? "no air" : "its own air");
            }
            CHOSEN.put(planet, chosen);
            return planet;
        } catch (IOException | RuntimeException | LinkageError e) {
            LOGGER.warn("The shader pack could not be fitted to {}; it is drawn as the pack comes", world, e);
            return chosen;
        }
    }

    /** The folder Iris reads this world's programs from. */
    private static String folder(ShaderPack pack, Origin origin, NamespacedId world) {
        Map<NamespacedId, String> named = pack.getDimensionMap();
        return ShaderPatches.folder(named.get(world), name -> Files.isDirectory(origin.root.resolve(name)),
                named.get(EVERY_WORLD));
    }

    private static ProgramSet build(ShaderPack read, Origin origin, ShaderPatches patches, ShaderPatches.Pack known,
            String kind, String folder) throws IOException {
        Map<String, String> options = known.options(kind);
        Map<String, String> settings = new HashMap<>(origin.settings);
        settings.putAll(options);
        ShaderPack pack = options.isEmpty() ? read : new ShaderPack(origin.root, settings,
                StandardMacros.createStandardEnvironmentDefines(), origin.zip);
        Opened opened = (Opened) pack;
        Function<AbsolutePackPath, String> sources = opened.cosmiocraft$sources();
        patches.uniforms(kind).forEach(uniform -> opened.cosmiocraft$properties().getCustomUniforms()
                .addVariable(uniform.type(), uniform.name(), uniform.value(), true));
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
     * Has Iris make the programs of the world in view again, as it does after a change of the pack's options: the
     * switch of a sky that a pack leaves its own stars out for has changed.
     */
    static void again() {
        try {
            Iris.getPipelineManager().destroyPipeline();
            if (Minecraft.getInstance().level != null) {
                Iris.getPipelineManager().preparePipeline(Iris.getCurrentDimension());
            }
        } catch (RuntimeException | LinkageError e) {
            LOGGER.warn("The shader pack's programs could not be made again; a sky's switch counts from the next "
                    + "time the pack is loaded", e);
        }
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
            LOGGER.warn("The shader pack's changed programs for this world failed; it is drawn as the pack comes", e);
            return build.apply(chosen);
        }
    }

    /**
     * The numbers Iris gives the parts of the sky, in place of the names the file has for them
     * ({@link ShaderPatches#STAGES}); a pack's own code has them filled in before this mod sees it.
     */
    private static String stages(String source) {
        return source == null ? null : ShaderPatches.STAGE.matcher(source).replaceAll(found ->
                ShaderPatches.STAGES.contains(found.group(1))
                        ? "" + WorldRenderingPhase.valueOf(found.group(1)).ordinal()
                        : Matcher.quoteReplacement(found.group()));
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
