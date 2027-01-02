package io.github.cosmiobeans.cosmiocraft.client.guide;

import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft.client.sources.SourceLines;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage;
import io.github.cosmiobeans.cosmiocraft.guide.GuidePage.Kind;
import io.github.cosmiobeans.cosmiocraft.guide.ManualText;
import io.github.cosmiobeans.cosmiocraft.guide.PlainText;
import io.github.cosmiobeans.cosmiocraft.sources.ItemSources;
import java.io.BufferedReader;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.resources.language.LanguageManager;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.locale.Language;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.tags.TagKey;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SpawnEggItem;
import net.minecraft.world.item.enchantment.Enchantment;
import net.neoforged.fml.ModList;
import org.slf4j.Logger;

/**
 * Reads the pages of the Guide that the running game knows: every item, mob, effect and enchantment, Create's scenes
 * and the mods' manuals. Names are asked of the game on its own thread, a few milliseconds of every frame, so the game
 * goes on meanwhile ({@link #step}); everything that is only text is read on another thread afterwards
 * ({@link #pages}).
 */
final class GuideReader {
    private static final Logger LOGGER = LogUtils.getLogger();
    /** Items that mods keep out of the recipe viewers: parts of their machines and pictures. */
    private static final TagKey<Item> HIDDEN = TagKey.create(Registries.ITEM,
            ResourceLocation.fromNamespaceAndPath("c", "hidden_from_recipe_viewers"));
    /** How the texts about an item end that mods give it beside its name, in the order the page has them. */
    private static final List<String> ABOUT = List.of(".tooltip", ".desc", ".description", ".tooltip.summary", ".lore", ".info");
    private static final int MOST_BEHAVIOURS = 6;
    private static final Pattern SCENE = Pattern.compile("([a-z0-9_]+)\\.ponder\\.(.+)\\.(header|text_(\\d+))");
    /** The words of a tag that holds what a mob eats, and of one that holds what tames it. */
    private static final Set<String> FOOD = Set.of("food", "foods", "tempt", "breed", "breeding", "breeds", "feed");
    private static final Set<String> TAMES = Set.of("tame", "taming", "tames", "tamed");
    private static final Set<String> BESIDE = Set.of("item", "items", "with", "for", "is", "can", "favorite", "favorites",
            "heal", "healing", "plants", "meat", "animal", "animals", "used", "to", "mob", "mobs", "entity");
    /** The languages of the game written from left to right in figures a file's name can have: "_de_de/". */
    private static final Pattern LANGUAGE_FOLDER = Pattern.compile("_[a-z]{2,3}_[a-z]{2,4}/.*");

    /** A mod's manual: its id, its mod and the folder its pages are in. */
    record Manual(String id, String mod, String folder) {
    }

    /** What a mob leaves, eats and is tamed with: the ids of items. */
    record MobFacts(List<String> drops, List<String> eats, List<String> tames) {
        static final MobFacts NONE = new MobFacts(List.of(), List.of(), List.of());
    }

    private record NamedItem(String id, String name, String mod, String key) {
    }

    private record NamedMob(String id, String name, String mod, List<String> eats, List<String> tames, boolean living) {
    }

    private final Minecraft minecraft;
    private final GuideTexts texts;
    private final Queue<Iterator<Runnable>> work = new ArrayDeque<>();
    private final List<NamedItem> items = new ArrayList<>();
    private final List<NamedMob> mobs = new ArrayList<>();
    private final List<GuidePage> effects = new ArrayList<>();
    private final List<Manual> manuals;
    private final Map<String, String> modNames = new HashMap<>();
    private final Map<TagKey<Item>, List<String>> foodTags = new LinkedHashMap<>();
    private final Language language = Language.getInstance();
    private final String code;
    private final ResourceManager resources;
    private long spent;

    /** Filled by {@link #pages}: for the window. */
    final Map<String, MobFacts> facts = new HashMap<>();

    GuideReader(Minecraft minecraft, ClientPacketListener connection, GuideTexts texts) {
        this.minecraft = minecraft;
        this.texts = texts;
        code = minecraft.getLanguageManager().getSelected();
        resources = minecraft.getResourceManager();
        manuals = ModList.get().isLoaded("guideme") ? ManualPages.manuals() : List.of();
        Set<Item> listed = ModList.get().isLoaded("emi") ? GuideRecipes.listed() : Set.of();
        work.add(each(BuiltInRegistries.ITEM, item -> item(item, listed)));
        work.add(each(List.of(BuiltInRegistries.ITEM), registry -> foodTags()));
        work.add(each(BuiltInRegistries.ENTITY_TYPE, this::mob));
        work.add(each(BuiltInRegistries.MOB_EFFECT.holders().toList(), this::effect));
        work.add(each(connection.registryAccess().registryOrThrow(Registries.ENCHANTMENT).holders().toList(), this::enchantment));
    }

