package io.github.cosmiobeans.cosmiocraft.advancement;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonPrimitive;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.integration.QuarkRecipes;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import net.minecraft.resources.ResourceLocation;
import org.slf4j.Logger;

/**
 * Advancements that only unlock recipes are not loaded while Quark unlocks every recipe at login. With the pack's
 * mods there are more than 8,000 of them, every player has completed each one, and nothing shows or uses them. The
 * game reads a player's advancement file on the server thread as the player joins, in a step whose time grows with
 * the square of the number of entries: with 8,442 entries it held the server for about three seconds at every join.
 *
 * <p>Left out is an advancement under {@code recipes/} or {@code recipe/} that has no display and rewards nothing but
 * recipes, unless an advancement that stays names it as its parent, or one of its recipes is on Quark's list of
 * recipes it does not unlock. Their entries are also taken out of a player's file before the game reads it, so the
 * first join after this is as quick as the later ones; the game writes the shorter file at its next save.
 *
 * <p>Quark's settings are the switch ({@link QuarkRecipes}): its Automatic Recipe Unlock and its "Filter Recipe
 * Advancements", both on by default. Without Quark, or with either off, every advancement loads as before.
 */
public final class RecipeAdvancements {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** The advancements left out at the last load, by the ids a player's file holds them under. */
    private static volatile Set<String> leftOut = Set.of();

    private RecipeAdvancements() {
    }

    /** The advancement files the game is about to load, without those that only unlock recipes. */
    public static Map<ResourceLocation, JsonElement> loaded(Map<ResourceLocation, JsonElement> files) {
        Optional<Set<String>> locked = QuarkRecipes.lockedWhileFiltering();
        if (locked.isEmpty()) {
            leaveOut(Set.of());
            return files;
        }
        Set<ResourceLocation> out = unlockOnly(files, locked.get());
        Map<ResourceLocation, JsonElement> rest = new HashMap<>(files);
        rest.keySet().removeAll(out);
        leaveOut(out);
        LOGGER.info("{} advancements that only unlock recipes are not loaded: Quark unlocks every recipe at login",
                out.size());
        return rest;
    }

    /**
     * The advancements among these files that only unlock recipes and that no advancement that stays hangs from.
     * {@code locked} holds the recipes that nothing else unlocks: an advancement that rewards one of them stays.
     */
    public static Set<ResourceLocation> unlockOnly(Map<ResourceLocation, JsonElement> files, Set<String> locked) {
        Set<ResourceLocation> out = new HashSet<>();
        files.forEach((id, file) -> {
            if (onlyUnlocks(id, file, locked)) {
                out.add(id);
            }
        });
        for (Map.Entry<ResourceLocation, JsonElement> entry : files.entrySet()) {
            if (out.contains(entry.getKey())) {
                continue;
            }
            ResourceLocation parent = parent(entry.getValue());
            while (parent != null && out.remove(parent)) {
                parent = parent(files.get(parent));
            }
        }
        return out;
    }

    /** Sets the advancements whose entries a player's file loses before the game reads it. */
    public static void leaveOut(Set<ResourceLocation> advancements) {
        Set<String> ids = new HashSet<>();
        for (ResourceLocation id : advancements) {
            ids.add(id.toString());
        }
        leftOut = Set.copyOf(ids);
    }

    /** A player's advancement file as the game parsed it, without the entries of advancements that are left out. */
    public static Object trimmed(Object file) {
        Set<String> out = leftOut;
        if (out.isEmpty() || !(file instanceof JsonObject entries)) {
            return file;
        }
        int before = entries.size();
        entries.keySet().removeIf(out::contains);
        if (entries.size() < before) {
            LOGGER.info("{} entries of recipe advancements are left out of a player's advancement file",
                    before - entries.size());
        }
        return file;
    }

    private static boolean onlyUnlocks(ResourceLocation id, JsonElement file, Set<String> locked) {
        String path = id.getPath();
        if (!path.startsWith("recipes/") && !path.startsWith("recipe/")) {
            return false;
        }
        if (!(file instanceof JsonObject advancement) || advancement.has("display")
                || !(advancement.get("rewards") instanceof JsonObject rewards)
                || !(rewards.get("recipes") instanceof JsonArray recipes) || recipes.isEmpty()) {
            return false;
        }
        for (Map.Entry<String, JsonElement> reward : rewards.entrySet()) {
            boolean nothing = switch (reward.getKey()) {
                case "recipes" -> true;
                case "loot" -> reward.getValue() instanceof JsonArray loot && loot.isEmpty();
                case "experience" -> reward.getValue() instanceof JsonPrimitive points && points.isNumber()
                        && points.getAsDouble() == 0;
                default -> false;
            };
            if (!nothing) {
                return false;
            }
        }
        for (JsonElement recipe : recipes) {
            ResourceLocation name = recipe instanceof JsonPrimitive text && text.isString()
                    ? ResourceLocation.tryParse(text.getAsString()) : null;
            if (name == null || locked.contains(name.toString())) {
                return false;
            }
        }
        return true;
    }

    private static ResourceLocation parent(JsonElement file) {
        return file instanceof JsonObject advancement && advancement.get("parent") instanceof JsonPrimitive text
                && text.isString() ? ResourceLocation.tryParse(text.getAsString()) : null;
    }
}
