package io.github.cosmiobeans.cosmiocraft.client.sources;

import io.github.cosmiobeans.cosmiocraft.sources.ItemSources;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.ComponentUtils;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.fml.ModList;

/**
 * Where an item comes from other than a recipe, in words: "Dropped by: Stoneling", with fishing, brushing, the blocks
 * that drop it and the mods whose structures hold it in their chests. For the recipe viewer's pages and the Guide.
 */
public final class SourceLines {
    /** A line names this many mobs, blocks or mods; the rest is a count. */
    private static final int NAMED = 10;

    private SourceLines() {
    }

    /** One line for each kind of source this game has. */
    public static List<Component> of(ItemSources sources) {
        List<Component> lines = new ArrayList<>();
        named("cosmiocraft.source.mobs", sources.mobs(), SourceLines::mobName).ifPresent(lines::add);
        if (sources.fishing()) {
            lines.add(Component.translatable("cosmiocraft.source.fishing"));
        }
        if (sources.brushing()) {
            lines.add(Component.translatable("cosmiocraft.source.brushing"));
        }
        named("cosmiocraft.source.blocks", sources.blocks(), SourceLines::blockName).ifPresent(lines::add);
        if (!sources.chests().isEmpty()) {
            lines.add(named("cosmiocraft.source.chests", sources.chests(), SourceLines::modName)
                    .orElseGet(() -> Component.translatable("cosmiocraft.source.chests.any")));
        }
        return lines;
    }

    /** "Dropped by: Zombie, Husk and 3 more", or empty when this game has none of the things named. */
    private static Optional<Component> named(String key, List<String> ids, Function<String, Optional<Component>> name) {
        Set<String> seen = new LinkedHashSet<>();
        List<Component> names = new ArrayList<>();
        for (String id : ids) {
            Optional<Component> found = name.apply(id);
            // Two mobs can share a name (a mod's second form of one mob): the page names it once.
            if (found.isPresent() && seen.add(found.get().getString())) {
                names.add(found.get());
            }
        }
        if (names.isEmpty()) {
            return Optional.empty();
        }
        MutableComponent list = ComponentUtils.formatList(names.subList(0, Math.min(NAMED, names.size())),
                Component.literal(", ")).copy();
        if (names.size() > NAMED) {
            list = Component.translatable("cosmiocraft.source.more", list, String.valueOf(names.size() - NAMED));
        }
        return Optional.of(Component.translatable(key, list));
    }

    private static Optional<Component> mobName(String id) {
        return Optional.ofNullable(ResourceLocation.tryParse(id)).flatMap(BuiltInRegistries.ENTITY_TYPE::getOptional)
                .map(type -> type.getDescription());
    }

    private static Optional<Component> blockName(String id) {
        return Optional.ofNullable(ResourceLocation.tryParse(id)).flatMap(BuiltInRegistries.BLOCK::getOptional)
                .map(block -> block.getName());
    }

    /** The name of the mod with this id, as the mod list shows it. */
    private static Optional<Component> modName(String id) {
        return ModList.get().getModContainerById(id).map(mod -> Component.literal(mod.getModInfo().getDisplayName()));
    }
}
