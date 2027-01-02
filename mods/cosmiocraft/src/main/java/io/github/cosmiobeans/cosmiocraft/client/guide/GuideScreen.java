package io.github.cosmiobeans.cosmiocraft.client.guide;

import io.github.cosmiobeans.cosmiocraft.client.menu.MenuSpace;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage.Kind;
import io.github.cosmiobeans.cosmiocraft.guide.MobHomes;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import javax.annotation.Nullable;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.ConfirmLinkScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.options.controls.KeyBindsScreen;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.util.Mth;
import net.minecraft.world.item.ItemStack;
import net.neoforged.fml.ModList;
import org.lwjgl.glfw.GLFW;

/**
 * The Guide's window: a field for a question, the pages that answer it in a list on the left, and the chosen one beside
 * it. While a question is being written its best page shows at once. Before anything is asked, the list has the pages
 * looked at last and then the Guide's own notes. Laid out in the menus' units ({@link MenuSpace}).
 */
final class GuideScreen extends Screen {
    private static final int WIDE = 508;
    private static final int HIGH = 308;
    private static final int LIST_WIDE = 168;
    private static final int ROW = 29;
    /** The room for a page's name in the list, beside its picture. */
    private static final int NAME_WIDE = LIST_WIDE - 34 - 8;
    private static final int LIST_TOP = 34;
    private static final int PAGE_LEFT = LIST_WIDE + 12;
    private static final int PAGE_WIDE = WIDE - PAGE_LEFT - 12;
    private static final int PAGE_TOP = 38;
    private static final int FOOT = 34;
    private static final int FIELD_TOP = 11;
    private static final int FIELD_HIGH = 18;
    private static final int MOST_FOUND = 40;
    private static final int MOST_LETTERS = 120;
    private static final int MOST_LOOKED_AT = 6;
    private static final int WHEEL = 22;
    private static final String EMI = "dev.emi.emi.";
    private static final String PONDER = "net.createmod.ponder.";
    private static final String GUIDEME = "guideme.";
    private static final String QUEST_BOOK = "dev.ftb.mods.ftblibrary.ui.";

    /** The pages opened last, newest first, by kind and id, and the last question: both are there again next time. */
    private static final Deque<GuidePage> LOOKED_AT = new ArrayDeque<>();
    private static String lastQuestion = "";
    @Nullable
    private static GuidePage lastShown;

    private final MenuSpace space = new MenuSpace();
    private final GuideBook book;
    @Nullable
    private final Screen over;
    private final List<GuideButton> buttons = new ArrayList<>();
    private final Deque<GuidePage> back = new ArrayDeque<>();
    private EditBox field;
    private String asked = "";
    private List<GuidePage> list = List.of();
    private int chosen = -1;
    @Nullable
    private GuidePage shown;
    @Nullable
    private GuidePageView view;
    private double listMoved;
    private double pageMoved;
    private int left;
    private int top;
    private int version;
    @Nullable
    private MobHomes homes;
    @Nullable
    private Object recipes;

    GuideScreen(GuideBook book, @Nullable Screen over, @Nullable GuidePage page) {
        super(Guide.title());
        this.book = book;
        this.over = over;
        shown = page;
    }

    @Nullable
    Screen over() {
        return over;
    }

    @Override
    protected void init() {
        space.fit(minecraft, WIDE + 24);
        left = (space.width() - WIDE) / 2;
        top = Math.max(4, (space.height() - HIGH) / 2);
        boolean first = field == null;
        if (first && shown == null) {
            // As it was left: what was asked last is there to go on with.
            asked = lastQuestion;
            shown = lastShown;
        }
        field = new EditBox(font, left + PAGE_LEFT + 6, top + FIELD_TOP + 5, PAGE_WIDE - 12, 10, field,
                Component.translatable("cosmiocraft.guide.search"));
        field.setBordered(false);
        field.setMaxLength(MOST_LETTERS);
        field.setTextColor(GuideLook.TITLE & 0xFFFFFF);
        field.setValue(asked);
        field.setResponder(this::ask);
        if (first) {
            // The first letter typed replaces the last question.
            field.moveCursorToEnd(false);
            field.setHighlightPos(0);
        }
        addRenderableWidget(field);
        setInitialFocus(field);
        version = book.version();
        homes = GuideBook.homes();
        recipes = recipes();
        find(asked);
        if (shown != null) {
            chosen = list.indexOf(shown);
            lay();
        } else {
            choose(asked.isBlank() ? -1 : 0);
        }
    }

