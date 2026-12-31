package io.github.cosmiobeans.cosmiocraft.mixin;

import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookChoice;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookTaken;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookTransfer;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.Container;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.ContainerLevelAccess;
import net.minecraft.world.inventory.GrindstoneMenu;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A grindstone moves enchantments into a book ({@link BookTransfer}). With an enchanted item in one slot and plain
 * books in the other, the result is the enchanted book; taking it leaves the item in its slot without the enchantments
 * that went and uses one book. Any other pair is the game's own.
 */
@Mixin(GrindstoneMenu.class)
abstract class GrindstoneMenuMixin extends AbstractContainerMenu implements BookChoice, BookTaken {
    @Shadow
    @Final
    private Container resultSlots;
    @Shadow
    @Final
    Container repairSlots;
    @Shadow
    @Final
    private ContainerLevelAccess access;

    /** The enchantments of the item that are not chosen, and the item they were chosen for. */
    @Unique
    private final Set<Holder<Enchantment>> cosmiocraft$staying = new HashSet<>();
    @Unique
    private ItemStack cosmiocraft$chosenFor = ItemStack.EMPTY;

    private GrindstoneMenuMixin(MenuType<?> type, int containerId) {
        super(type, containerId);
    }

    @Inject(method = "createResult", at = @At("HEAD"), cancellable = true)
    private void cosmiocraft$enchantedBook(CallbackInfo info) {
        int giver = cosmiocraft$giver();
        if (giver < 0) {
            // With the book gone for a moment, the choice stays; another item starts with all of its enchantments.
            if (cosmiocraft$isOther(repairSlots.getItem(0)) && cosmiocraft$isOther(repairSlots.getItem(1))) {
                cosmiocraft$choose(ItemStack.EMPTY);
            }
            return;
        }
        ItemStack item = repairSlots.getItem(giver);
        if (cosmiocraft$isOther(item)) {
            cosmiocraft$choose(item);
        }
        resultSlots.setItem(0, BookTransfer.book(item, repairSlots.getItem(1 - giver), cosmiocraft$staying));
        broadcastChanges();
        info.cancel();
    }

    @Override
    public boolean clickMenuButton(Player player, int id) {
        int giver = cosmiocraft$giver();
        if (giver < 0) {
            return false;
        }
        List<Holder<Enchantment>> movable = EnchantmentHelper.getEnchantmentsForCrafting(repairSlots.getItem(giver))
                .keySet().stream().filter(BookTransfer::moves).toList();
        if (id == ALL) {
            if (cosmiocraft$staying.isEmpty()) {
                cosmiocraft$staying.addAll(movable);
            } else {
                cosmiocraft$staying.clear();
            }
        } else {
            Optional<Holder.Reference<Enchantment>> clicked =
                    player.registryAccess().registryOrThrow(Registries.ENCHANTMENT).getHolder(id);
            if (clicked.isEmpty() || !movable.contains(clicked.get())) {
                return false;
            }
            if (!cosmiocraft$staying.remove(clicked.get())) {
                cosmiocraft$staying.add(clicked.get());
            }
        }
        slotsChanged(repairSlots);
        return true;
    }

    @Override
    public boolean cosmiocraft$goes(Holder<Enchantment> enchantment) {
        return BookTransfer.moves(enchantment) && !cosmiocraft$staying.contains(enchantment);
    }

    @Override
    public int cosmiocraft$giver() {
        return BookTransfer.giver(repairSlots.getItem(0), repairSlots.getItem(1));
    }

    @Override
    public boolean cosmiocraft$bookTaken(Player player) {
        int giver = cosmiocraft$giver();
        if (giver < 0) {
            return false;
        }
        ItemStack item = repairSlots.getItem(giver);
        ItemStack books = repairSlots.getItem(1 - giver).copy();
        ItemStack remains = BookTransfer.remains(item, cosmiocraft$staying);
        // What stayed on the item is still not chosen, so a click that takes all it can get takes this one book.
        cosmiocraft$chosenFor = remains.copy();
        repairSlots.setItem(giver, remains);
        books.shrink(1);
        repairSlots.setItem(1 - giver, books);
        access.execute((level, pos) -> level.levelEvent(1042, pos, 0));
        if (player instanceof ServerPlayer server) {
            Triggers.ENCHANTMENTS_MOVED.get().trigger(server);
        }
        return true;
    }

    @Unique
    private boolean cosmiocraft$isOther(ItemStack item) {
        return !ItemStack.isSameItemSameComponents(item, cosmiocraft$chosenFor);
    }

    @Unique
    private void cosmiocraft$choose(ItemStack item) {
        cosmiocraft$chosenFor = item.copy();
        cosmiocraft$staying.clear();
    }
}
