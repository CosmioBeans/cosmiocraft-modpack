package io.github.cosmiobeans.cosmiocraft.client.grindstone;

import io.github.cosmiobeans.cosmiocraft.enchanting.BookTransfer;
import it.unimi.dsi.fastutil.objects.Object2IntMap;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import javax.annotation.Nullable;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.tags.EnchantmentTags;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.ItemEnchantments;

/**
 * The rows of the list in the grindstone's window: one for all enchantments when there are two or more to choose from,
 * then the item's enchantments in the order its description names them, with the curses at the end.
 */
final class EnchantmentRows {
    /** A row: an enchantment with its level, or all of them ({@code enchantment} is null). */
    record Row(@Nullable Holder<Enchantment> enchantment, int level) {
        boolean isAll() {
            return enchantment == null;
        }

        /** A curse has a row but can't be chosen. */
        boolean canGo() {
            return enchantment == null || BookTransfer.moves(enchantment);
        }

        Component name() {
            return enchantment == null ? Component.translatable("cosmiocraft.grindstone.all")
                    : Component.literal(enchantment.value().description().getString());
        }

        /** The level as the game writes it, and nothing for an enchantment that has only one. */
        Component levelName() {
            return enchantment == null || level == 1 && enchantment.value().getMaxLevel() == 1 ? Component.empty()
                    : Component.translatable("enchantment.level." + level);
        }
    }

    private EnchantmentRows() {
    }

    static List<Row> of(ItemEnchantments enchantments, RegistryAccess registries) {
        Optional<HolderSet.Named<Enchantment>> order =
                registries.registryOrThrow(Registries.ENCHANTMENT).getTag(EnchantmentTags.TOOLTIP_ORDER);
        List<Holder<Enchantment>> ordered = order.map(set -> set.stream().toList()).orElse(List.of());
        List<Row> rows = new ArrayList<>();
        for (Object2IntMap.Entry<Holder<Enchantment>> entry : enchantments.entrySet()) {
            rows.add(new Row(entry.getKey(), entry.getIntValue()));
        }
        rows.sort(Comparator.comparing((Row row) -> !row.canGo())
                .thenComparing(row -> {
                    int at = ordered.indexOf(row.enchantment());
                    return at < 0 ? ordered.size() : at;
                })
                .thenComparing(row -> row.name().getString()));
        if (rows.stream().filter(Row::canGo).count() > 1) {
            rows.addFirst(new Row(null, 0));
        }
        return List.copyOf(rows);
    }
}