    private static <T> Iterator<Runnable> each(Iterable<T> things, java.util.function.Consumer<T> read) {
        Iterator<T> all = things.iterator();
        return new Iterator<>() {
            @Override
            public boolean hasNext() {
                return all.hasNext();
            }

            @Override
            public Runnable next() {
                T thing = all.next();
                return () -> read.accept(thing);
            }
        };
    }

    /** Reads names for so long. Whether all are read. Render thread only. */
    boolean step(long nanos) {
        long start = System.nanoTime();
        while (!work.isEmpty() && System.nanoTime() - start < nanos) {
            if (!work.peek().hasNext()) {
                work.remove();
                continue;
            }
            try {
                work.peek().next().run();
            } catch (RuntimeException | LinkageError e) {
                // A thing whose name its mod can't give has no page; the rest still has.
                LOGGER.debug("CosmioCraft: left out of the Guide: {}", e.toString());
            }
        }
        spent += System.nanoTime() - start;
        return work.isEmpty();
    }

    /** How long the game's own thread has read, in milliseconds. */
    long millis() {
        return spent / 1_000_000;
    }

    private String mod(String namespace) {
        return modNames.computeIfAbsent(namespace, GuideReader::modName);
    }

    static String modName(String namespace) {
        return ModList.get().getModContainerById(namespace).map(mod -> mod.getModInfo().getDisplayName()).orElse(namespace);
    }

    private static String source(String kind, String of) {
        return Component.translatable("cosmiocraft.guide.source." + kind, of).getString();
    }

    private void item(Item item, Set<Item> listed) {
        ResourceLocation id = BuiltInRegistries.ITEM.getKey(item);
        if (!listed.isEmpty() && !listed.contains(item) || item.builtInRegistryHolder().is(HIDDEN)) {
            return;
        }
        NamedItem named = named(item, id);
        if (named != null) {
            items.add(named);
        }
    }

    @javax.annotation.Nullable
    private NamedItem named(Item item, ResourceLocation id) {
        ItemStack stack = new ItemStack(item);
        if (stack.isEmpty()) {
            return null;
        }
        String name = PlainText.of(stack.getHoverName().getString());
        String key = item.getDescriptionId();
        // A name that is its own key is no name: the mod never meant the item to be seen.
        return name.isEmpty() || name.equals(key) ? null : new NamedItem(id.toString(), name, mod(id.getNamespace()), key);
    }

    /** Lists the tags that hold food, and for each the words of its name that are left for a mob's. */
    private void foodTags() {
        BuiltInRegistries.ITEM.getTagNames().forEach(tag -> {
            String path = tag.location().getPath();
            if (!path.contains("poison") && !path.contains("hate") && !path.contains("not_")) {
                List<String> words = List.of(path.split("[/_]"));
                if (words.stream().anyMatch(word -> FOOD.contains(word) || TAMES.contains(word))) {
                    foodTags.put(tag, words);
                }
            }
        });
    }

    private void mob(EntityType<?> type) {
        ResourceLocation id = BuiltInRegistries.ENTITY_TYPE.getKey(type);
        String name = PlainText.of(type.getDescription().getString());
        if (name.isEmpty() || name.equals(type.getDescriptionId()) || type == EntityType.PLAYER) {
            return;
        }
        Set<String> eats = new LinkedHashSet<>();
        Set<String> tames = new LinkedHashSet<>();
        List<String> own = List.of(id.getPath().split("[/_]"));
        foodTags.forEach((tag, words) -> {
            String from = tag.location().getNamespace();
            if ((from.equals(id.getNamespace()) || from.equals("minecraft") || from.equals("c")) && isOf(words, own)) {
                Set<String> into = words.stream().anyMatch(TAMES::contains) ? tames : eats;
                BuiltInRegistries.ITEM.getTagOrEmpty(tag).forEach(item -> into.add(
                        BuiltInRegistries.ITEM.getKey(item.value()).toString()));
            }
        });
        boolean living = type.getCategory() != MobCategory.MISC || SpawnEggItem.byId(type) != null;
        mobs.add(new NamedMob(id.toString(), name, mod(id.getNamespace()), List.copyOf(eats), List.copyOf(tames), living));
    }

    /** Whether a tag's name is a mob's with nothing but words on food beside it: polar_bear_food is no bear's. */
    static boolean isOf(List<String> tag, List<String> mob) {
        for (int at = 0; at + mob.size() <= tag.size(); at++) {
            boolean here = true;
            for (int i = 0; i < mob.size() && here; i++) {
                String word = tag.get(at + i);
                here = word.equals(mob.get(i)) || i == mob.size() - 1 && word.equals(mob.get(i) + "s");
            }
            if (here) {
                List<String> rest = new ArrayList<>(tag);
                rest.subList(at, at + mob.size()).clear();
                if (rest.stream().allMatch(word -> FOOD.contains(word) || TAMES.contains(word) || BESIDE.contains(word))) {
                    return true;
                }
            }
        }
        return false;
    }

