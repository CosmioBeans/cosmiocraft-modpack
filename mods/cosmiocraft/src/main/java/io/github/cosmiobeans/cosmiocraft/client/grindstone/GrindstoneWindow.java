package io.github.cosmiobeans.cosmiocraft.client.grindstone;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.client.grindstone.EnchantmentRows.Row;
import io.github.cosmiobeans.cosmiocraft.client.look.Look;
import io.github.cosmiobeans.cosmiocraft.client.mixin.SlotAccessor;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookChoice;
import io.github.cosmiobeans.cosmiocraft.enchanting.BookTransfer;
import java.util.List;
import net.minecraft.client.gui.Font;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.inventory.GrindstoneScreen;
import net.minecraft.client.resources.language.I18n;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.CommonComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.ChatFormatting;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.GrindstoneMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.item.enchantment.ItemEnchantments;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;

/**
 * The grindstone's window with a list between the wheel and the result. With an enchanted item and a book in the wheel
 * the list holds the item's enchantments, each with a box to choose it for the book ({@link BookChoice}). At any
 * other time it says in a sentence what the grindstone does with what is in it.
 *
 * <p>It is laid out as the game's stonecutter is, in the game's own size, and its pictures are drawn in the game's
 * grays, which the pack's dark look repaints as it does every window's. The slots are the game's own, moved to their
 * places in this window. It opens in place of the game's window for a grindstone and of no other.
 */
public final class GrindstoneWindow extends GrindstoneScreen {
    private static final ResourceLocation BACKGROUND = picture("textures/gui/container/grindstone.png");
    private static final ResourceLocation BOX = picture("container/grindstone/box");
    private static final ResourceLocation BOX_TICKED = picture("container/grindstone/box_ticked");
    private static final ResourceLocation ROW = picture("container/grindstone/row");
    private static final ResourceLocation SCROLLER = picture("container/grindstone/scroller");
    private static final ResourceLocation BOOK = picture("container/grindstone/book");

    private static final int[][] SLOTS = {{15, 22}, {15, 45}, {152, 36}};
    private static final int LIST_X = 43;
    private static final int LIST_Y = 18;
    private static final int LIST_WIDTH = 104;
    private static final int ROW_HEIGHT = 13;
    private static final int ROWS = 4;
    private static final int LIST_HEIGHT = ROWS * ROW_HEIGHT;
    private static final int BOX_SIZE = 9;
    private static final int SCROLLER_WIDTH = 6;
    private static final int SCROLLER_HEIGHT = 15;
    private static final int HINT_MARGIN = 4;

    /** Text on the list's field: dark on the game's gray, which the look lifts to its cream. */
    private static final int TEXT = 0x202020;

    private final BookChoice choice;
    private final RowButton[] buttons = new RowButton[ROWS];
    private List<Row> rows = List.of();
    private ItemEnchantments listed = ItemEnchantments.EMPTY;
    /** The row at the top of the list. */
    private int first;
    private boolean scrolling;

    private GrindstoneWindow(GrindstoneMenu menu, Inventory inventory, Component title) {
        super(menu, inventory, title);
        choice = (BookChoice) menu;
        for (int i = 0; i < SLOTS.length; i++) {
            SlotAccessor slot = (SlotAccessor) menu.getSlot(i);
            slot.cosmiocraft$setX(SLOTS[i][0]);
            slot.cosmiocraft$setY(SLOTS[i][1]);
        }
    }

    public static void register() {
        NeoForge.EVENT_BUS.addListener(EventPriority.LOWEST, false, ScreenEvent.Opening.class, event -> {
            if (event.getNewScreen() != null && event.getNewScreen().getClass() == GrindstoneScreen.class) {
                GrindstoneScreen game = (GrindstoneScreen) event.getNewScreen();
                // The game has not set its own window up yet, so that one does not know the game or the player.
                event.setNewScreen(new GrindstoneWindow(game.getMenu(),
                        Minecraft.getInstance().player.getInventory(), game.getTitle()));
            }
        });
    }

