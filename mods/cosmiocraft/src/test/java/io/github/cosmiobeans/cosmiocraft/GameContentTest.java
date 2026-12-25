package io.github.cosmiobeans.cosmiocraft;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import io.github.cosmiobeans.cosmiocraft.music.MusicDiscs;
import io.github.cosmiobeans.cosmiocraft.tips.Tips;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import org.junit.jupiter.api.Test;

/**
 * Checks the mod's game content (advancements, the meal tag, the fuel type, the Bountiful decrees and pools) as files:
 * every text in English and Spanish, the house style of those texts, a load condition for every other mod a file
 * names, and every id it names. Vanilla ids are checked against the game's registries; other mods' ids against the
 * pinned jars in the pack repository's downloads folder, when that folder is present (COSMIOCRAFT_PACK, or the pack
 * repository this project sits in, found by its pack/mods.json).
 */
class GameContentTest {
    private static final List<String> LANGUAGES = List.of(
            "en_us", "es_es", "pt_br", "fr_fr", "de_de", "it_it", "pl_pl", "ru_ru", "tr_tr", "ja_jp", "ko_kr", "zh_cn");
    private static final Set<String> BASE_NAMESPACES = Set.of("minecraft", "cosmiocraft", "neoforge", "c");
    /** Namespaces whose mod has another id: Dungeons and Taverns keeps its content under nova_structures. */
    private static final Map<String, String> MOD_OF_NAMESPACE = Map.of("nova_structures", "mr_dungeons_andtaverns");
    private static final Pattern ID = Pattern.compile("#?([a-z0-9_.-]+):[a-z0-9_./-]+");
    private static final Path RESOURCES = findResources();
    private static final Path DATA = RESOURCES.resolve("data/cosmiocraft");

    enum Kind { ITEM, ITEM_TAG, BLOCK, ENTITY, FLUID, STRUCTURE, DIMENSION, ADVANCEMENT, BIOME, BIOME_TAG }

    record Ref(Kind kind, String id, Path file) {
        String namespace() {
            return id.substring(id.startsWith("#") ? 1 : 0, id.indexOf(':'));
        }

        String plainId() {
            return id.startsWith("#") ? id.substring(1) : id;
        }
    }

    private static Path findResources() {
        Path start = Paths.get("").toAbsolutePath();
        for (Path dir = start; dir != null; dir = dir.getParent()) {
            for (Path candidate : List.of(dir.resolve("src/main/resources"),
                    dir.resolve("cosmiocraft/src/main/resources"))) {
                if (Files.isDirectory(candidate.resolve("data/cosmiocraft/advancement"))) {
                    return candidate;
                }
            }
        }
        throw new IllegalStateException("The cosmiocraft mod's src/main/resources was not found from " + start);
    }

    private static List<Path> jsonFiles(String folder) throws IOException {
        try (Stream<Path> files = Files.walk(DATA.resolve(folder))) {
            return files.filter(file -> file.toString().endsWith(".json")).sorted().toList();
        }
    }

    private static JsonObject read(Path file) throws IOException {
        try (Reader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            return JsonParser.parseReader(reader).getAsJsonObject();
        }
    }

    private static String idOf(Path file, String folder) {
        String path = DATA.resolve(folder).relativize(file).toString().replace('\\', '/');
        return "cosmiocraft:" + path.substring(0, path.length() - ".json".length());
    }

    private static Map<String, Map<String, String>> languages() throws IOException {
        Map<String, Map<String, String>> languages = new LinkedHashMap<>();
        for (String language : LANGUAGES) {
            JsonObject json = JsonParser.parseString(Files.readString(
                    RESOURCES.resolve("assets/cosmiocraft/lang/" + language + ".json"), StandardCharsets.UTF_8))
                    .getAsJsonObject();
            Map<String, String> texts = new LinkedHashMap<>();
            json.entrySet().forEach(entry -> texts.put(entry.getKey(), entry.getValue().getAsString()));
            languages.put(language, texts);
        }
        return languages;
    }

    /** The translation keys of every advancement's title and description, and of every Bountiful decree's name. */
    private static List<String> contentKeys() throws IOException {
        List<String> keys = new ArrayList<>();
        for (Path file : jsonFiles("advancement")) {
            JsonObject display = read(file).getAsJsonObject("display");
            for (String part : List.of("title", "description")) {
                keys.add(display.getAsJsonObject(part).get("translate").getAsString());
            }
        }
        for (Path file : jsonFiles("bounty_decrees")) {
            String name = file.getFileName().toString().replace(".json", "");
            keys.add("bountiful.decree." + name + ".name");
        }
        return keys;
    }