    private void effect(Holder.Reference<MobEffect> holder) {
        MobEffect effect = holder.value();
        String key = effect.getDescriptionId();
        about(Kind.EFFECT, GuidePage.EFFECT + holder.key().location(), effect.getDisplayName().getString(), key,
                source("effect", mod(holder.key().location().getNamespace())), GuidePage.EFFECT + holder.key().location());
    }

    private void enchantment(Holder.Reference<Enchantment> holder) {
        ResourceLocation id = holder.key().location();
        about(Kind.EFFECT, id.toString(), holder.value().description().getString(), id.toLanguageKey("enchantment"),
                source("enchantment", mod(id.getNamespace())), "minecraft:enchanted_book");
    }

    private void about(Kind kind, String id, String name, String key, String source, String picture) {
        String text = aboutText(key);
        if (!name.isEmpty() && !name.equals(key) && !text.isEmpty()) {
            effects.add(new GuidePage(kind, id, PlainText.of(name), source, text, "", List.of(), picture));
        }
    }

    /** What the mods' language files say about a thing beside its name. */
    private String aboutText(String key) {
        Set<String> lines = new LinkedHashSet<>();
        for (String ending : ABOUT) {
            line(key + ending).ifPresent(lines::add);
        }
        for (int i = 1; i <= MOST_BEHAVIOURS; i++) {
            String then = line(key + ".tooltip.behaviour" + i).orElse("");
            if (!then.isEmpty()) {
                lines.add(line(key + ".tooltip.condition" + i).map(when -> when + ": " + then).orElse(then));
            }
        }
        return String.join("\n", lines);
    }

    private java.util.Optional<String> line(String key) {
        String text = language.has(key) ? PlainText.of(language.getOrDefault(key)) : "";
        return text.isEmpty() ? java.util.Optional.empty() : java.util.Optional.of(text);
    }

    // From here on: text only, on another thread.

    /** All the pages, after {@link #step} is done. Not for the game's own thread. */
    List<GuidePage> pages() {
        List<GuidePage> pages = new ArrayList<>();
        Map<String, String> names = new HashMap<>();
        items.forEach(item -> names.put(item.id, item.name));
        Map<String, ItemSources> sources = ItemSources.load().stream()
                .collect(Collectors.toMap(ItemSources::item, from -> from, (one, other) -> one));
        mobPages(pages, sources, names);
        pages.addAll(effects);
        scenePages(pages);
        manuals.forEach(manual -> manualPages(pages, manual, names));
        boolean english = code.startsWith("en_");
        for (NamedItem item : items) {
            pages.add(page(item, sources.get(item.id), english));
        }
        return pages;
    }

    private GuidePage page(NamedItem item, @javax.annotation.Nullable ItemSources sources, boolean english) {
        String text = aboutText(item.key);
        if (sources != null) {
            String from = SourceLines.of(sources).stream().map(line -> PlainText.of(line.getString()))
                    .collect(Collectors.joining("\n"));
            text = text.isEmpty() ? from : from.isEmpty() ? text : text + "\n" + from;
        }
        // In another language, an item is still found by its English words, which its id is made of.
        String more = english ? "" : item.id.substring(item.id.indexOf(':') + 1).replace('_', ' ').replace('/', ' ');
        return new GuidePage(Kind.ITEM, item.id, item.name, item.mod, text, more, List.of(), item.id);
    }

    /** One item's page, for an item the mouse is over before all are read. Render thread only. */
    @javax.annotation.Nullable
    GuidePage page(Item item) {
        ResourceLocation id = BuiltInRegistries.ITEM.getKey(item);
        NamedItem named = named(item, id);
        return named == null ? null : page(named, ItemSources.load().stream()
                .filter(from -> from.item().equals(named.id)).findFirst().orElse(null), true);
    }

    private void mobPages(List<GuidePage> pages, Map<String, ItemSources> sources, Map<String, String> names) {
        Map<String, List<String>> drops = new HashMap<>();
        sources.values().stream().sorted(Comparator.comparing(ItemSources::item)).forEach(item -> {
            if (names.containsKey(item.item())) {
                item.mobs().forEach(mob -> drops.computeIfAbsent(mob, id -> new ArrayList<>()).add(item.item()));
            }
        });
        for (NamedMob mob : mobs) {
            MobFacts fact = new MobFacts(List.copyOf(drops.getOrDefault(mob.id, List.of())),
                    mob.eats.stream().filter(names::containsKey).toList(), mob.tames.stream().filter(names::containsKey).toList());
            if (!mob.living && fact.drops.isEmpty()) {
                continue;
            }
            facts.put(mob.id, fact);
            List<String> more = new ArrayList<>();
            said(more, "drops", fact.drops, names);
            said(more, "eats", fact.eats, names);
            said(more, "tames", fact.tames, names);
            pages.add(new GuidePage(Kind.MOB, mob.id, mob.name, source("mob", mob.mod), "", String.join("\n", more),
                    List.of(), GuidePage.MOB + mob.id));
        }
    }

