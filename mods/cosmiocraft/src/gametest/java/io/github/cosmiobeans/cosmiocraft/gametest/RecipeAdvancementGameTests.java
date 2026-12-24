package io.github.cosmiobeans.cosmiocraft.gametest;

import com.google.gson.Gson;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.authlib.GameProfile;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.advancement.RecipeAdvancements;
import io.github.cosmiobeans.cosmiocraft.integration.QuarkRecipes;
import java.io.IOException;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import net.minecraft.SharedConstants;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.PlayerAdvancements;
import net.minecraft.server.ServerAdvancementManager;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.SimpleJsonResourceReloadListener;
import net.minecraft.util.profiling.InactiveProfiler;
import net.minecraft.util.profiling.ProfilerFiller;
import net.neoforged.neoforge.common.conditions.ICondition;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * Advancements that only unlock recipes are left out of the game's load and of a player's file
 * (RecipeAdvancements). Quark is not on the test server, so the tests put a stand-in in the place of its settings.
 */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class RecipeAdvancementGameTests {
    private static final ResourceLocation RECIPES_ROOT = ResourceLocation.withDefaultNamespace("recipes/root");
    private static final ResourceLocation STORY_ROOT = ResourceLocation.withDefaultNamespace("story/root");
    /** More entries than a player of the pack has: read one by one, they take the game many seconds. */
    private static final int ENTRIES = 20_000;

    private RecipeAdvancementGameTests() {
    }

    /** Which advancements count as unlocking recipes only, on made-up files and on the game's own. */
    @GameTest(template = "empty")
    public static void recipeAdvancementsAreFound(GameTestHelper helper) {
        Map<ResourceLocation, JsonElement> made = new HashMap<>();
        put(made, "a:recipes/root", "{'criteria': {}}");
        put(made, "a:recipes/plain", "{'parent': 'a:recipes/root', 'rewards': {'recipes': ['a:plain']}}");
        put(made, "a:recipe/singular", "{'rewards': {'recipes': ['a:singular'], 'experience': 0, 'loot': []}}");
        put(made, "a:recipes/shown", "{'display': {}, 'rewards': {'recipes': ['a:shown']}}");
        put(made, "a:recipes/loot", "{'rewards': {'recipes': ['a:loot'], 'loot': ['a:chest']}}");
        put(made, "a:recipes/points", "{'rewards': {'recipes': ['a:points'], 'experience': 5}}");
        put(made, "a:recipes/function", "{'rewards': {'recipes': ['a:function'], 'function': 'a:run'}}");
        put(made, "a:recipes/none", "{'rewards': {'recipes': []}}");
        put(made, "a:story/hidden", "{'rewards': {'recipes': ['a:hidden']}}");
        put(made, "a:recipes/locked", "{'rewards': {'recipes': ['a:open', 'stick']}}");
        put(made, "a:recipes/first", "{'rewards': {'recipes': ['a:first']}}");
        put(made, "a:recipes/second", "{'parent': 'a:recipes/first', 'rewards': {'recipes': ['a:second']}}");
        put(made, "a:story/hangs", "{'parent': 'a:recipes/second', 'display': {}}");
        Set<ResourceLocation> out = RecipeAdvancements.unlockOnly(made, Set.of("minecraft:stick"));
        Set<ResourceLocation> expected = Set.of(ResourceLocation.parse("a:recipes/plain"),
                ResourceLocation.parse("a:recipe/singular"));
        helper.assertTrue(out.equals(expected), "left out of the made-up files: " + out);
        helper.assertTrue(RecipeAdvancements.unlockOnly(made, Set.of()).contains(ResourceLocation.parse("a:recipes/locked")),
                "an advancement whose recipes Quark all unlocks is left out");

        Map<ResourceLocation, JsonElement> files = files(helper.getLevel().getServer());
        Set<ResourceLocation> game = RecipeAdvancements.unlockOnly(files, Set.of());
        helper.assertTrue(game.size() > 1000, "the game's own recipe advancements: " + game.size());
        helper.assertTrue(!game.contains(RECIPES_ROOT) && !game.contains(STORY_ROOT), "the roots stay");
        for (Map.Entry<ResourceLocation, JsonElement> entry : files.entrySet()) {
            JsonObject file = entry.getValue().getAsJsonObject();
            if (game.contains(entry.getKey())) {
                helper.assertTrue(!file.has("display") && entry.getKey().getPath().matches("recipes?/.*"),
                        entry.getKey() + " is shown or is no recipe advancement");
            } else if (file.has("parent")) {
                helper.assertTrue(!game.contains(ResourceLocation.parse(file.get("parent").getAsString())),
                        entry.getKey() + " stays without its parent");
            }
        }
        helper.succeed();
    }

    /**
     * The game's load with Quark's settings on leaves the recipe advancements out and keeps every other one with
     * its parent; with the settings off it loads them all (ServerAdvancementManagerMixin).
     */
    @GameTest(template = "empty")
    public static void recipeAdvancementsAreNotLoaded(GameTestHelper helper) throws ReflectiveOperationException {
        MinecraftServer server = helper.getLevel().getServer();
        Map<ResourceLocation, JsonElement> files = files(server);
        Set<ResourceLocation> out = new HashSet<>(RecipeAdvancements.unlockOnly(files, Set.of()));
        Field source = QuarkRecipes.class.getDeclaredField("source");
        source.setAccessible(true);
        Object before = source.get(null);
        ServerAdvancementManager with;
        ServerAdvancementManager without;
        try {
            source.set(null, (Supplier<Optional<Set<String>>>) () -> Optional.of(Set.of()));
            with = load(server, files);
            source.set(null, (Supplier<Optional<Set<String>>>) Optional::empty);
            without = load(server, files);
        } finally {
            source.set(null, before);
            RecipeAdvancements.leaveOut(Set.of());
        }
        // A file whose load conditions fail, a recipe for a mod that is not here, is in neither load: Create has 43.
        out.removeIf(id -> without.get(id) == null && files.get(id).getAsJsonObject().has("neoforge:conditions"));
        helper.assertTrue(without.getAllAdvancements().size() - with.getAllAdvancements().size() == out.size(),
                "left out of the load: " + (without.getAllAdvancements().size() - with.getAllAdvancements().size())
                        + " of " + out.size());
        helper.assertTrue(with.get(RECIPES_ROOT) != null && with.get(STORY_ROOT) != null, "the roots are loaded");
        for (ResourceLocation id : out) {
            helper.assertTrue(with.get(id) == null && without.get(id) != null, id + " is loaded, or never was");
        }
        for (AdvancementHolder holder : with.getAllAdvancements()) {
            Optional<ResourceLocation> parent = holder.value().parent();
            helper.assertTrue(parent.isEmpty() || with.get(parent.get()) != null, holder.id() + " lost its parent");
            helper.assertTrue(with.tree().get(holder) != null, holder.id() + " is not in the tree");
        }
        helper.succeed();
    }

    /**
     * A player's file with the entries of 20,000 advancements that are left out and one that is loaded: the entries
     * are gone before the game reads the file, so reading it is quick and the loaded one keeps its progress
     * (PlayerAdvancementsMixin). Without that, the game takes many seconds over the file.
     */
    @GameTest(template = "empty")
    public static void playerFileLosesLeftOutEntries(GameTestHelper helper) {
        MinecraftServer server = helper.getLevel().getServer();
        AdvancementHolder story = server.getAdvancements().get(STORY_ROOT);
        helper.assertTrue(story != null, "the game's story advancement is not loaded");
        Set<ResourceLocation> out = new HashSet<>();
        JsonObject file = new JsonObject();
        for (int i = 0; i < ENTRIES; i++) {
            ResourceLocation id = ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "recipes/test/entry_" + i);
            out.add(id);
            file.add(id.toString(), done("has_the_recipe"));
        }
        file.add(STORY_ROOT.toString(), done(story.value().criteria().keySet().iterator().next()));
        file.addProperty("DataVersion", SharedConstants.getCurrentVersion().getDataVersion().getVersion());

        RecipeAdvancements.leaveOut(out);
        try {
            JsonObject copy = file.deepCopy();
            helper.assertTrue(RecipeAdvancements.trimmed(copy) == copy && copy.size() == 2
                    && copy.has(STORY_ROOT.toString()) && copy.has("DataVersion"), "the file keeps only what is loaded");

            Path path = Files.createTempFile("cosmiocraft-advancements", ".json");
            Files.writeString(path, file.toString(), StandardCharsets.UTF_8);
            UUID uuid = UUID.nameUUIDFromBytes("cosmiocraft-test-advancements".getBytes(StandardCharsets.UTF_8));
            ServerPlayer player = FakePlayerFactory.get(helper.getLevel(), new GameProfile(uuid, "test_advancements"));
            long start = System.nanoTime();
            PlayerAdvancements read = new PlayerAdvancements(server.getFixerUpper(), server.getPlayerList(),
                    server.getAdvancements(), path, player);
            long millis = (System.nanoTime() - start) / 1_000_000;
            boolean kept = read.getOrStartProgress(story).isDone();
            read.stopListening();
            Files.delete(path);
            helper.assertTrue(kept, "the loaded advancement lost its progress");
            helper.assertTrue(millis < 3000, "reading the file took " + millis + " ms");
        } catch (IOException e) {
            helper.fail("the test's file: " + e);
            return;
        } finally {
            RecipeAdvancements.leaveOut(Set.of());
        }
        helper.succeed();
    }

    private static void put(Map<ResourceLocation, JsonElement> files, String id, String json) {
        files.put(ResourceLocation.parse(id), JsonParser.parseString(json.replace('\'', '"')));
    }

    private static JsonObject done(String criterion) {
        JsonObject criteria = new JsonObject();
        criteria.addProperty(criterion, "2026-01-01 00:00:00 +0000");
        JsonObject progress = new JsonObject();
        progress.add("criteria", criteria);
        progress.addProperty("done", true);
        return progress;
    }

    /** The advancement files of the game and the mods on the test server, as the game's load gets them. */
    private static Map<ResourceLocation, JsonElement> files(MinecraftServer server) {
        Map<ResourceLocation, JsonElement> files = new HashMap<>();
        SimpleJsonResourceReloadListener.scanDirectory(server.getResourceManager(), "advancement", new Gson(), files);
        return files;
    }

    /** A load of these files by a manager of its own, so the server's advancements stay as they are. */
    private static ServerAdvancementManager load(MinecraftServer server, Map<ResourceLocation, JsonElement> files)
            throws ReflectiveOperationException {
        ServerAdvancementManager manager = new ServerAdvancementManager(server.registryAccess());
        manager.injectContext(ICondition.IContext.EMPTY, server.registryAccess());
        Method apply = ServerAdvancementManager.class.getDeclaredMethod("apply", Map.class, ResourceManager.class,
                ProfilerFiller.class);
        apply.setAccessible(true);
        apply.invoke(manager, files, server.getResourceManager(), InactiveProfiler.INSTANCE);
        return manager;
    }
}