    /** The question changed. */
    private void ask(String question) {
        if (question.equals(asked)) {
            // The field also tells when only the place in it changed.
            return;
        }
        asked = question;
        listMoved = 0;
        back.clear();
        find(question);
        choose(question.isBlank() ? -1 : 0);
    }

    private void find(String question) {
        if (!question.isBlank()) {
            list = book.search(question, MOST_FOUND);
            return;
        }
        List<GuidePage> pages = new ArrayList<>(LOOKED_AT);
        book.noteList().stream().filter(note -> !pages.contains(note)).forEach(pages::add);
        list = pages;
    }

    private void choose(int row) {
        chosen = row < list.size() ? row : -1;
        show(chosen < 0 ? null : list.get(chosen));
        if (chosen >= 0) {
            int from = chosen * ROW;
            listMoved = Mth.clamp(listMoved, from + ROW - listRoom(), from);
        }
        listMoved = Mth.clamp(listMoved, 0, mostListMoved());
    }

    private void show(@Nullable GuidePage page) {
        shown = page;
        pageMoved = 0;
        lay();
    }

    /** Lays out the page that shows and puts its buttons below it. */
    private void lay() {
        buttons.forEach(this::removeWidget);
        buttons.clear();
        if (shown != null) {
            buttons(shown);
        }
        if (!back.isEmpty()) {
            button("back", false, this::goBack);
        }
        int x = left + PAGE_LEFT + 1;
        for (GuideButton button : buttons) {
            button.setPosition(x, top + HIGH - 25);
            x += button.getWidth() + 8;
            addRenderableWidget(button);
        }
        GuidePage page = shown != null ? shown : asked.isBlank() ? book.start() : null;
        view = page == null ? null : new GuidePageView(book, page, font, PAGE_WIDE - 4, pageRoom());
    }

    /** The player left the world: its pages are of no use in the next one. */
    static void forget() {
        LOOKED_AT.clear();
        lastQuestion = "";
        lastShown = null;
    }

    private void button(String label, boolean main, Runnable action) {
        buttons.add(new GuideButton(Component.translatable("cosmiocraft.guide.button." + label), main, action));
    }

    private void buttons(GuidePage page) {
        ModList mods = ModList.get();
        String item = "";
        switch (page.kind()) {
            case QUEST -> quest(page.id());
            case NOTE -> {
                GuideTexts.Note note = book.note(page.id());
                if (note != null) {
                    quest(note.quest());
                }
            }
            case ITEM -> item = page.id();
            case SCENE -> {
                item = page.picture();
                if (Scenes.has(item)) {
                    scene(item, true);
                }
            }
            case MANUAL -> {
                String[] at = page.id().split(" ", 3);
                if (mods.isLoaded("guideme") && at.length > 1) {
                    button("manual", true, () -> Guide.leave(this, GUIDEME,
                            () -> ManualPages.open(ResourceLocation.parse(at[0]), ResourceLocation.parse(at[1]))));
                }
            }
            case MOD -> {
                GuideTexts.Mod mod = book.mod(page.id());
                if (mod != null && !mod.link().isEmpty()) {
                    button("page", true, () -> ConfirmLinkScreen.confirmLinkNow(this, mod.link()));
                }
            }
            case KEY -> button("keys", true, () -> minecraft.setScreen(new KeyBindsScreen(this, minecraft.options)));
            default -> {
            }
        }
        ItemStack stack = GuidePicture.item(item);
        if (!stack.isEmpty() && mods.isLoaded("emi")) {
            if (GuideRecipes.hasRecipes(stack)) {
                button("recipes", buttons.isEmpty(), () -> Guide.leave(this, EMI, () -> GuideRecipes.show(stack, false)));
            }
            if (page.kind() == Kind.ITEM && GuideRecipes.hasUses(stack)) {
                button("uses", buttons.isEmpty(), () -> Guide.leave(this, EMI, () -> GuideRecipes.show(stack, true)));
            }
        }
        if (page.kind() == Kind.ITEM && Scenes.has(page.id())) {
            scene(page.id(), false);
        }
    }