    /**
     * Every text is in English and Spanish. The other ten languages may still lack a text, which the game then shows
     * in English (as the build's language check allows), but a text that is there is not blank.
     */
    @Test
    void everyTextIsInEnglishAndSpanish() throws IOException {
        Map<String, Map<String, String>> languages = languages();
        List<String> keys = contentKeys();
        assertTrue(keys.size() >= 30, "too few texts found: " + keys.size());
        for (String key : keys) {
            for (String language : LANGUAGES) {
                String text = languages.get(language).get(key);
                boolean required = language.equals("en_us") || language.equals("es_es");
                assertTrue(text == null ? !required : !text.isBlank(), language + " has no text for " + key);
            }
        }
    }

    /** The words that stay lowercase inside an English name, as in tools/titles.py. */
    private static final Set<String> SMALL_WORDS = Set.of("a", "an", "the", "and", "but", "or", "nor", "for", "as",
            "at", "by", "in", "of", "on", "to", "with", "from", "into", "onto", "per", "via", "vs");

    @Test
    void textsFollowTheHouseStyle() throws IOException {
        Map<String, Map<String, String>> languages = languages();
        Pattern addressing = Pattern.compile("\\b(you|your|yours)\\b", Pattern.CASE_INSENSITIVE);
        Pattern spanishAddressing = Pattern.compile("(?<![\\p{L}])(tú|tu|tus|usted|ustedes|vos)(?![\\p{L}])",
                Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
        for (String key : contentKeys()) {
            for (String language : LANGUAGES) {
                String text = languages.get(language).get(key);
                if (text == null) {
                    continue;
                }
                String where = language + " " + key + ": " + text;
                assertFalse(text.contains("!") || text.contains("¡") || text.contains("！"),
                        "exclamation in " + where);
                assertFalse(text.contains("—") || text.contains("–"), "dash in " + where);
                assertEquals(text.strip(), text, "spaces around " + where);
                if (key.endsWith(".description")) {
                    assertTrue(text.endsWith(".") || text.endsWith("。"), "description without a full stop: " + where);
                } else {
                    assertFalse(text.endsWith(".") || text.endsWith("。"), "title with a full stop: " + where);
                }
            }
            String english = languages.get("en_us").get(key);
            assertFalse(addressing.matcher(english).find(), "English text addresses the reader: " + english);
            String spanish = languages.get("es_es").get(key);
            assertFalse(spanishAddressing.matcher(spanish).find(), "Spanish text addresses the reader: " + spanish);
            if (key.endsWith(".title") || key.endsWith(".name")) {
                // Title Case, as the game writes its own names: every word takes a capital but the small ones
                // inside a name. tools/titles.py has the whole rule; this holds its main part for the mod's texts.
                String[] words = english.split(" ");
                for (int i = 0; i < words.length; i++) {
                    String word = words[i].replaceAll("[^\\p{L}\\p{N}']", "");
                    boolean small = i > 0 && i < words.length - 1 && SMALL_WORDS.contains(word.toLowerCase(Locale.ROOT));
                    if (!word.isEmpty() && Character.isLetter(word.charAt(0)) && !small) {
                        assertTrue(Character.isUpperCase(word.charAt(0)), "not in Title Case: " + english);
                    }
                }
            }
        }
    }

    @Test
    void everyLoadingTipHasItsTextsAndKeys() throws IOException {
        Map<String, Map<String, String>> languages = languages();
        Pattern addressing = Pattern.compile("\\b(you|your|yours)\\b", Pattern.CASE_INSENSITIVE);
        assertFalse(languages.get("en_us").getOrDefault("cosmiocraft.tip.label", "").isBlank(), "no English tip label");
        assertFalse(languages.get("es_es").getOrDefault("cosmiocraft.tip.label", "").isBlank(), "no Spanish tip label");
        Set<String> ids = new HashSet<>();
        for (Tips.Tip tip : Tips.ALL) {
            assertTrue(ids.add(tip.id()), "two tips called " + tip.id());
            for (String language : LANGUAGES) {
                String text = languages.get(language).get(tip.langKey());
                if (text == null) {
                    assertFalse(language.equals("en_us") || language.equals("es_es"),
                            language + " has no text for " + tip.langKey());
                    continue;
                }
                String where = language + " " + tip.langKey() + ": " + text;
                // Each %s takes one key binding's key, in order.
                assertEquals(tip.keys().size(), text.split("%s", -1).length - 1, "placeholders in " + where);
                assertFalse(text.contains("!") || text.contains("¡") || text.contains("—") || text.contains("–"),
                        "exclamation or dash in " + where);
                assertTrue(text.endsWith(".") || text.endsWith("。"), "tip without a full stop: " + where);
            }
            assertFalse(addressing.matcher(languages.get("en_us").get(tip.langKey())).find(),
                    "English tip addresses the reader: " + tip.langKey());
        }
    }

    /** Every mod whose ids a file names must be in the file's load conditions (Bountiful: in its "requires"). */
    @Test
    void filesThatNameOtherModsLoadOnlyWithThem() throws IOException {
        List<Path> conditioned = new ArrayList<>(jsonFiles("advancement"));
        conditioned.addAll(jsonFiles("northstar"));
        conditioned.addAll(jsonFiles("loot_modifiers"));
        // The quest loot bags load everywhere: they name only vanilla content and carry no conditions. The tables
        // that loot modifiers add to them name other mods and load only with those.
        conditioned.addAll(jsonFiles("loot_table"));
        for (Path file : conditioned) {
            JsonObject json = read(file);
            Set<String> mods = new HashSet<>();
            if (json.has("neoforge:conditions")) {
                for (JsonElement condition : json.getAsJsonArray("neoforge:conditions")) {
                    JsonObject object = condition.getAsJsonObject();
                    assertEquals("neoforge:mod_loaded", object.get("type").getAsString(), file.toString());
                    mods.add(object.get("modid").getAsString());
                }
            }
            JsonObject content = json.deepCopy();
            content.remove("neoforge:conditions");
            Set<String> named = new TreeSet<>();
            otherNamespaces(content).forEach(namespace -> named.add(MOD_OF_NAMESPACE.getOrDefault(namespace, namespace)));
            if (file.startsWith(DATA.resolve("northstar"))) {
                named.add("northstar");
            }
            assertTrue(mods.containsAll(named), file.getFileName() + " names " + named + " but loads with " + mods);
        }
        List<Path> bountiful = new ArrayList<>(jsonFiles("bounty_pools"));
        bountiful.addAll(jsonFiles("bounty_decrees"));
        for (Path file : bountiful) {
            JsonObject json = read(file);
            Set<String> requires = new HashSet<>();
            json.getAsJsonArray("requires").forEach(mod -> requires.add(mod.getAsString()));
            assertTrue(requires.containsAll(otherNamespaces(json)), file.getFileName() + " requires " + requires);
        }
        // Tags take no load conditions, so every entry of another mod is optional, under whichever mod's name the
        // tag is (the biomes that get Waystones' wild waystones are tags of Waystones). The game's own ids are
        // always there.
        Path data = RESOURCES.resolve("data");
        List<Path> tags;
        try (Stream<Path> files = Files.walk(data)) {
            tags = files.filter(file -> file.toString().endsWith(".json") && data.relativize(file).getNameCount() > 2
                    && data.relativize(file).getName(1).toString().equals("tags")).sorted().toList();
        }
        assertTrue(tags.size() > 10, "too few tags found: " + tags.size());
        for (Path file : tags) {
            for (JsonElement value : read(file).getAsJsonArray("values")) {
                boolean optional = value.isJsonObject() && !value.getAsJsonObject().get("required").getAsBoolean();
                String id = value.isJsonObject() ? value.getAsJsonObject().get("id").getAsString() : value.getAsString();
                assertTrue(optional || id.startsWith("minecraft:") || id.startsWith("#minecraft:"),
                        data.relativize(file) + " has a required entry: " + value);
            }
        }
    }

    private static Set<String> otherNamespaces(JsonElement json) {
        Set<String> namespaces = new TreeSet<>();
        collectStrings(json, text -> {
            Matcher matcher = ID.matcher(text);
            if (matcher.matches() && !BASE_NAMESPACES.contains(matcher.group(1))) {
                namespaces.add(matcher.group(1));
            }
        });
        return namespaces;
    }

    private static void collectStrings(JsonElement json, java.util.function.Consumer<String> out) {
        if (json.isJsonObject()) {
            json.getAsJsonObject().entrySet().forEach(entry -> collectStrings(entry.getValue(), out));
        } else if (json.isJsonArray()) {
            json.getAsJsonArray().forEach(element -> collectStrings(element, out));
        } else if (json.isJsonPrimitive() && json.getAsJsonPrimitive().isString()) {
            out.accept(json.getAsString());
        }
    }

    /** Every id the content names, with what it names. */
    private static List<Ref> references() throws IOException {
        List<Ref> refs = new ArrayList<>();
        for (Path file : jsonFiles("advancement")) {
            walk(read(file), "", file, refs);
        }
        for (Path file : jsonFiles("tags")) {
            String registry = DATA.resolve("tags").relativize(file).getName(0).toString();
            for (JsonElement value : read(file).getAsJsonArray("values")) {
                String id = value.getAsJsonObject().get("id").getAsString();
                Kind kind = switch (registry) {
                    case "item" -> id.startsWith("#") ? Kind.ITEM_TAG : Kind.ITEM;
                    case "entity_type" -> Kind.ENTITY;
                    default -> throw new AssertionError("unchecked tag folder " + registry + " for " + file);
                };
                assertFalse(kind == Kind.ENTITY && id.startsWith("#"), "entity tags in " + file + " are not checked");
                refs.add(new Ref(kind, id, file));
            }
        }
        // Biome tags under any mod's name: the biomes that get Waystones' wild waystones are tags of Waystones.
        Path data = RESOURCES.resolve("data");
        try (Stream<Path> files = Files.walk(data)) {
            for (Path file : files.filter(file -> file.toString().endsWith(".json")
                    && data.relativize(file).toString().replace('\\', '/').matches("[^/]+/tags/worldgen/biome/.+")).sorted().toList()) {
                for (JsonElement value : read(file).getAsJsonArray("values")) {
                    String id = value.isJsonObject() ? value.getAsJsonObject().get("id").getAsString() : value.getAsString();
                    refs.add(new Ref(id.startsWith("#") ? Kind.BIOME_TAG : Kind.BIOME, id, file));
                }
            }
        }
        for (Path file : jsonFiles("loot_table")) {
            for (JsonElement pool : read(file).getAsJsonArray("pools")) {
                for (JsonElement entry : pool.getAsJsonObject().getAsJsonArray("entries")) {
                    JsonObject object = entry.getAsJsonObject();
                    assertEquals("minecraft:item", object.get("type").getAsString(), "unchecked entry type in " + file);
                    refs.add(new Ref(Kind.ITEM, object.get("name").getAsString(), file));
                }
            }
        }
        for (Path file : jsonFiles("northstar/fuel_type")) {
            JsonElement fluids = read(file).get("fluids");
            addAll(fluids, Kind.FLUID, file, refs);
        }
        for (Path file : jsonFiles("bounty_pools")) {
            for (Map.Entry<String, JsonElement> entry : read(file).getAsJsonObject("content").entrySet()) {
                JsonObject object = entry.getValue().getAsJsonObject();
                String type = object.get("type").getAsString();
                Kind kind = switch (type) {
                    case "item", "minecraft:item" -> Kind.ITEM;
                    case "item_tag" -> Kind.ITEM_TAG;
                    case "entity" -> Kind.ENTITY;
                    default -> throw new AssertionError("unchecked bounty type " + type + " in " + file);
                };
                String id = object.get("content").getAsString();
                refs.add(new Ref(kind, kind == Kind.ITEM_TAG ? "#" + id : id, file));
            }
        }
        return refs;
    }

    private static void walk(JsonElement json, String owner, Path file, List<Ref> refs) {
        if (json.isJsonArray()) {
            json.getAsJsonArray().forEach(element -> walk(element, owner, file, refs));
            return;
        }
        if (!json.isJsonObject()) {
            return;
        }
        for (Map.Entry<String, JsonElement> entry : json.getAsJsonObject().entrySet()) {
            String key = entry.getKey();
            JsonElement value = entry.getValue();
            switch (key) {
                case "neoforge:conditions", "trigger", "condition" -> { }
                case "items" -> addAll(value, Kind.ITEM, file, refs);
                case "blocks" -> addAll(value, Kind.BLOCK, file, refs);
                case "structures" -> addAll(value, Kind.STRUCTURE, file, refs);
                case "dimension" -> addAll(value, Kind.DIMENSION, file, refs);
                case "parent" -> addAll(value, Kind.ADVANCEMENT, file, refs);
                case "id" -> {
                    if (owner.equals("icon")) {
                        addAll(value, Kind.ITEM, file, refs);
                    }
                }
                case "type" -> {
                    if (owner.equals("predicate") || owner.equals("entities_in_frame")) {
                        addAll(value, Kind.ENTITY, file, refs);
                    }
                }
                default -> walk(value, key, file, refs);
            }
        }
    }

    private static void addAll(JsonElement value, Kind kind, Path file, List<Ref> refs) {
        if (value.isJsonArray()) {
            for (JsonElement element : value.getAsJsonArray()) {
                addAll(element, kind, file, refs);
            }
        } else if (value.isJsonObject()) {
            // inventory_changed's "items" is a list of item predicates, not of ids.
            walk(value, "", file, refs);
        } else {
            String id = value.getAsString();
            refs.add(new Ref(kind == Kind.ITEM && id.startsWith("#") ? Kind.ITEM_TAG : kind, id, file));
        }
    }

    /**
     * Every biome modifier of the mod is one of its two kinds. One that scales spawns names its mobs by one of the
     * mod's own entity tags, which exists; one that leaves a dimension its own mobs lets that dimension's mods spawn.
     */
    @Test
    void biomeModifiersNameOwnEntityTags() throws IOException {
        List<Path> modifiers = jsonFiles("neoforge/biome_modifier");
        assertFalse(modifiers.isEmpty(), "no biome modifiers found");
        for (Path file : modifiers) {
            JsonObject json = read(file);
            if (json.get("type").getAsString().equals("cosmiocraft:own_spawns")) {
                List<String> biomesOf = strings(json.getAsJsonArray("biomes_of"));
                List<String> mobsOf = strings(json.getAsJsonArray("mobs_of"));
                assertFalse(biomesOf.isEmpty(), file.getFileName() + " names no dimension");
                assertTrue(mobsOf.containsAll(biomesOf), file.getFileName() + " shuts a dimension's own mobs out");
                continue;
            }
            assertEquals("cosmiocraft:scale_spawns", json.get("type").getAsString(), file.getFileName() + " type");
            String entities = json.get("entities").getAsString();
            assertTrue(entities.startsWith("#cosmiocraft:"), file.getFileName() + " names " + entities);
            Path tag = DATA.resolve("tags/entity_type/" + entities.substring("#cosmiocraft:".length()) + ".json");
            assertTrue(Files.isRegularFile(tag), file.getFileName() + " names a missing tag " + entities);
            float factor = json.get("factor").getAsFloat();
            assertTrue(factor > 0 && factor <= 16, file.getFileName() + " factor " + factor);
        }
    }

    /** Every mod that a dimension's spawns are left to has mobs in the pack's jars: a renamed mod would empty it. */
    @Test
    void ownSpawnsNameModsOfThePack() throws IOException {
        Optional<Path> downloads = packDownloads();
        assumeTrue(downloads.isPresent(), "The modpack's downloads folder is not here; the mods are not checked");
        Set<String> withMobs = new TreeSet<>();
        for (String id : indexJars(downloads.get()).getOrDefault(Kind.ENTITY, Set.of())) {
            withMobs.add(id.substring(0, id.indexOf(':')));
        }
        for (Path file : jsonFiles("neoforge/biome_modifier")) {
            JsonObject json = read(file);
            if (!json.get("type").getAsString().equals("cosmiocraft:own_spawns")) {
                continue;
            }
            for (String mod : strings(json.getAsJsonArray("mobs_of"))) {
                assertTrue(mod.equals("minecraft") || withMobs.contains(mod),
                        file.getFileName() + " names " + mod + ", which has no mobs in the pinned jars");
            }
        }
    }

    private static List<String> strings(JsonArray array) {
        List<String> out = new ArrayList<>();
        array.forEach(element -> out.add(element.getAsString()));
        return out;
    }

    @Test
    void vanillaAndOwnIdsExist() throws IOException {
        List<Ref> refs = references();
        assertTrue(refs.size() > 100, "too few ids found: " + refs.size());
        for (Ref ref : refs) {
            ResourceLocation id = ResourceLocation.parse(ref.plainId());
            String where = ref.kind() + " " + ref.id() + " in " + ref.file().getFileName();
            if (ref.namespace().equals("cosmiocraft") && ref.kind() == Kind.ITEM) {
                // The mod's only items are its music discs.
                assertTrue(MusicDiscs.KEYS.stream().map(MusicDiscs::item).anyMatch(id::equals), "missing " + where);
            } else if (ref.namespace().equals("cosmiocraft")) {
                String folder = ref.kind() == Kind.ADVANCEMENT ? "advancement/" : "tags/item/";
                assertTrue(Files.isRegularFile(DATA.resolve(folder + id.getPath() + ".json")), "missing " + where);
            } else if (ref.namespace().equals("minecraft")) {
                boolean exists = switch (ref.kind()) {
                    case ITEM -> BuiltInRegistries.ITEM.containsKey(id);
                    case BLOCK -> BuiltInRegistries.BLOCK.containsKey(id);
                    case ENTITY -> BuiltInRegistries.ENTITY_TYPE.containsKey(id);
                    case FLUID -> BuiltInRegistries.FLUID.containsKey(id);
                    case DIMENSION -> Set.of("overworld", "the_nether", "the_end").contains(id.getPath());
                    case ITEM_TAG -> vanillaData("tags/item/" + id.getPath());
                    case STRUCTURE -> vanillaData("worldgen/structure/" + id.getPath());
                    case ADVANCEMENT -> vanillaData("advancement/" + id.getPath());
                    case BIOME -> vanillaData("worldgen/biome/" + id.getPath());
                    case BIOME_TAG -> vanillaData("tags/worldgen/biome/" + id.getPath());
                };
                assertTrue(exists, "unknown " + where);
            }
        }
    }

    /**
     * The loot tables the mod ships under other mods' names stand in for tables that the game looks for and no mod
     * has. Each loads only with its mod and is still missing from the mod it stands in for: once that mod ships the
     * table itself, the stand-in goes. A chest's stand-in points at one table that exists, for a structure that names
     * a table no mod has. A block's stand-in (under blocks/) drops the block itself, for a mod whose own file is in
     * a folder the game no longer reads.
     */
    @Test
    void lootTableStandInsPointAtTablesThatExist() throws IOException {
        Optional<Path> downloads = packDownloads();
        assumeTrue(downloads.isPresent(), "The modpack's downloads folder is not here; loot tables are not checked");
        Set<String> tables = lootTablesOfJars(downloads.get());
        Set<String> items = indexJars(downloads.get()).get(Kind.ITEM);
        Path data = RESOURCES.resolve("data");
        List<Path> standIns;
        try (Stream<Path> files = Files.walk(data)) {
            standIns = files.filter(file -> file.toString().endsWith(".json") && !file.startsWith(DATA)
                    && data.relativize(file).getNameCount() > 2
                    && data.relativize(file).getName(1).toString().equals("loot_table")).toList();
        }
        assertFalse(standIns.isEmpty(), "no loot table stand-ins found");
        for (Path file : standIns) {
            Path relative = data.relativize(file);
            String path = relative.subpath(2, relative.getNameCount()).toString().replace('\\', '/');
            String id = relative.getName(0) + ":" + path.substring(0, path.length() - ".json".length());
            JsonObject json = read(file);
            assertTrue(json.has("neoforge:conditions"), id + " loads without its mod");
            assertFalse(lootTableExists(id, tables), id + " exists in its mod now: the stand-in is no longer needed");
            boolean block = path.startsWith("blocks/");
            List<String> targets = new ArrayList<>();
            for (JsonElement pool : json.getAsJsonArray("pools")) {
                for (JsonElement entry : pool.getAsJsonObject().getAsJsonArray("entries")) {
                    String type = entry.getAsJsonObject().get("type").getAsString();
                    assertEquals(block ? "minecraft:item" : "minecraft:loot_table", type, id);
                    targets.add(entry.getAsJsonObject().get(block ? "name" : "value").getAsString());
                }
            }
            assertEquals(1, targets.size(), id + " has one entry");
            if (block) {
                String blockId = relative.getName(0) + ":"
                        + path.substring("blocks/".length(), path.length() - ".json".length());
                assertEquals(blockId, targets.get(0), id + " drops the block itself");
                assertTrue(items.contains(blockId), id + " drops an item that no jar has");
            } else {
                assertTrue(lootTableExists(targets.get(0), tables),
                        id + " points at a missing table " + targets.get(0));
            }
        }
    }

    private static boolean lootTableExists(String id, Set<String> tables) throws IOException {
        if (!id.startsWith("minecraft:")) {
            return tables.contains(id);
        }
        // The game's data is on the class path, and so is this mod's: a stand-in under the game's name counts once.
        String name = "data/minecraft/loot_table/" + id.substring("minecraft:".length()) + ".json";
        int copies = Collections.list(GameContentTest.class.getClassLoader().getResources(name)).size();
        return copies > (Files.isRegularFile(RESOURCES.resolve(name)) ? 1 : 0);
    }

    /** The ids of the loot tables in the pack's jars, the mod's own released jars left out. */
    private static Set<String> lootTablesOfJars(Path downloads) throws IOException {
        Pattern table = Pattern.compile("data/([a-z0-9_.-]+)/loot_table/(.+)\\.json");
        Set<String> tables = new HashSet<>();
        List<Path> jars = pinnedJars(downloads).stream()
                .filter(file -> !file.getFileName().toString().startsWith("cosmiocraft")).toList();
        for (Path jar : jars) {
            try (ZipFile zip = new ZipFile(jar.toFile())) {
                Enumeration<? extends ZipEntry> entries = zip.entries();
                while (entries.hasMoreElements()) {
                    Matcher matcher = table.matcher(entries.nextElement().getName());
                    if (matcher.matches()) {
                        tables.add(matcher.group(1) + ":" + matcher.group(2));
                    }
                }
            }
        }
        return tables;
    }

    private static boolean vanillaData(String path) {
        return GameContentTest.class.getClassLoader().getResource("data/minecraft/" + path + ".json") != null;
    }

    @Test
    void otherModsIdsExistInThePacksJars() throws IOException {
        Optional<Path> downloads = packDownloads();
        assumeTrue(downloads.isPresent(),
                "The modpack's downloads folder is not here; other mods' ids are not checked");
        Map<Kind, Set<String>> known = indexJars(downloads.get());
        List<String> missing = new ArrayList<>();
        for (Ref ref : references()) {
            if (BASE_NAMESPACES.contains(ref.namespace())) {
                continue;
            }
            String id = ref.plainId();
            if (!known.getOrDefault(ref.kind(), Set.of()).contains(id)
                    && !(ref.kind() == Kind.ENTITY && registeredInCode(downloads.get(), id))) {
                missing.add(ref.kind() + " " + ref.id() + " in " + ref.file().getFileName());
            }
        }
        assertTrue(missing.isEmpty(), "Not found in the pinned jars:\n" + String.join("\n", missing));
    }

    /**
     * An entity that players never see named, a thrown weapon for one, has no line in a language file. It counts as
     * known when a class in a jar that holds its namespace's files has its registry name as a text constant.
     */
    private static boolean registeredInCode(Path downloads, String id) throws IOException {
        String namespace = id.substring(0, id.indexOf(':'));
        byte[] name = id.substring(id.indexOf(':') + 1).getBytes(StandardCharsets.UTF_8);
        // A text constant in a class file: the tag 1, the length in two bytes, the text.
        byte[] constant = new byte[name.length + 3];
        constant[0] = 1;
        constant[1] = (byte) (name.length >> 8);
        constant[2] = (byte) name.length;
        System.arraycopy(name, 0, constant, 3, name.length);
        List<Path> jars = pinnedJars(downloads);
        for (Path jar : jars) {
            try (ZipFile zip = new ZipFile(jar.toFile())) {
                boolean owns = zip.stream().map(ZipEntry::getName).anyMatch(entry ->
                        entry.startsWith("data/" + namespace + "/") || entry.startsWith("assets/" + namespace + "/"));
                if (!owns) {
                    continue;
                }
                Enumeration<? extends ZipEntry> entries = zip.entries();
                while (entries.hasMoreElements()) {
                    ZipEntry entry = entries.nextElement();
                    if (entry.getName().endsWith(".class")
                            && contains(zip.getInputStream(entry).readAllBytes(), constant)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private static boolean contains(byte[] bytes, byte[] part) {
        for (int start = 0; start <= bytes.length - part.length; start++) {
            int at = 0;
            while (at < part.length && bytes[start + at] == part[at]) {
                at++;
            }
            if (at == part.length) {
                return true;
            }
        }
        return false;
    }

    private static Optional<Path> packDownloads() {
        String pack = System.getenv("COSMIOCRAFT_PACK");
        if (pack != null && !pack.isBlank() && Files.isDirectory(Paths.get(pack, "downloads"))) {
            return Optional.of(Paths.get(pack, "downloads"));
        }
        for (Path dir = RESOURCES.toAbsolutePath(); dir != null; dir = dir.getParent()) {
            Path candidate = dir.resolve("downloads");
            if (Files.isRegularFile(dir.resolve("pack/mods.json")) && Files.isDirectory(candidate)) {
                return Optional.of(candidate);
            }
        }
        return Optional.empty();
    }

    /**
     * The jars of the mods the pack includes or offers as an option, as pack/mods.json pins them. The downloads folder
     * also keeps the files of earlier versions and of mods that were tried and left out: an id that only one of those
     * has is not in the pack.
     */
    private static List<Path> pinnedJars(Path downloads) throws IOException {
        List<Path> jars = new ArrayList<>();
        for (JsonElement element : read(downloads.resolveSibling("pack").resolve("mods.json")).getAsJsonArray("mods")) {
            JsonObject mod = element.getAsJsonObject();
            String status = mod.get("status").getAsString();
            String name = mod.has("filename") ? mod.get("filename").getAsString() : "";
            Path jar = downloads.resolve(name);
            if ((status.equals("included") || status.equals("optional")) && name.endsWith(".jar")
                    && Files.isRegularFile(jar)) {
                jars.add(jar);
            }
        }
        return jars;
    }

    /** What the jars hold, by kind: item models and names, block states, entity names, fluids, structures, ... */
    private static Map<Kind, Set<String>> indexJars(Path downloads) throws IOException {
        Map<Kind, Set<String>> known = new HashMap<>();
        for (Kind kind : Kind.values()) {
            known.put(kind, new HashSet<>());
        }
        Pattern asset = Pattern.compile("(assets|data)/([a-z0-9_.-]+)/(.+)\\.json");
        List<Path> jars = pinnedJars(downloads);
        assertFalse(jars.isEmpty(), "no jars in " + downloads);
        for (Path jar : jars) {
            try (ZipFile zip = new ZipFile(jar.toFile())) {
                Enumeration<? extends ZipEntry> entries = zip.entries();
                while (entries.hasMoreElements()) {
                    ZipEntry entry = entries.nextElement();
                    Matcher matcher = asset.matcher(entry.getName());
                    if (!matcher.matches()) {
                        continue;
                    }
                    String namespace = matcher.group(2);
                    String path = matcher.group(3);
                    if (matcher.group(1).equals("assets")) {
                        if (path.startsWith("models/item/")) {
                            known.get(Kind.ITEM).add(namespace + ":" + path.substring("models/item/".length()));
                        } else if (path.startsWith("blockstates/")) {
                            known.get(Kind.BLOCK).add(namespace + ":" + path.substring("blockstates/".length()));
                        } else if (path.equals("lang/en_us")) {
                            indexLanguage(zip, entry, known);
                        }
                    } else if (path.startsWith("worldgen/structure/")) {
                        known.get(Kind.STRUCTURE).add(namespace + ":" + path.substring("worldgen/structure/".length()));
                    } else if (path.startsWith("dimension/")) {
                        known.get(Kind.DIMENSION).add(namespace + ":" + path.substring("dimension/".length()));
                    } else if (path.startsWith("worldgen/biome/")) {
                        known.get(Kind.BIOME).add(namespace + ":" + path.substring("worldgen/biome/".length()));
                    } else if (path.startsWith("tags/worldgen/biome/")) {
                        known.get(Kind.BIOME_TAG).add(namespace + ":" + path.substring("tags/worldgen/biome/".length()));
                    } else if (path.startsWith("tags/item/")) {
                        known.get(Kind.ITEM_TAG).add(namespace + ":" + path.substring("tags/item/".length()));
                    } else if (path.startsWith("tags/fluid/")) {
                        indexFluidTag(zip, entry, known);
                    }
                }
            }
        }
        return known;
    }

    private static void indexLanguage(ZipFile zip, ZipEntry entry, Map<Kind, Set<String>> known) {
        try (Reader reader = new InputStreamReader(zip.getInputStream(entry), StandardCharsets.UTF_8)) {
            for (String key : JsonParser.parseReader(reader).getAsJsonObject().keySet()) {
                String[] parts = key.split("\\.");
                if (parts.length != 3) {
                    continue;
                }
                String id = parts[1] + ":" + parts[2];
                switch (parts[0]) {
                    case "item", "block" -> known.get(Kind.ITEM).add(id);
                    case "entity" -> known.get(Kind.ENTITY).add(id);
                    case "fluid_type", "fluid" -> known.get(Kind.FLUID).add(id);
                    default -> { }
                }
            }
        } catch (IOException | RuntimeException e) {
            // A language file this simple reader cannot parse adds nothing.
        }
    }

    private static void indexFluidTag(ZipFile zip, ZipEntry entry, Map<Kind, Set<String>> known) {
        try (Reader reader = new InputStreamReader(zip.getInputStream(entry), StandardCharsets.UTF_8)) {
            JsonArray values = JsonParser.parseReader(reader).getAsJsonObject().getAsJsonArray("values");
            for (JsonElement value : values) {
                String id = value.isJsonObject()
                        ? value.getAsJsonObject().get("id").getAsString()
                        : value.getAsString();
                if (!id.startsWith("#")) {
                    known.get(Kind.FLUID).add(id.toLowerCase(Locale.ROOT));
                }
            }
        } catch (IOException | RuntimeException e) {
            // As above.
        }
    }
}
