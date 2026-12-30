package io.github.cosmiobeans.cosmiocraft.client.sky;

import com.google.gson.Gson;
import com.google.gson.annotations.SerializedName;
import java.io.Reader;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What each shader pack needs on another planet, read from {@code planet_shaders.json}. A shader pack knows three worlds
 * and treats every other one as the Overworld: the Moon gets a blue sky, clouds, fog and a moon. Each pack here has the
 * options to set and the changes to its code for a {@code world} with or without air. The colors come from the game:
 * the planet's own sky and fog colors, which Iris hands to every pack.
 *
 * <p>The Overworld is in the file too, as the {@code home} of every pack: a pack keeps its sky, clouds and lights
 * there, and only its stars make way for the pack's star map. So {@code home} gets nothing but what names it.
 *
 * <p>No Minecraft or Iris types here, so the plain unit tests cover it.
 */
public final class ShaderPatches {
    /** The kinds of worlds, as the file names them. */
    public static final String SPACE = "space";
    public static final String AIR = "air";
    public static final String GLOW = "glow";
    /** Thin air that the pack's star map shows through in its colors, with what the mod draws beside it. */
    public static final String THIN = "thin";
    /** The Overworld, where a pack is at home and only its stars change. */
    public static final String HOME = "home";
    /** The End, which the packs know: one that marks itself {@code end} shows the mod's dust and galaxy in its sky. */
    public static final String END = "end";
    /**
     * The parts of the sky by Iris' names. Code in the file names one as {@code COSMIOCRAFT_STARS} and compares it
     * with the pack's {@code renderStage}; the number is filled in when the programs are made.
     */
    public static final Set<String> STAGES = Set.of("SKY", "SUNSET", "CUSTOM_SKY", "SUN", "MOON", "STARS", "VOID");
    public static final Pattern STAGE = Pattern.compile("\\bCOSMIOCRAFT_([A-Z_]+)\\b");

    private final File file;

    private ShaderPatches(File file) {
        this.file = file;
    }

    public static ShaderPatches read(Reader reader) {
        return new ShaderPatches(new Gson().fromJson(reader, File.class));
    }

    /**
     * The kinds of a world, separated by spaces: {@link #SPACE} or {@link #AIR}, {@link #GLOW} where what glows
     * lights the land in its own color, and {@link #THIN} where the air lets the star map's colors through; or
     * {@link #HOME} or {@link #END}. Empty for a world the shader packs draw as they like.
     */
    public Optional<String> world(String id) {
        return Optional.ofNullable(file.worlds.get(id));
    }

    /**
     * The folder of a shader pack that holds a world's programs, by Iris's own rule (its ShaderPack): the folder the
     * pack names for that world, when the pack has that folder; otherwise the one it names for every world ("*");
     * otherwise the pack's root, which is "". A pack may name the Overworld and no "*": MakeUp keeps the Overworld's
     * programs in {@code world0} and simpler ones, for worlds it doesn't know, in its root.
     *
     * @param named the folder the pack names for the world, or null
     * @param isFolder whether the pack has a folder of that name
     * @param everyWorld the folder the pack names for every world, or null
     */
    public static String folder(String named, Predicate<String> isFolder, String everyWorld) {
        if (named != null && isFolder.test(named)) {
            return named;
        }
        return everyWorld == null ? "" : everyWorld;
    }

    private static List<String> kinds(String world) {
        return List.of(world.split(" "));
    }

    /**
     * Whether an entry for these kinds counts in a world. An entry that names no kind is for every planet, and not
     * for {@link #HOME} or {@link #END}.
     */
    private static boolean counts(String entry, String world) {
        List<String> kinds = kinds(world);
        return entry == null ? !kinds.contains(HOME) && !kinds.contains(END) : kinds(entry).stream().anyMatch(kinds::contains);
    }

    /** The entry of the pack with these options, if the file has one. */
    public Optional<Pack> pack(Set<String> options) {
        return file.packs.stream().filter(pack -> options.containsAll(pack.has)).findFirst();
    }

    public List<Pack> packs() {
        return file.packs;
    }

    /** The values the changed code can use in a world, in the order they build on each other. */
    public List<Uniform> uniforms(String world) {
        return file.uniforms.stream().filter(uniform -> counts(uniform.world, world)).toList();
    }

    private static final class File {
        private Map<String, String> worlds = Map.of();
        private List<Uniform> uniforms = List.of();
        private List<Pack> packs = List.of();
    }

    /**
     * A value that the game works out and every pack's changed code can use, such as the color of the glow where the
     * player is.
     *
     * @param world the kinds of worlds it is for; every planet without one
     * @param type  its type in a shader
     * @param value how it is worked out, as a custom uniform in a pack's {@code shaders.properties}
     */
    public record Uniform(String world, String type, String name, String value) {
    }