    private void quest(String id) {
        if (!id.isEmpty() && ModList.get().isLoaded("ftbquests") && QuestPages.canOpen(id)) {
            button("quest", true, () -> {
                if (QuestPages.closesContainer()) {
                    // The Guide was opened in a chest's window: the book takes its place for good.
                    remember();
                    QuestPages.open(id);
                } else {
                    Guide.leave(this, QUEST_BOOK, () -> QuestPages.open(id));
                }
            });
        }
    }

    private void scene(String item, boolean main) {
        button("scene", main, () -> Guide.leave(this, PONDER, () -> Scenes.show(item)));
    }

    /** A click on an item in a page: its own page, with a way back. */
    private void follow(ItemStack stack) {
        GuidePage page = book.page(stack.getItem());
        if (page != null && !page.equals(shown)) {
            if (shown != null) {
                back.push(shown);
            }
            chosen = list.indexOf(page);
            show(page);
        }
    }

    private void goBack() {
        GuidePage page = back.pop();
        chosen = list.indexOf(page);
        show(page);
        setFocused(field);
    }

    /** The page that shows is one the player has looked at: they chose it, used it or closed the window on it. */
    private void remember() {
        if (shown != null) {
            LOOKED_AT.remove(shown);
            LOOKED_AT.push(shown);
            while (LOOKED_AT.size() > MOST_LOOKED_AT) {
                LOOKED_AT.removeLast();
            }
        }
    }

    @Override
    public void removed() {
        remember();
        lastQuestion = asked;
        lastShown = shown;
    }

    @Override
    public void onClose() {
        minecraft.setScreen(over);
    }

    @Override
    public boolean isPauseScreen() {
        return over != null && over.isPauseScreen();
    }

    @Override
    public void tick() {
        if (version != book.version()) {
            // The items and mobs have joined the pages.
            version = book.version();
            find(asked);
            if (shown == null && !asked.isBlank()) {
                choose(0);
            } else if (shown == null || !back.isEmpty()) {
                chosen = shown == null ? -1 : list.indexOf(shown);
                lay();
            } else if (chosen == 0 && !list.isEmpty()) {
                choose(0);
            } else {
                chosen = list.indexOf(shown);
                lay();
            }
        } else if (homes != GuideBook.homes() || recipes != recipes()) {
            // The page that shows gets the line with a mob's homes, or an item's recipe and its buttons.
            homes = GuideBook.homes();
            recipes = recipes();
            lay();
        }
    }

    @Nullable
    private static Object recipes() {
        return ModList.get().isLoaded("emi") ? GuideRecipes.all() : null;
    }

    private int listRoom() {
        return HIGH - LIST_TOP - 6;
    }

    private double mostListMoved() {
        return Math.max(0, list.size() * ROW - listRoom());
    }

    private int pageRoom() {
        return HIGH - PAGE_TOP - (buttons.isEmpty() ? 8 : FOOT);
    }

    private double mostPageMoved() {
        return view == null ? 0 : Math.max(0, view.height() - pageRoom());
    }

