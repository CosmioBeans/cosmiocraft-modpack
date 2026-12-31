package io.github.cosmiobeans.cosmiocraft.client.emi;

import dev.emi.emi.api.EmiEntrypoint;
import dev.emi.emi.api.EmiPlugin;
import dev.emi.emi.api.EmiRegistry;
import dev.emi.emi.api.recipe.EmiRecipe;
import dev.emi.emi.api.recipe.EmiRecipeCategory;
import dev.emi.emi.api.stack.EmiIngredient;
import dev.emi.emi.api.stack.EmiStack;
import dev.emi.emi.api.widget.WidgetHolder;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookTransfer;
import io.github.cosmiobeans.cosmiocraft.enchanting.EnchantmentCaps;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.function.Function;
import net.minecraft.client.Minecraft;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.EnchantedBookItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentInstance;

/**
 * The recipe viewer's page on moving enchantments into a book at a grindstone ({@link BookTransfer}): one page that
 * goes through examples, as the viewer's own pages for the grindstone do. It has a tab of its own beside theirs, since
 * those are one for every item that can be repaired, over a thousand, and it would be the last of them. It is found
 * from the grindstone and the book, as what they are used for, and from every enchanted book, as where it comes from.
 */
@EmiEntrypoint
public class GrindstonePage implements EmiPlugin {
    /** The tab, named by {@code emi.category.cosmiocraft.enchantments_to_book}. */
    private static final EmiRecipeCategory TAB = new EmiRecipeCategory(
            ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "enchantments_to_book"),
            EmiStack.of(Items.ENCHANTED_BOOK));

    @Override
    public void register(EmiRegistry registry) {
        List<Holder<Enchantment>> movable = new ArrayList<>();
        Minecraft.getInstance().level.registryAccess().registryOrThrow(Registries.ENCHANTMENT).holders()
                .filter(BookTransfer::moves).filter(enchantment -> enchantment.value().definition().supportedItems().size() > 0)
                .forEach(movable::add);
        if (!movable.isEmpty()) {
            registry.addCategory(TAB);
            registry.addWorkstation(TAB, EmiStack.of(Items.GRINDSTONE));
            registry.addRecipe(new Page(List.copyOf(movable)));
        }
    }

    /** An item with an enchantment, picked the same way for the same number, so the page's slots belong together. */
    private static ItemStack example(List<Holder<Enchantment>> enchantments, Random random) {
        Holder<Enchantment> enchantment = enchantments.get(random.nextInt(enchantments.size()));
        HolderSet<Item> items = enchantment.value().definition().supportedItems();
        ItemStack item = new ItemStack(items.get(random.nextInt(items.size())));
        item.enchant(enchantment, 1 + random.nextInt(enchantment.value().getMaxLevel()));
        return item;
    }

    private record Page(List<Holder<Enchantment>> enchantments) implements EmiRecipe {
        private static final ResourceLocation ID =
                ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "/grindstone/enchantments_to_book");
        private static final ResourceLocation WINDOW =
                ResourceLocation.withDefaultNamespace("textures/gui/container/grindstone.png");

        @Override
        public EmiRecipeCategory getCategory() {
            return TAB;
        }

        @Override
        public ResourceLocation getId() {
            return ID;
        }

        @Override
        public List<EmiIngredient> getInputs() {
            return List.of(EmiStack.of(Items.BOOK));
        }

        /** Every enchanted book there is, up to the highest level an anvil makes. */
        @Override
        public List<EmiStack> getOutputs() {
            List<EmiStack> books = new ArrayList<>();
            for (Holder<Enchantment> enchantment : enchantments) {
                for (int level = 1; level <= EnchantmentCaps.cap(enchantment); level++) {
                    books.add(EmiStack.of(
                            EnchantedBookItem.createForEnchantment(new EnchantmentInstance(enchantment, level))));
                }
            }
            return books;
        }

        @Override
        public boolean supportsRecipeTree() {
            return false;
        }

        @Override
        public boolean hideCraftable() {
            return true;
        }

        @Override
        public int getDisplayWidth() {
            return 116;
        }

        @Override
        public int getDisplayHeight() {
            return 56;
        }

        @Override
        public void addWidgets(WidgetHolder widgets) {
            ItemStack book = new ItemStack(Items.BOOK);
            widgets.addTexture(WINDOW, 0, 0, 116, 56, 30, 15);
            slot(widgets, item -> item, 18, 3);
            widgets.addSlot(EmiStack.of(book), 18, 24).drawBack(false);
            slot(widgets, item -> BookTransfer.book(item, book, Set.of()), 98, 18);
        }

        private void slot(WidgetHolder widgets, Function<ItemStack, ItemStack> shown, int x, int y) {
            widgets.addGeneratedSlot(random -> EmiStack.of(shown.apply(example(enchantments, random))), 0, x, y)
                    .drawBack(false);
        }
    }
}