    /** One shader pack, or several that share their code. */
    public static final class Pack {
        private String name = "";
        /** Options only this pack has. */
        private List<String> has = List.of();
        private Map<String, Map<String, String>> options = Map.of();
        private List<Change> code = List.of();
        /** Programs of this mod in place of the pack's, by their file name. */
        private Map<String, List<String>> programs = Map.of();
        /** The file names of those that {@link #HOME} gets too. */
        private List<String> home = List.of();
        /** Whether the mod's aurora stands over cold land with this pack, which draws none of its own there. */
        private boolean aurora;
        /** Whether the pack's End sky leaves room for the mod's dust and galaxy, by its changes for {@link #END}. */
        private boolean end;

        public String name() {
            return name;
        }

        public boolean aurora() {
            return aurora;
        }

        public boolean end() {
            return end;
        }

        /** The options for a world: the ones every planet gets, then those of its kinds. */
        public Map<String, String> options(String world) {
            Map<String, String> result = new LinkedHashMap<>();
            if (counts(null, world)) {
                result.putAll(options.getOrDefault("both", Map.of()));
            }
            for (String kind : kinds(world)) {
                result.putAll(options.getOrDefault(kind, Map.of()));
            }
            return result;
        }

        /**
         * The source of one program with this pack's changes, or null where the pack has none and needs none.
         *
         * @param path the program's file in the pack
         */
        public String change(String path, String source, String world) {
            String name = path.substring(path.lastIndexOf('/') + 1);
            boolean mine = counts(null, world) || kinds(world).contains(HOME) && home.contains(name);
            List<String> own = mine ? programs.get(name) : null;
            String result = own == null ? source : String.join("\n", own) + "\n";
            if (result == null) {
                return null;
            }
            for (Change change : code) {
                if (counts(change.world, world) && path.matches(change.file)) {
                    result = change.apply(result);
                }
            }
            return result;
        }

        /**
         * The changes for a world that have changed nothing since the file was read. Once all of a pack's programs
         * went through {@link #change}, these are the ones whose place the pack doesn't have: its code is no longer
         * what they were written for. A change marked as depending on an option of the pack is left out.
         */
        public List<String> unused(String world) {
            return code.stream().filter(change -> counts(change.world, world) && !change.used && !change.optional)
                    .map(Change::name).toList();
        }
    }

    /** One change to a program's code. A program without the place it names stays as it is. */
    private static final class Change {
        /** A pattern for the path of the programs it is for; all of them without one. */
        private String file = ".*";
        /** The kinds of worlds it is for, separated by spaces; every planet without one. */
        private String world;
        /** A function's name: {@code start} is put at the start of its body. */
        private String function;
        private String start;
        /** Or a pattern, with what it becomes. */
        private String replace;
        @SerializedName("with")
        private String replacement;
        /** What the new code needs declared, where the program doesn't yet: {@code "uniform vec3 skyColor"}. */
        private List<String> needs = List.of();
        /**
         * Its place is in the pack's code only while an option of the pack is on that a player can switch off, so it
         * is not named where it fits no program.
         */
        private boolean optional;
        /** Whether it has changed a program. */
        private transient boolean used;

        private String name() {
            return (function != null ? "the start of " + function : replace) + (file.equals(".*") ? "" : " in " + file);
        }

        private String apply(String source) {
            String changed;
            if (function != null) {
                Matcher body = Pattern.compile("\\b(?:void|float|int|vec[234]|mat2x3)\\s+" + Pattern.quote(function)
                        + "\\s*\\([^;{}]*\\)\\s*\\{").matcher(source);
                changed = body.replaceAll(found -> Matcher.quoteReplacement(found.group() + " " + start + "\n"));
            } else {
                changed = Pattern.compile(replace).matcher(source).replaceAll(replacement);
            }
            if (changed.equals(source)) {
                return source;
            }
            used = true;
            return declare(changed);
        }

        private String declare(String source) {
            StringBuilder missing = new StringBuilder();
            for (String need : needs) {
                String[] parts = need.split(" ");
                if (!Pattern.compile(parts[0] + "\\s+(?:\\w+\\s+)?" + parts[1] + "\\s+[^;]*\\b" + parts[2] + "\\b")
                        .matcher(source).find()) {
                    missing.append(need).append(";\n");
                }
            }
            if (missing.isEmpty()) {
                return source;
            }
            // After the last line that has to come first: the version and the extensions.
            Matcher first = Pattern.compile("(?m)^\\s*#(?:version|extension)[^\\n]*\\n").matcher(source);
            int at = 0;
            while (first.find()) {
                at = first.end();
            }
            return source.substring(0, at) + missing + source.substring(at);
        }
    }
}
