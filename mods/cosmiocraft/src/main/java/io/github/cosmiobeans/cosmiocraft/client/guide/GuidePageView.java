package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.mojang.blaze3d.vertex.PoseStack;
import io.github.cosmiobeans.cosmiocraft.PlaceNames;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.MobHomes;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.List;
import java.util.stream.IntStream;
import javax.annotation.Nullable;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FormattedText;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.item.ItemStack;
import net.neoforged.fml.ModList;

/**
 * One page of the Guide, laid out for its place in the window: the name in large letters with its picture beside it,
 * the text below and, in slots, the items it is about. All positions count from the page's own top, so the window can
 * move it up and down. Made once for each page shown.
 */
final class GuidePageView {
    private static final int LINE = 11;
    private static final int TITLE_LINE = 20;
    private static final int PARAGRAPH = 5;
    private static final int GAP = 12;
    private static final int PICTURE_WIDE = 176;
    /** As high as leaves room for the text and the items below it, between these. */
    private static final int PICTURE_HIGH = 140;
    private static final int PICTURE_LOW = 92;
    private static final int PICTURE_STEP = 16;
    /** The page that shows before anything was asked. */
    static final String START = "start";
    /** What it offers to ask, each with the item that stands beside it. */
    private static final List<String> EXAMPLES = List.of("ae2:certus_quartz_crystal", "minecraft:spider_eye",
            "minecraft:wheat", "minecraft:recovery_compass");
    private static final int SLOT = 20;
    /** A row of slots shows this many items; the rest is a count. */
    private static final int MOST_SLOTS = 14;
    private static final int MOST_PLACES = 8;
    /** A mob that is in this share of a dimension's biomes lives in most of it. */
    private static final float MOST_OF = 0.6F;

    private static final char KEY_STARTS = '\uE000';
    private static final char KEY_ENDS = '\uE001';

    /** An item in a slot, and the question that a click on it asks, or none. */
    record Slot(int x, int y, ItemStack stack, String question, int wide) {
        Slot(int x, int y, ItemStack stack) {
            this(x, y, stack, "", 18);
        }

        boolean has(double atX, double atY) {
            return atX >= x && atX < x + wide && atY >= y && atY < y + 18;
        }
    }

    private record Line(int x, int y, FormattedCharSequence text, int color, int times) {
    }

    private final GuideBook book;
    private final GuidePage page;
    private final Font font;
    private final int width;
    private final GuidePicture picture;
    private final List<Line> lines = new ArrayList<>();
    private final List<Slot> slots = new ArrayList<>();
    private int pictureTop;
    private int pictureHigh;
    private int height;

    GuidePageView(GuideBook book, GuidePage page, Font font, int width, int room) {
        this.book = book;
        this.page = page;
        this.font = font;
        this.width = width;
        picture = new GuidePicture(page);
        int high = PICTURE_HIGH;
        lay(high);
        while (height > room && !picture.isEmpty() && high > PICTURE_LOW) {
            high -= PICTURE_STEP;
            lay(high);
        }
    }

    GuidePage page() {
        return page;
    }

    int height() {
        return height;
    }

    /** How far down the stars go: behind the picture, never behind the text. */
    int starry() {
        return pictureTop + pictureHigh;
    }

    List<Slot> slots() {
        return slots;
    }

    private void lay(int high) {
        lines.clear();
        slots.clear();
        boolean shown = !picture.isEmpty();
        int beside = shown ? width - PICTURE_WIDE - 4 : width;
        boolean fits = !shown || java.util.Arrays.stream(page.title().split(" ")).allMatch(word -> 2 * font.width(word) <= beside);
        int y = 2;
        for (FormattedCharSequence line : font.split(FormattedText.of(page.title()), (fits ? beside : width) / 2)) {
            lines.add(new Line(0, y, line, GuideLook.TITLE, 2));
            y += TITLE_LINE;
        }
        pictureTop = fits ? 0 : y;
        pictureHigh = shown ? high : 0;
        y = text(Component.literal(page.source()), 0, y, beside, GuideLook.DIM);
        if (page.kind() == GuidePage.Kind.QUEST && ModList.get().isLoaded("ftbquests") && QuestPages.isDone(page.id())) {
            y = text(Component.translatable("cosmiocraft.guide.done"), 0, y, beside, GuideLook.KEY_IN_TEXT);
        }
        y = Math.max(y, pictureTop + pictureHigh) + (page.text().isBlank() ? PARAGRAPH - GAP : 0) + 10;
        for (String paragraph : page.text(key -> KEY_STARTS + book.keyName(key) + KEY_ENDS).split("\n")) {
            if (!paragraph.isBlank()) {
                y = text(styled(paragraph), 0, y, width, GuideLook.TEXT) + PARAGRAPH;
            }
        }
        height = facts(y - PARAGRAPH + GAP);
    }