    @Override
    public void render(GuiGraphics graphics, int mouseX, int mouseY, float partialTick) {
        renderBackground(graphics, mouseX, mouseY, partialTick);
        pageMoved = Mth.clamp(pageMoved, 0, mostPageMoved());
        space.begin(graphics);
        double x = space.toUnits((double) mouseX);
        double y = space.toUnits((double) mouseY);
        int right = left + WIDE;
        int bottom = top + HIGH;
        graphics.fill(left - 1, top - 1, right + 1, bottom + 1, GuideLook.OUTLINE);
        int moved = (int) Math.round(pageMoved);
        int starry = view == null || view.starry() == 0 ? 0 : PAGE_TOP + view.starry();
        GuideLook.night(graphics, left, top, left + LIST_WIDE, bottom, 0, 0);
        GuideLook.night(graphics, left + LIST_WIDE, top, right, bottom, starry, moved);
        graphics.fill(left, top, left + LIST_WIDE, bottom, GuideLook.LIST);
        graphics.fill(left + LIST_WIDE, top, left + LIST_WIDE + 1, bottom, GuideLook.LINE);
        GuideLook.grass(graphics, left, top, right);
        graphics.drawString(font, getTitle(), left + 10, top + FIELD_TOP + 5, GuideLook.TITLE, true);

        int fieldRight = left + PAGE_LEFT + PAGE_WIDE;
        graphics.fill(left + PAGE_LEFT - 1, top + FIELD_TOP - 1, fieldRight, top + FIELD_TOP + FIELD_HIGH, GuideLook.OUTLINE);
        graphics.fill(left + PAGE_LEFT, top + FIELD_TOP, fieldRight + 1, top + FIELD_TOP + FIELD_HIGH + 1, GuideLook.LINE);
        graphics.fill(left + PAGE_LEFT, top + FIELD_TOP, fieldRight, top + FIELD_TOP + FIELD_HIGH, GuideLook.FIELD);

        if (field.getValue().isEmpty()) {
            // The field itself shows its hint only without the focus, which it always has here.
            graphics.drawString(font, field.getMessage(), field.getX() + 8, field.getY(), GuideLook.DIM, true);
        }
        drawList(graphics, x, y);
        GuidePageView.Slot over = drawPage(graphics, x, y, moved);
        for (var widget : renderables) {
            widget.render(graphics, (int) Math.floor(x), (int) Math.floor(y), partialTick);
        }
        space.end(graphics);
        if (over != null && over.question().isEmpty()) {
            graphics.renderTooltip(font, over.stack(), mouseX, mouseY);
        }
    }

    private void drawList(GuiGraphics graphics, double mouseX, double mouseY) {
        int from = top + LIST_TOP;
        int to = from + listRoom();
        if (list.isEmpty() && !asked.isBlank()) {
            words(graphics, Component.translatable("cosmiocraft.guide." + (book.reading() ? "reading" : "nothing")), left + 10, from + 4, LIST_WIDE - 20, GuideLook.DIM);
            return;
        }
        space.cut(graphics, left, from, left + LIST_WIDE, to);
        int moved = (int) Math.round(listMoved);
        int over = rowAt(mouseX, mouseY);
        for (int i = moved / ROW; i < list.size() && i * ROW - moved < listRoom(); i++) {
            GuidePage page = list.get(i);
            int y = from + i * ROW - moved;
            if (i == chosen || i == over) {
                graphics.fill(left, y, left + LIST_WIDE, y + ROW - 2, i == chosen ? GuideLook.CHOSEN : GuideLook.OVER);
            }
            sign(graphics, page, left + 9, y + 4, i == chosen);
            List<FormattedCharSequence> name = font.split(Component.literal(page.title()), NAME_WIDE);
            if (name.size() == 1) {
                graphics.drawString(font, name.get(0), left + 34, y + 5, GuideLook.TITLE, true);
                graphics.drawString(font, shortened(from(page)), left + 34, y + 15, GuideLook.DIM, true);
            } else if (name.size() == 2) {
                // A long name takes both lines: what it says is worth more than where it is from.
                graphics.drawString(font, name.get(0), left + 34, y + 5, GuideLook.TITLE, true);
                graphics.drawString(font, name.get(1), left + 34, y + 15, GuideLook.TITLE, true);
            } else {
                int first = font.getSplitter().plainIndexAtWidth(page.title(), NAME_WIDE, net.minecraft.network.chat.Style.EMPTY);
                int space = page.title().lastIndexOf(' ', first);
                int to2 = space > 0 ? space : first;
                graphics.drawString(font, page.title().substring(0, to2), left + 34, y + 5, GuideLook.TITLE, true);
                graphics.drawString(font, shortened(page.title().substring(to2).strip()), left + 34, y + 15, GuideLook.TITLE, true);
            }
        }
        space.uncut(graphics);
        bar(graphics, left + LIST_WIDE - 3, from, listRoom(), list.size() * ROW, moved);
    }

