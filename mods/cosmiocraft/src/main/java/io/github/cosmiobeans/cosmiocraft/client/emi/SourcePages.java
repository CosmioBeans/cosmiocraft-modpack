package io.github.cosmiobeans.cosmiocraft.client.emi;

import dev.emi.emi.api.EmiEntrypoint;
import dev.emi.emi.api.EmiPlugin;
import dev.emi.emi.api.EmiRegistry;
import dev.emi.emi.api.recipe.EmiInfoRecipe;
import dev.emi.emi.api.stack.EmiStack;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.sources.SourceLines;
import io.github.cosmiobeans.cosmiocraft.sources.ItemSources;
import java.util.List;
import java.util.Optional;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.Item;

/**
 * The recipe viewer's pages on where an item comes from other than a recipe: "Dropped by: Stoneling" on the heart of
 * diamond, with fishing, brushing, the blocks that drop it and the mods whose structures hold it in their chests.
 * EMI loads this class by its annotation, so it only exists for a game with EMI. The data is the mod's own file, made
 * by {@code tools/build-sources.py} from the pack's loot tables ({@link ItemSources}); an item, mob or block that
 * this game does not have (an optional mod left out) is skipped.
 */
@EmiEntrypoint
public class SourcePages implements EmiPlugin {
    @Override
    public void register(EmiRegistry registry) {
        for (ItemSources sources : ItemSources.load()) {
            ResourceLocation id = ResourceLocation.tryParse(sources.item());
            Optional<Item> item = id == null ? Optional.empty() : BuiltInRegistries.ITEM.getOptional(id);
            if (item.isEmpty()) {
                continue;
            }
            List<Component> lines = SourceLines.of(sources);
            if (!lines.isEmpty()) {
                // A path that starts with a slash marks a recipe that no data pack holds.
                registry.addRecipe(new EmiInfoRecipe(List.of(EmiStack.of(item.get())), lines,
                        ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID,
                                "/source/" + id.getNamespace() + "/" + id.getPath())));
            }
        }
    }
}