    private int text(FormattedText text, int x, int y, int room, int color) {
        for (FormattedCharSequence line : font.split(text, room)) {
            lines.add(new Line(x, y, line, color, 1));
            y += LINE;
        }
        return y;
    }

    /** A paragraph with the keys in their own color. */
    private static FormattedText styled(String paragraph) {
        List<FormattedText> parts = new ArrayList<>();
        for (String part : paragraph.split("(?=" + KEY_STARTS + ")|(?<=" + KEY_ENDS + ")")) {
            if (!part.isEmpty() && part.charAt(0) == KEY_STARTS) {
                parts.add(FormattedText.of(part.substring(1, part.length() - 1), Style.EMPTY.withColor(GuideLook.KEY_IN_TEXT)));
            } else {
                parts.add(FormattedText.of(part));
            }
        }
        return FormattedText.composite(parts);
    }

    /** What the page says in items, by its kind. */
    private int facts(int y) {
        switch (page.kind()) {
            case NOTE -> {
                if (page.id().equals(START)) {
                    return examples(y);
                }
                GuideTexts.Note note = book.note(page.id());
                if (note != null) {
                    y = items("items", stacks(note.items()), y);
                }
            }
            case QUEST -> {
                if (ModList.get().isLoaded("ftbquests")) {
                    y = items("asks", QuestPages.asks(page.id()), y);
                }
            }
            case ITEM -> {
                ItemStack item = GuidePicture.item(page.id());
                if (!item.isEmpty() && ModList.get().isLoaded("emi")) {
                    y = items("made_from", GuideRecipes.madeFrom(item), y);
                }
            }
            case MOB -> {
                GuideReader.MobFacts facts = book.facts(page.id());
                y = items("drops", stacks(facts.drops()), y);
                y = items("tames", stacks(facts.tames()), y);
                y = items("eats", stacks(facts.eats()), y);
                Component homes = homes(ResourceLocation.parse(page.id()));
                if (homes != null) {
                    y = text(Component.translatable("cosmiocraft.guide.fact.lives"), 0, y, width, GuideLook.DIM);
                    y = text(homes, 0, y, width, GuideLook.TITLE) + GAP;
                }
            }
            default -> {
            }
        }
        return y - GAP + 4;
    }

    private int examples(int y) {
        y = text(Component.translatable("cosmiocraft.guide.examples"), 0, y, width, GuideLook.DIM) + 2;
        for (int i = 0; i < EXAMPLES.size(); i++) {
            ItemStack stack = GuidePicture.item(EXAMPLES.get(i));
            if (!stack.isEmpty()) {
                Component question = Component.translatable("cosmiocraft.guide.example." + (i + 1));
                slots.add(new Slot(0, y, stack, question.getString(), 23 + font.width(question)));
                lines.add(new Line(23, y + 5, question.getVisualOrderText(), GuideLook.TITLE, 1));
                y += 21;
            }
        }
        return y;
    }

    private static List<ItemStack> stacks(List<String> ids) {
        return ids.stream().map(GuidePicture::item).filter(stack -> !stack.isEmpty()).toList();
    }

