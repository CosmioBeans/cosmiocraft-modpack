package io.github.cosmiobeans.cosmiocraft.enchanting;

import java.util.Map;
import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.enchantment.Enchantment;

/**
 * How high an anvil raises an enchantment: level X, where the game stops at the enchantment's own highest level, such
 * as V for Efficiency and III for Fortune. Only the anvil and Quark's ancient tomes go by these caps. Enchanting
 * tables, loot and villagers read the enchantment's own level, which stays, so nothing hands out a higher one.
 *
 * <p>An enchantment with a single level, such as Silk Touch, keeps it. The ones in {@link #STOPS} end sooner, where
 * the next level would do nothing or harm.
 */
public final class EnchantmentCaps {
    /** The game's texts name the levels up to X. */
    public static final int MOST = 10;

    private static final Map<ResourceLocation, Integer> STOPS = Map.of(
            // The whole effect: no slowing in water, walking speed, a certain hit back, no armor left, no potato lost.
            ResourceLocation.withDefaultNamespace("depth_strider"), 3,
            ResourceLocation.withDefaultNamespace("swift_sneak"), 5,
            ResourceLocation.withDefaultNamespace("thorns"), 7,
            ResourceLocation.withDefaultNamespace("breach"), 7,
            ResourceLocation.fromNamespaceAndPath("create", "potato_recovery"), 7,
            // Nothing bites above V: the wait for a fish, 30 seconds at the most, is shorter by 5 for each level.
            ResourceLocation.withDefaultNamespace("lure"), 5,
            // A crossbow takes no time to load at V.
            ResourceLocation.withDefaultNamespace("quick_charge"), 5,
            // The Bumblezone counts no level above its setting neurotoxinMaxLevel.
            ResourceLocation.fromNamespaceAndPath("the_bumblezone", "neurotoxins"), 2,
            // Every level takes damage from the block and chain, and III already breaks all it can.
            ResourceLocation.fromNamespaceAndPath("twilightforest", "destruction"), 3);

    private EnchantmentCaps() {
    }

    public static int cap(Holder<Enchantment> enchantment) {
        return cap(enchantment.unwrapKey().map(ResourceKey::location).orElse(null), enchantment.value().getMaxLevel());
    }

    /** The cap of the enchantment {@code id}, whose own highest level is {@code own}; never lower than that. */
    public static int cap(ResourceLocation id, int own) {
        if (own <= 1) {
            return own;
        }
        return Math.max(own, id == null ? MOST : STOPS.getOrDefault(id, MOST));
    }
}