    private void sign(GuiGraphics graphics, GuidePage page, int x, int y, boolean lit) {
        if (page.kind() == Kind.KEY) {
            String name = book.shortKeyName(page.id(), font, 14);
            GuideLook.key(graphics, x, y, 18, 18, 4);
            graphics.drawString(font, name, x + (19 - font.width(name)) / 2, y + 4, GuideLook.TITLE, false);
            return;
        }
        GuideLook.slot(graphics, x, y, GuidePicture.sign(page, book), lit);
        GuidePicture.effect(page.picture()).ifPresent(sign -> graphics.blit(x + 1, y + 1, 0, 16, 16, sign));
    }

    /** What stands below a page's name in the list: its mod for what a mod brings, and its kind for the rest. */
    private String from(GuidePage page) {
        return switch (page.kind()) {
            case MOB -> GuideReader.modName(page.id().substring(0, page.id().indexOf(':')));
            case ITEM -> page.source();
            case EFFECT -> Component.translatable("cosmiocraft.guide.kind."
                    + (page.picture().startsWith(GuidePage.EFFECT) ? "effect" : "enchantment")).getString();
            default -> Component.translatable("cosmiocraft.guide.kind." + page.kind().name().toLowerCase(java.util.Locale.ROOT)).getString();
        };
    }

    private FormattedCharSequence shortened(String text) {
        String fits = font.width(text) <= NAME_WIDE ? text
                : font.plainSubstrByWidth(text, NAME_WIDE - font.width("\u2026")).stripTrailing() + "\u2026";
        return Component.literal(fits).getVisualOrderText();
    }

    @Nullable
    private GuidePageView.Slot drawPage(GuiGraphics graphics, double mouseX, double mouseY, int moved) {
        int x = left + PAGE_LEFT + 1;
        int y = top + PAGE_TOP;
        int room = pageRoom();
        if (view == null) {
            words(graphics, Component.translatable("cosmiocraft.guide.nothing_more"), x, y + 4, PAGE_WIDE - 4, GuideLook.TEXT);
            return null;
        }
        boolean inside = mouseY >= y && mouseY < y + room;
        // Up to the field, not to the page's first line: a mob's wings may reach above it.
        space.cut(graphics, left + LIST_WIDE + 1, top + FIELD_TOP + FIELD_HIGH + 1, left + WIDE, y + room);
        view.draw(graphics, x, y - moved, inside ? mouseX : -1, inside ? mouseY : -1);
        space.uncut(graphics);
        bar(graphics, left + WIDE - 4, y, room, view.height(), moved);
        return inside ? view.slotAt(mouseX - x, mouseY - y + moved) : null;
    }

    private void words(GuiGraphics graphics, Component text, int x, int y, int room, int color) {
        for (FormattedCharSequence line : font.split(text, room)) {
            graphics.drawString(font, line, x, y, color, true);
            y += 11;
        }
    }