    private static void said(List<String> more, String fact, Collection<String> items, Map<String, String> names) {
        if (!items.isEmpty()) {
            more.add(Component.translatable("cosmiocraft.guide.fact." + fact).getString() + ": "
                    + items.stream().map(names::get).distinct().collect(Collectors.joining(", ")));
        }
    }

    /** Create's scenes and those of its add-ons: their titles and every line they say, from the language files. */
    private void scenePages(List<GuidePage> pages) {
        Map<String, TreeMap<Integer, String>> scenes = new TreeMap<>();
        for (Map.Entry<String, String> entry : language.getLanguageData().entrySet()) {
            if (entry.getKey().contains(".ponder.")) {
                Matcher found = SCENE.matcher(entry.getKey());
                if (found.matches()) {
                    int line = found.group(4) == null ? 0 : Integer.parseInt(found.group(4));
                    scenes.computeIfAbsent(found.group(1) + ":" + found.group(2), id -> new TreeMap<>())
                            .put(line, PlainText.of(entry.getValue()));
                }
            }
        }
        Map<String, List<NamedItem>> byMod = items.stream().collect(Collectors.groupingBy(
                item -> item.id.substring(0, item.id.indexOf(':'))));
        scenes.forEach((id, lines) -> {
            String title = lines.remove(0);
            if (title != null && !title.isEmpty() && !lines.isEmpty()) {
                String mod = id.substring(0, id.indexOf(':'));
                pages.add(new GuidePage(Kind.SCENE, id, title, source("scene", mod(mod)), String.join("\n", lines.values()),
                        "", List.of(), subject(id, title, byMod.getOrDefault(mod, List.of()))));
            }
        });
    }

    /** The item a scene is about: the one the scene's own name begins with, or the longest name its title has in it. */
    private static String subject(String id, String title, List<NamedItem> items) {
        String path = id.substring(id.indexOf(':') + 1);
        String whole = path.replace('/', '_').replace('.', '_');
        String lower = title.toLowerCase(Locale.ROOT);
        String best = "";
        int most = 0;
        for (NamedItem item : items) {
            String own = item.id.substring(item.id.indexOf(':') + 1);
            String name = item.name.toLowerCase(Locale.ROOT);
            int fits = whole.equals(own) ? 1000 : whole.startsWith(own + "_") ? 500 + own.length()
                    : lower.contains(name) ? name.length() : 0;
            if (fits > most) {
                best = item.id;
                most = fits;
            }
        }
        return best;
    }

    private void manualPages(List<GuidePage> pages, Manual manual, Map<String, String> names) {
        String own = "_" + code + "/";
        Map<ResourceLocation, Resource> files = resources.listResources(manual.folder, id -> id.getPath().endsWith(".md"));
        files.forEach((file, resource) -> {
            String path = file.getPath().substring(manual.folder.length() + 1);
            if (LANGUAGE_FOLDER.matcher(path).matches()) {
                return;
            }
            Resource translated = files.get(file.withPath(manual.folder + "/" + own + path));
            try (BufferedReader reader = (translated == null ? resource : translated).openAsReader()) {
                ManualText text = ManualText.read(reader.lines().collect(Collectors.joining("\n")),
                        item -> names.getOrDefault(item.indexOf(':') < 0 ? file.getNamespace() + ":" + item : item, item));
                String icon = text.icon().isEmpty() ? "" : text.icon().indexOf(':') < 0
                        ? file.getNamespace() + ":" + text.icon() : text.icon();
                String source = source("manual", mod(manual.mod));
                for (ManualText.Section section : text.sections()) {
                    boolean part = !section.heading().isEmpty() && !section.heading().equals(text.title());
                    pages.add(new GuidePage(Kind.MANUAL, manual.id + " " + file.getNamespace() + ":" + path + " " + section.heading(),
                            part ? text.title() + ": " + section.heading() : text.title(), source, section.text(), "",
                            List.of(), names.containsKey(icon) ? icon : ""));
                }
            } catch (IOException | RuntimeException e) {
                LOGGER.debug("CosmioCraft: {} can't be read for the Guide: {}", file, e.toString());
            }
        });
    }
}
