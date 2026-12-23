package io.github.cosmiobeans.cosmiocraft.integration;

import com.mojang.logging.LogUtils;
import java.lang.reflect.Field;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * Quark's Automatic Recipe Unlock. With it on, Quark gives a player every recipe at login, and its setting "Filter
 * Recipe Advancements" says that advancements granting recipes are stopped from loading. In Quark 4.1-490 that
 * filter runs and changes nothing: it swaps the game's list after the game has taken the old one. This reads Quark's
 * two switches and its list of recipes it does not unlock, so that the mod leaves those advancements out itself
 * ({@link io.github.cosmiobeans.cosmiocraft.advancement.RecipeAdvancements}). It goes through reflection, so Quark
 * stays off the build and the mod works without it.
 */
public final class QuarkRecipes {
    public static final String MOD_ID = "quark";
    static final String MODULE = "org.violetmoon.quark.content.tweaks.module.AutomaticRecipeUnlockModule";
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Where the switches are read from; the tests put a stand-in here. */
    private static volatile Supplier<Optional<Set<String>>> source = QuarkRecipes::read;

    private QuarkRecipes() {
    }

    /**
     * The recipes Quark leaves locked ("Ignored Recipes"), while it unlocks every other one at login and its filter
     * for recipe advancements is on. Empty when Quark is not installed, when either setting is off, or when they
     * can't be read.
     */
    public static Optional<Set<String>> lockedWhileFiltering() {
        return source.get();
    }

    private static Optional<Set<String>> read() {
        if (!ModList.get().isLoaded(MOD_ID)) {
            return Optional.empty();
        }
        try {
            Class<?> module = Class.forName(MODULE);
            Field enabled = module.getDeclaredField("staticEnabled");
            enabled.setAccessible(true);
            if (!enabled.getBoolean(null) || !module.getField("filterRecipeAdvancements").getBoolean(null)) {
                return Optional.empty();
            }
            Set<String> locked = new HashSet<>();
            if (module.getField("ignoredRecipes").get(null) instanceof List<?> names) {
                for (Object name : names) {
                    ResourceLocation recipe = ResourceLocation.tryParse(String.valueOf(name));
                    locked.add(recipe == null ? String.valueOf(name) : recipe.toString());
                }
            }
            return Optional.of(locked);
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOGGER.warn("Quark's recipe unlock settings can't be read, so recipe advancements load as before: {}",
                    e.toString());
            return Optional.empty();
        }
    }
}
