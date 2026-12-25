package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import javax.annotation.Nullable;
import net.neoforged.fml.ModList;
import net.neoforged.fml.loading.progress.ProgressMeter;
import net.neoforged.fml.loading.progress.StartupNotificationManager;

/**
 * What the loading screen's list names: the steps NeoForge is on while it sets the mods up, each with its count, and
 * the parts of a resource reload that are working. A part of the game is named by what it loads ("Textures"), a
 * mod's part by the mod. The game reads the files of every part at once, in the background, and then builds one part
 * at a time on its main thread, in the order the parts were added; the list follows both.
 *
 * <p>The list reads the newest reload of the game's resources, which {@code SimpleReloadInstanceMixin} hands in, and
 * not the reload the loading screen holds: a mod may put a reload of its own in front of the game's (Moonlight Lib
 * does), and that one tells nothing of its parts.
 */
public final class LoadingParts {
    private static final String KEYS = "cosmiocraft.loading.";
    /** NeoForge's own bar for the whole load, which the screen's bar already shows. */
    private static final String WHOLE = "Minecraft Progress";
    /** The game's and NeoForge's parts, by the class that loads them, and the text each is listed under. */
    private static final Map<String, String> PARTS = Map.ofEntries(
            Map.entry("LanguageManager", "texts"),
            Map.entry("SplashManager", "texts"),
            Map.entry("TextureManager", "textures"),
            Map.entry("PaintingTextureManager", "textures"),
            Map.entry("MobEffectTextureManager", "textures"),
            Map.entry("MapDecorationTextureManager", "textures"),
            Map.entry("SoundManager", "sounds"),
            Map.entry("FontManager", "fonts"),
            Map.entry("GrassColorReloadListener", "colors"),
            Map.entry("FoliageColorReloadListener", "colors"),
            Map.entry("ModelManager", "models"),
            Map.entry("EntityModelSet", "rendering"),
            Map.entry("BlockEntityRenderDispatcher", "rendering"),
            Map.entry("BlockEntityWithoutLevelRenderer", "rendering"),
            Map.entry("ItemRenderer", "rendering"),
            Map.entry("BlockRenderDispatcher", "rendering"),
            Map.entry("EntityRenderDispatcher", "rendering"),
            Map.entry("LevelRenderer", "rendering"),
            Map.entry("ParticleEngine", "particles"),
            Map.entry("GuiSpriteManager", "interface"),
            Map.entry("GameRenderer", "shaders"),
            Map.entry("ClientModLoader", "mods"));
    /** NeoForge's steps while it sets the mods up, by the name it gives each, and the text each is listed under. */
    private static final Map<String, String> STEPS = Map.of(
            "Common setup", "setup",
            "Sided setup", "client_setup",
            "Registration events", "registrations",
            "Enqueue IMC", "messages",
            "Process IMC", "messages",
            "Network registry lock", "network");
    private static final String LAST_STEP = "Complete loading of";
    private static final ClassValue<Name> NAMES = new ClassValue<>() {
        @Override
        protected Name computeValue(Class<?> type) {
            return named(type);
        }
    };

    /** The newest reload of the game's resources. Reloads are made on other threads too, the screen reads on its own. */
    private static volatile WeakReference<Watched> newest = new WeakReference<>(null);

    private LoadingParts() {
    }

    /** Takes a reload of the game's resources, once it is built, as the one the list follows. */
    public static void watch(Watched reload) {
        newest = new WeakReference<>(reload);
    }

    /** What a reload tells of one part: the class that loads it, whether its files are still read, whether it is done. */
    public record Part(Class<?> owner, boolean reading, boolean done) {
    }

    /** A reload that tells how far its parts are. {@code SimpleReloadInstanceMixin} adds it to the game's reload. */
    public interface Watched {
        /** How far each part is, in the game's order; empty when the game's reload is not built as expected. */
        List<Part> cosmiocraft$parts();
    }

    /** A name in the list: a text of the pack's by its key, and the name to write when that text can't be shown. */
    public record Name(@Nullable String key, String plain) {
    }