    private static ResourceLocation picture(String path) {
        return ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, path);
    }

    @Override
    protected void init() {
        super.init();
        for (int i = 0; i < ROWS; i++) {
            buttons[i] = addRenderableWidget(new RowButton(leftPos + LIST_X, topPos + LIST_Y + i * ROW_HEIGHT, i));
        }
        refresh();
    }

    @Override
    public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        refresh();
        super.render(graphics, mouseX, mouseY, partialTick);
    }

    @Override
    protected void renderBg(GuiGraphics graphics, float partialTick, int mouseX, int mouseY) {
        graphics.blit(BACKGROUND, leftPos, topPos, 0, 0, imageWidth, imageHeight);
        Slot upper = menu.getSlot(GrindstoneMenu.INPUT_SLOT);
        Slot lower = menu.getSlot(GrindstoneMenu.ADDITIONAL_SLOT);
        if (!lower.hasItem()) {
            graphics.blitSprite(BOOK, leftPos + lower.x, topPos + lower.y, 16, 16);
        } else if (!upper.hasItem() && !BookTransfer.isPlainBook(lower.getItem())) {
            graphics.blitSprite(BOOK, leftPos + upper.x, topPos + upper.y, 16, 16);
        }
        if (hidden() > 0) {
            graphics.blitSprite(SCROLLER, leftPos + scrollerX(), topPos + LIST_Y
                    + first * (LIST_HEIGHT - SCROLLER_HEIGHT) / hidden(), SCROLLER_WIDTH, SCROLLER_HEIGHT);
        }
        Component hint = hint(upper.getItem(), lower.getItem());
        if (hint != null) {
            graphics.drawWordWrap(font, hint, leftPos + LIST_X + HINT_MARGIN, topPos + LIST_Y + HINT_MARGIN - 1,
                    LIST_WIDTH - 2 * HINT_MARGIN, TEXT);
        }
    }

    /** What the grindstone does with the two items, where there is nothing to choose; null while there is. */
    private Component hint(ItemStack upper, ItemStack lower) {
        if (choice.cosmiocraft$giver() >= 0) {
            return null;
        }
        String key;
        ItemStack single = lower.isEmpty() || BookTransfer.isPlainBook(lower) ? upper
                : upper.isEmpty() || BookTransfer.isPlainBook(upper) ? lower : ItemStack.EMPTY;
        if (BookTransfer.hasOnlyCurses(single)) {
            key = "only_curses";
        } else if (menu.getSlot(GrindstoneMenu.RESULT_SLOT).hasItem()) {
            key = upper.isEmpty() || lower.isEmpty() ? "removes" : "repairs";
        } else if (upper.isEmpty() && lower.isEmpty()) {
            key = "empty";
        } else if (upper.isEmpty() || lower.isEmpty()) {
            key = BookTransfer.isPlainBook(upper) || BookTransfer.isPlainBook(lower) ? "book_alone" : "plain";
        } else {
            key = BookTransfer.isPlainBook(upper) || BookTransfer.isPlainBook(lower) ? "plain" : "no_match";
        }
        return Component.translatable("cosmiocraft.grindstone." + key);
    }

    /** Fills the list anew when the item or its enchantments have changed. */
    private void refresh() {
        int giver = choice.cosmiocraft$giver();
        ItemEnchantments now = giver < 0 ? ItemEnchantments.EMPTY
                : EnchantmentHelper.getEnchantmentsForCrafting(menu.getSlot(giver).getItem());
        if (!now.equals(listed)) {
            listed = now;
            rows = EnchantmentRows.of(now, minecraft.level.registryAccess());
            first = 0;
            scrolling = false;
        }
        for (RowButton button : buttons) {
            button.refresh();
        }
    }

    /** How many rows are outside the list's panel. */
    private int hidden() {
        return Math.max(0, rows.size() - ROWS);
    }

    private int scrollerX() {
        return LIST_X + LIST_WIDTH - SCROLLER_WIDTH;
    }

    private void scrollTo(int row) {
        first = Mth.clamp(row, 0, hidden());
        refresh();
    }

    private void press(Row row) {
        int id = BookChoice.ALL;
        if (!row.isAll()) {
            id = minecraft.level.registryAccess().registryOrThrow(Registries.ENCHANTMENT)
                    .getId(row.enchantment().value());
        }
        if (menu.clickMenuButton(minecraft.player, id)) {
            minecraft.gameMode.handleInventoryButtonClick(menu.containerId, id);
        }
    }

    private boolean goes(Row row) {
        return row.isAll() ? rows.stream().allMatch(other -> other.isAll() || !other.canGo() || goes(other))
                : choice.cosmiocraft$goes(row.enchantment());
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        if (button == 0 && hidden() > 0 && isHovering(scrollerX(), LIST_Y, SCROLLER_WIDTH, LIST_HEIGHT, mouseX, mouseY)) {
            scrolling = true;
            dragTo(mouseY);
            return true;
        }
        return super.mouseClicked(mouseX, mouseY, button);
    }

    @Override
    public boolean mouseDragged(double mouseX, double mouseY, int button, double dragX, double dragY) {
        if (scrolling && button == 0) {
            dragTo(mouseY);
            return true;
        }
        return super.mouseDragged(mouseX, mouseY, button, dragX, dragY);
    }

    @Override
    public boolean mouseReleased(double mouseX, double mouseY, int button) {
        if (button == 0) {
            scrolling = false;
        }
        return super.mouseReleased(mouseX, mouseY, button);
    }

    private void dragTo(double mouseY) {
        double way = (mouseY - topPos - LIST_Y - SCROLLER_HEIGHT / 2.0) / (LIST_HEIGHT - SCROLLER_HEIGHT);
        scrollTo((int) Math.round(Mth.clamp(way, 0, 1) * hidden()));
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
        if (hidden() > 0 && isHovering(LIST_X, LIST_Y, LIST_WIDTH, LIST_HEIGHT, mouseX, mouseY)) {
            scrollTo(first - (int) Math.signum(scrollY));
            return true;
        }
        return super.mouseScrolled(mouseX, mouseY, scrollX, scrollY);
    }

    /** The arrow keys go on through the whole list: at its last row in view, the list moves by one. */
    @Override
    public boolean keyPressed(int keyCode, int scanCode, int modifiers) {
        if (keyCode == GLFW.GLFW_KEY_DOWN && getFocused() == buttons[ROWS - 1] && first < hidden()) {
            scrollTo(first + 1);
            return true;
        }
        if (keyCode == GLFW.GLFW_KEY_UP && getFocused() == buttons[0] && first > 0) {
            scrollTo(first - 1);
            return true;
        }
        return super.keyPressed(keyCode, scanCode, modifiers);
    }

    /** One of the list's places. The row it shows changes as the list is scrolled. */
    private final class RowButton extends AbstractButton {
        private final int place;
        private Row row;
        private boolean goes;

        RowButton(int x, int y, int place) {
            super(x, y, LIST_WIDTH, ROW_HEIGHT, Component.empty());
            this.place = place;
        }

        void refresh() {
            Row now = first + place < rows.size() ? rows.get(first + place) : null;
            visible = now != null;
            if (now == null) {
                row = null;
                setTooltip(null);
                return;
            }
            setWidth(hidden() > 0 ? LIST_WIDTH - SCROLLER_WIDTH - 1 : LIST_WIDTH);
            boolean chosen = goes(now);
            if (now.equals(row) && chosen == goes) {
                return;
            }
            row = now;
            goes = chosen;
            setMessage(fullName());
            setTooltip(Tooltip.create(description()));
        }

        private Component fullName() {
            Component level = row.levelName();
            return level.getString().isEmpty() ? row.name()
                    : row.name().copy().append(CommonComponents.SPACE).append(level);
        }

        /** The name in full, what the enchantment does where a mod says so, and what happens to it here. */
        private Component description() {
            if (row.isAll()) {
                return Component.translatable(
                        goes ? "cosmiocraft.grindstone.all.none" : "cosmiocraft.grindstone.all.choose");
            }
            MutableComponent text = fullName().copy();
            if (!row.canGo()) {
                text.withStyle(ChatFormatting.RED);
            }
            Holder<Enchantment> enchantment = row.enchantment();
            enchantment.unwrapKey().map(key -> key.location().toLanguageKey("enchantment", "desc")).filter(I18n::exists)
                    .ifPresent(key -> text.append("\n")
                            .append(Component.translatable(key).withStyle(ChatFormatting.GRAY)));
            String fate = !row.canGo() ? "curse" : goes ? "goes" : "stays";
            return text.append("\n").append(Component.translatable("cosmiocraft.grindstone." + fate)
                    .withStyle(ChatFormatting.BLUE));
        }

        @Override
        public void onPress() {
            if (row != null && row.canGo()) {
                press(row);
            }
        }

        @Override
        public void playDownSound(net.minecraft.client.sounds.SoundManager sounds) {
            if (row != null && row.canGo()) {
                super.playDownSound(sounds);
            }
        }

        @Override
        protected void renderWidget(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
            if (row == null) {
                return;
            }
            boolean canGo = row.canGo();
            // A row that was clicked keeps the focus: it is marked only while the keys are in use, as the game does.
            if (canGo && (isHovered() || isFocused() && minecraft.getLastInputType().isKeyboard())) {
                graphics.blitSprite(ROW, getX(), getY(), getWidth(), getHeight());
            }
            if (canGo) {
                graphics.blitSprite(goes ? BOX_TICKED : BOX, getX() + 2, getY() + 2, BOX_SIZE, BOX_SIZE);
            }
            int color = !canGo ? (Look.on() ? 0xFF5555 : 0xA01010) : goes ? TEXT : Look.on() ? 0x8EA3CF : 0x4C4C4C;
            Component level = row.levelName();
            int right = getX() + getWidth() - 2 - font.width(level);
            int left = getX() + BOX_SIZE + 5;
            graphics.drawString(font, level, right, getY() + 3, color, false);
            graphics.drawString(font, cut(font, row.name().getString(), right - left - 2), left, getY() + 3, color, false);
        }

        private static String cut(Font font, String name, int width) {
            if (font.width(name) <= width) {
                return name;
            }
            return font.plainSubstrByWidth(name, width - font.width(CommonComponents.ELLIPSIS)).stripTrailing()
                    + CommonComponents.ELLIPSIS.getString();
        }

        @Override
        protected MutableComponent createNarrationMessage() {
            return Component.translatable("gui.narrate.checkbox", getMessage());
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            defaultButtonNarrationText(output);
        }
    }
}