    /** One item stands beside its name, as the quest book shows one; several in a row below the label. */
    private int items(String fact, List<ItemStack> stacks, int y) {
        Component label = Component.translatable("cosmiocraft.guide.fact." + fact);
        if (stacks.isEmpty()) {
            return y;
        }
        if (stacks.size() == 1) {
            slots.add(new Slot(0, y, stacks.get(0)));
            text(label, 23, y, width - 23, GuideLook.DIM);
            lines.add(new Line(23, y + 10, line(stacks.get(0).getHoverName(), width - 23), GuideLook.TITLE, 1));
            return y + 18 + GAP;
        }
        y = text(label, 0, y, width, GuideLook.DIM) + 1;
        int shown = stacks.size() <= MOST_SLOTS + 1 ? stacks.size() : MOST_SLOTS;
        int across = width / SLOT;
        for (int i = 0; i < shown; i++) {
            slots.add(new Slot(i % across * SLOT, y + i / across * SLOT, stacks.get(i)));
        }
        int last = y + (shown - 1) / across * SLOT;
        if (shown < stacks.size()) {
            lines.add(new Line(((shown - 1) % across + 1) * SLOT + 4, last + 5,
                    Component.translatable("cosmiocraft.guide.more", stacks.size() - shown).getVisualOrderText(), GuideLook.DIM, 1));
        }
        return last + 18 + GAP;
    }

    private FormattedCharSequence line(Component text, int room) {
        List<FormattedCharSequence> split = font.split(text, room);
        return split.isEmpty() ? FormattedCharSequence.EMPTY : split.get(0);
    }

    /** The biomes and structures a mob appears in by itself, or null where the server told nothing of it. */
    @Nullable
    private static Component homes(ResourceLocation mob) {
        MobHomes homes = GuideBook.homes();
        if (homes == null) {
            return null;
        }
        BitSet in = homes.inBiomes().getOrDefault(mob, new BitSet());
        List<Component> places = new ArrayList<>();
        List<Component> single = new ArrayList<>();
        for (int i = 0; i < homes.dimensions().size(); i++) {
            int dimension = i;
            int[] all = IntStream.range(0, homes.biomes().size()).filter(b -> homes.biomes().get(b).dimension() == dimension).toArray();
            int[] of = IntStream.of(all).filter(in::get).toArray();
            if (of.length > 4 && of.length >= all.length * MOST_OF) {
                places.add(Component.translatable("cosmiocraft.guide.most_of", PlaceNames.dimension(homes.dimensions().get(dimension))));
            } else {
                IntStream.of(of).mapToObj(b -> homes.biomes().get(b).biome()).map(id -> (Component) Component.translatableWithFallback(
                        id.toLanguageKey("biome"), PlaceNames.plain(id.getPath()))).forEach(single::add);
            }
        }
        homes.inStructures().getOrDefault(mob, new BitSet()).stream()
                .mapToObj(s -> (Component) Component.literal(PlaceNames.plain(homes.structures().get(s).getPath()))).forEach(places::add);
        places.addAll(single);
        if (places.isEmpty()) {
            return null;
        }
        List<Component> shown = places.size() <= MOST_PLACES + 1 ? places : places.subList(0, MOST_PLACES);
        Component names = shown.stream().reduce((a, b) -> Component.empty().append(a).append(", ").append(b)).orElseThrow();
        return shown.size() == places.size() ? names
                : Component.empty().append(names).append(", ").append(Component.translatable("cosmiocraft.guide.more", places.size() - shown.size()));
    }

    /** Draws the page with its top at {@code y}; the mouse is in the window's units too. */
    void draw(GuiGraphics graphics, int x, int y, double mouseX, double mouseY) {
        if (pictureHigh > 0) {
            picture.draw(graphics, font, book, x + width - PICTURE_WIDE, y + pictureTop, PICTURE_WIDE, pictureHigh);
        }
        PoseStack pose = graphics.pose();
        for (Line line : lines) {
            pose.pushPose();
            pose.translate(x + line.x, y + line.y, 0);
            pose.scale(line.times, line.times, 1);
            if (line.times > 1) {
                graphics.drawString(font, line.text, 1, 1, GuideLook.TITLE_SHADE, false);
            }
            graphics.drawString(font, line.text, 0, 0, line.color, line.times == 1);
            pose.popPose();
        }
        for (Slot slot : slots) {
            GuideLook.slot(graphics, x + slot.x, y + slot.y, slot.stack, slot.has(mouseX - x, mouseY - y));
        }
    }

    /** The slot at a place counted from the page's own corner. */
    @Nullable
    Slot slotAt(double x, double y) {
        return slots.stream().filter(slot -> slot.has(x, y)).findFirst().orElse(null);
    }
}