    /** A row of the list: its name, a count such as "87 / 154" or nothing, and whether it is worked on now or waits. */
    public record Row(Name name, String count, boolean now) {
    }

    /** Everything that loads now, the mods' setup steps first, then the reload's parts. One row for each name. */
    public static List<Row> rows() {
        List<Row> rows = new ArrayList<>();
        for (ProgressMeter meter : StartupNotificationManager.getCurrentProgress()) {
            if (!WHOLE.equals(meter.name())) {
                rows.add(new Row(step(meter.name()), count(meter.current(), meter.steps()), true));
            }
        }
        Watched reload = newest.get();
        if (reload != null) {
            List<Part> parts = reload.cosmiocraft$parts();
            List<Name> names = new ArrayList<>(parts.size());
            for (Part part : parts) {
                names.add(NAMES.get(part.owner()));
            }
            rows.addAll(working(names, parts));
        }
        return merged(rows);
    }

    /**
     * The parts to list, in the game's order. While files are read, those still being read, all worked on now. After
     * that, the part the game builds and, waiting, the parts whose turn comes next.
     */
    static List<Row> working(List<Name> names, List<Part> parts) {
        boolean reading = parts.stream().anyMatch(Part::reading);
        List<Row> rows = new ArrayList<>();
        boolean building = true;
        for (int i = 0; i < parts.size(); i++) {
            Part part = parts.get(i);
            if (reading ? part.reading() : !part.done()) {
                rows.add(new Row(names.get(i), "", reading || building));
                building = false;
            }
        }
        return merged(rows);
    }

    /** One row for each name, where it first stands: worked on now when any of its rows is, with the first count. */
    static List<Row> merged(List<Row> rows) {
        Map<Name, Row> byName = new LinkedHashMap<>();
        for (Row row : rows) {
            byName.merge(row.name(), row, (first, next) -> new Row(first.name(),
                    first.count().isEmpty() ? next.count() : first.count(), first.now() || next.now()));
        }
        return List.copyOf(byName.values());
    }

    /** The name of one of NeoForge's steps: the pack's text for the ones it knows, NeoForge's own name otherwise. */
    static Name step(String name) {
        String key = name.startsWith(LAST_STEP) ? "finishing" : STEPS.get(name);
        return new Name(key == null ? null : KEYS + "step." + key, name);
    }

    /** How far a step with several pieces is, such as "87 / 154"; nothing for a step that is one piece. */
    static String count(int current, int steps) {
        return steps > 1 ? Math.min(current, steps) + " / " + steps : "";
    }

    /**
     * The class a part's code is written in, without its package: for a class inside another, a class without a name or
     * a method used as a part, the class around it.
     */
    static String outerClass(String binaryName) {
        String name = binaryName.substring(binaryName.lastIndexOf('.') + 1);
        int inner = name.indexOf('$');
        return inner > 0 ? name.substring(0, inner) : name;
    }

    /** A class's name in words: "JeiReloadListener" is "Jei Reload Listener", "JEIPlugin" is "JEI Plugin". */
    static String words(String className) {
        return className.replaceAll("(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", " ");
    }

    /**
     * A part's name: for the game's and NeoForge's own, what the part loads; for a mod's, the mod, which is the module
     * its class belongs to; and the class's name in words when neither is known.
     */
    private static Name named(Class<?> type) {
        String binaryName = type.getName();
        String outer = outerClass(binaryName);
        if (binaryName.startsWith("net.minecraft.") || binaryName.startsWith("net.neoforged.")) {
            String part = PARTS.get(outer);
            if (part != null) {
                return new Name(KEYS + "part." + part, words(outer));
            }
        }
        String module = type.getModule().getName();
        ModList mods = ModList.get();
        if (module != null && mods != null) {
            Optional<String> mod = mods.getModContainerById(module).map(found -> found.getModInfo().getDisplayName());
            if (mod.isPresent() && !mod.get().isBlank()) {
                return new Name(null, mod.get());
            }
        }
        return new Name(null, words(outer));
    }
}