    /** A thin bar beside what is longer than its place: where in it the part is that shows. */
    private static void bar(GuiGraphics graphics, int x, int y, int room, int whole, int moved) {
        if (whole > room) {
            int high = Math.max(12, room * room / whole);
            int at = y + (room - high) * moved / (whole - room);
            graphics.fill(x, at, x + 2, at + high, GuideLook.LINE);
        }
    }

    private int rowAt(double x, double y) {
        int from = top + LIST_TOP;
        if (x < left || x >= left + LIST_WIDE || y < from || y >= from + listRoom()) {
            return -1;
        }
        int row = (int) ((y - from + Math.round(listMoved)) / ROW);
        return row < list.size() ? row : -1;
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        double x = space.toUnits(mouseX);
        double y = space.toUnits(mouseY);
        if (super.mouseClicked(x, y, button)) {
            return true;
        }
        int row = rowAt(x, y);
        int fromPage = top + PAGE_TOP;
        if (button == GLFW.GLFW_MOUSE_BUTTON_LEFT && row >= 0) {
            click();
            back.clear();
            choose(row);
            remember();
            return true;
        }
        if (button == GLFW.GLFW_MOUSE_BUTTON_LEFT && view != null && y >= fromPage && y < fromPage + pageRoom()) {
            GuidePageView.Slot slot = view.slotAt(x - left - PAGE_LEFT - 1, y - fromPage + Math.round(pageMoved));
            if (slot != null) {
                click();
                if (slot.question().isEmpty()) {
                    follow(slot.stack());
                } else {
                    field.setValue(slot.question());
                }
                return true;
            }
        }
        return false;
    }

    private void click() {
        minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, 1));
        setFocused(field);
    }

    @Override
    public boolean mouseReleased(double mouseX, double mouseY, int button) {
        return super.mouseReleased(space.toUnits(mouseX), space.toUnits(mouseY), button);
    }

    @Override
    public boolean mouseDragged(double mouseX, double mouseY, int button, double dragX, double dragY) {
        return super.mouseDragged(space.toUnits(mouseX), space.toUnits(mouseY), button, space.toUnits(dragX), space.toUnits(dragY));
    }

    @Override
    public boolean mouseScrolled(double mouseX, double mouseY, double scrollX, double scrollY) {
        if (space.toUnits(mouseX) < left + LIST_WIDE) {
            listMoved = Mth.clamp(listMoved - scrollY * ROW, 0, mostListMoved());
        } else {
            pageMoved = Mth.clamp(pageMoved - scrollY * WHEEL, 0, mostPageMoved());
        }
        return true;
    }

    /** Whether a key is none that writes: the Guide's own key closes its window only then. */
    static boolean writesNothing(int key) {
        return key > GLFW.GLFW_KEY_WORLD_2;
    }

    @Override
    public boolean keyPressed(int key, int scan, int modifiers) {
        switch (key) {
            case GLFW.GLFW_KEY_DOWN, GLFW.GLFW_KEY_UP -> {
                int to = Mth.clamp(chosen + (key == GLFW.GLFW_KEY_DOWN ? 1 : -1), 0, list.size() - 1);
                if (!list.isEmpty() && to != chosen) {
                    back.clear();
                    choose(to);
                }
                return true;
            }
            case GLFW.GLFW_KEY_PAGE_DOWN, GLFW.GLFW_KEY_PAGE_UP -> {
                int by = pageRoom() - 2 * WHEEL;
                pageMoved = Mth.clamp(pageMoved + (key == GLFW.GLFW_KEY_PAGE_DOWN ? by : -by), 0, mostPageMoved());
                return true;
            }
            default -> {
                return super.keyPressed(key, scan, modifiers);
            }
        }
    }

    @Override
    public boolean charTyped(char letter, int modifiers) {
        // Letters always go into the question, also after a button was used.
        setFocused(field);
        return super.charTyped(letter, modifiers);
    }
}
