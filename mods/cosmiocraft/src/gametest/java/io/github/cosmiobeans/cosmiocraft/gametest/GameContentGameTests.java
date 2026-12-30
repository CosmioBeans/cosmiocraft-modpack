package io.github.cosmiobeans.cosmiocraft.gametest;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.authlib.GameProfile;
import com.mojang.serialization.JsonOps;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.advancement.EmotePlayedTrigger;
import io.github.cosmiobeans.cosmiocraft.advancement.LunarEventTrigger;
import io.github.cosmiobeans.cosmiocraft.advancement.SpokeTrigger;
import io.github.cosmiobeans.cosmiocraft.advancement.Triggers;
import io.github.cosmiobeans.cosmiocraft.integration.Emotes;
import io.github.cosmiobeans.cosmiocraft.integration.Speaking;
import io.github.cosmiobeans.cosmiocraft.music.MusicDiscs;
import io.github.cosmiobeans.cosmiocraft.sources.ItemSources;
import java.io.IOException;
import java.io.Reader;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Consumer;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.advancements.CriteriaTriggers;
import net.minecraft.advancements.Criterion;
import net.minecraft.advancements.critereon.ConsumeItemTrigger;
import net.minecraft.advancements.critereon.EntityPredicate;
import net.minecraft.advancements.critereon.InventoryChangeTrigger;
import net.minecraft.advancements.critereon.SimpleCriterionTrigger;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.Holder;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestGenerator;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.gametest.framework.TestFunction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.RegistryOps;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ClientInformation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.players.PlayerList;
import net.minecraft.tags.TagKey;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.animal.Cow;
import net.minecraft.world.entity.monster.Creeper;
import net.minecraft.world.entity.projectile.ThrownTrident;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.JukeboxPlayable;
import net.minecraft.world.item.JukeboxSong;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.item.enchantment.Enchantments;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.Fluid;
import net.minecraft.world.level.storage.loot.LootTable;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.capabilities.Capabilities;
import net.neoforged.neoforge.common.CommonHooks;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.fluids.FluidStack;
import net.neoforged.neoforge.fluids.capability.IFluidHandler;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * GameTests for the mod's game content. The first runs everywhere (CI has no optional mods); the others exist only
 * when the mods they need are in the run's mods folder, and check advancement criteria against a mock player.
 */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class GameContentGameTests {
    private static final String TEMPLATE = CosmioCraft.MOD_ID + ":empty";

    private GameContentGameTests() {
    }

    private static ResourceLocation id(String namespace, String path) {
        return ResourceLocation.fromNamespaceAndPath(namespace, path);
    }

    private static boolean loaded(String... mods) {
        for (String mod : mods) {
            if (!ModList.get().isLoaded(mod)) {
                return false;
            }
        }
        return true;
    }

    /** The game gives nothing for budding amethyst; the pack's own table gives the block for Silk Touch. */
    @GameTest(template = "empty")
    public static void silkTouchTakesBuddingAmethyst(GameTestHelper helper) {
        ServerLevel level = helper.getLevel();
        BlockState budding = Blocks.BUDDING_AMETHYST.defaultBlockState();
        BlockPos pos = helper.absolutePos(BlockPos.ZERO);
        ItemStack plain = new ItemStack(Items.IRON_PICKAXE);
        helper.assertTrue(Block.getDrops(budding, level, pos, null, null, plain).isEmpty(), "a plain pickaxe takes budding amethyst");
        ItemStack silk = new ItemStack(Items.IRON_PICKAXE);
        silk.enchant(level.registryAccess().lookupOrThrow(Registries.ENCHANTMENT).getOrThrow(Enchantments.SILK_TOUCH), 1);
        List<ItemStack> drops = Block.getDrops(budding, level, pos, null, null, silk);
        helper.assertTrue(drops.size() == 1 && ItemStack.matches(drops.get(0), new ItemStack(Items.BUDDING_AMETHYST)),
                "a pickaxe with Silk Touch gives " + drops);
        helper.assertTrue(silk.isCorrectToolForDrops(budding)
                && !new ItemStack(Items.IRON_SHOVEL).isCorrectToolForDrops(budding), "another tool than a pickaxe takes it");
        helper.succeed();
    }

    /** Each advancement loads exactly when the mods in its conditions are present, and always with its parent. */
    @GameTest(template = "empty")
    public static void advancementsLoadOnlyWithTheirMods(GameTestHelper helper) {
        MinecraftServer server = helper.getLevel().getServer();
        Map<ResourceLocation, Resource> files = server.getResourceManager().listResources("advancement",
                file -> file.getNamespace().equals(CosmioCraft.MOD_ID) && file.getPath().endsWith(".json"));
        helper.assertTrue(files.size() >= 20, "only " + files.size() + " advancement files found");
        int present = 0;
        for (Map.Entry<ResourceLocation, Resource> file : files.entrySet()) {
            String path = file.getKey().getPath();
            ResourceLocation advancement = id(CosmioCraft.MOD_ID,
                    path.substring("advancement/".length(), path.length() - ".json".length()));
            boolean expected = true;
            try (Reader reader = file.getValue().openAsReader()) {
                JsonObject json = JsonParser.parseReader(reader).getAsJsonObject();
                if (json.has("neoforge:conditions")) {
                    for (JsonElement condition : json.getAsJsonArray("neoforge:conditions")) {
                        expected &= loaded(condition.getAsJsonObject().get("modid").getAsString());
                    }
                }
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
            AdvancementHolder holder = server.getAdvancements().get(advancement);
            helper.assertTrue((holder != null) == expected,
                    advancement + (expected ? " did not load" : " loaded without its mods"));
            if (holder != null) {
                present++;
                helper.assertTrue(server.getAdvancements().tree().get(advancement) != null,
                        advancement + " is not in the advancement tree (missing parent?)");
            }
        }
        helper.assertTrue(present >= 1, "not even the mission log's root loaded");
        // The server writes announced advancements to its log in English, from this mod's en_us.json.
        String title = Component.translatable("advancement.cosmiocraft.mission.root.title").getString();
        helper.assertTrue(title.equals("Mission Log"), "the server reads the root's title as " + title);
        if (loaded("northstar")) {
            Registry<?> fuels = server.registryAccess()
                    .registryOrThrow(ResourceKey.createRegistryKey(id("northstar", "fuel_type")));
            helper.assertTrue(fuels.containsKey(id(CosmioCraft.MOD_ID, "spirits")) == loaded("brewinandchewin"),
                    "the spirits fuel type does not follow Brewin' and Chewin'");
        }
        helper.succeed();
    }

    /**
     * Four advancements of Dungeons and Taverns and When Dungeons Arise name a parent their mod doesn't have, and the
     * game leaves an advancement without its parent out. This mod adds both parents, each with its mod only.
     */
    @GameTest(template = "empty")
    public static void missingParentsLoadWithTheirMods(GameTestHelper helper) {
        MinecraftServer server = helper.getLevel().getServer();
        Map<ResourceLocation, String> parents = Map.of(
                id("minecraft", "root"), "mr_dungeons_andtaverns",
                id("dungeons_arise", "find_small_prairie_house"), "dungeons_arise");
        Map<ResourceLocation, String> children = Map.of(
                id("minecraft", "give_quest_trader_trade"), "mr_dungeons_andtaverns",
                id("minecraft", "wander_add_map"), "mr_dungeons_andtaverns",
                id("dungeons_arise", "find_fishing_hut"), "dungeons_arise",
                id("dungeons_arise", "find_thornborn_towers"), "dungeons_arise");
        for (Map<ResourceLocation, String> group : List.of(parents, children)) {
            group.forEach((advancement, mod) -> helper.assertTrue(
                    (server.getAdvancements().tree().get(advancement) != null) == loaded(mod),
                    advancement + (loaded(mod) ? " is not in the advancement tree" : " loaded without " + mod)));
        }
        parents.keySet().stream().map(server.getAdvancements()::get).filter(Objects::nonNull)
                .forEach(parent -> helper.assertTrue(parent.value().display().isEmpty(),
                        parent.id() + " shows in the advancements screen"));
        helper.succeed();
    }

    /**
     * The emote trigger counts the other players within 16 blocks of the player, spectators excepted, and its
     * {@code players_nearby} condition reads that count. Runs without Emotecraft.
     */
    @GameTest(template = "empty")
    public static void emotesCountPlayersNearby(GameTestHelper helper) {
        ServerLevel level = helper.getLevel();
        BlockPos floor = helper.absolutePos(BlockPos.ZERO);
        ServerPlayer waving = fakePlayer(level, "waving", floor, 0);
        ServerPlayer near = fakePlayer(level, "near", floor, 10);
        ServerPlayer far = fakePlayer(level, "far", floor, 17);
        try {
            helper.assertTrue(Emotes.playersNearby(waving, List.of(waving)) == 0, "the player counted itself");
            helper.assertTrue(Emotes.playersNearby(waving, List.of(waving, far)) == 0, "17 blocks counted as near");
            helper.assertTrue(Emotes.playersNearby(waving, List.of(waving, near, far)) == 1,
                    "a player 10 blocks away did not count");
            near.setGameMode(GameType.SPECTATOR);
            helper.assertTrue(Emotes.playersNearby(waving, List.of(waving, near)) == 0, "a spectator counted");
        } finally {
            near.setGameMode(GameType.SURVIVAL);
        }
        Criterion<?> criterion = Criterion.CODEC.parse(RegistryOps.create(JsonOps.INSTANCE, level.registryAccess()),
                JsonParser.parseString("{\"trigger\": \"cosmiocraft:emote_played\","
                        + " \"conditions\": {\"players_nearby\": {\"min\": 1}}}")).getOrThrow();
        helper.assertTrue(criterion.trigger() == Triggers.EMOTE_PLAYED.get(), "the trigger id is not registered");
        EmotePlayedTrigger.TriggerInstance instance = (EmotePlayedTrigger.TriggerInstance) criterion.triggerInstance();
        helper.assertTrue(!instance.matches(0) && instance.matches(1) && instance.matches(3),
                "players_nearby {min: 1} does not read the count");
        helper.succeed();
    }

    /**
     * Loyalty returns a thrown weapon as the game itself does: one step of speed for each level. Northstar Structures
     * replaces the enchantment and counts from zero for its Medusa sword, so a trident with Loyalty I never came back.
     * The mod's own copy keeps that count for the entity types in its tag alone, which is empty without that mod. Runs
     * without Northstar Structures.
     */
    @GameTest(template = "empty")
    public static void loyaltyBringsATridentBack(GameTestHelper helper) {
        ServerLevel level = helper.getLevel();
        Holder<Enchantment> loyalty = level.registryAccess().registryOrThrow(Registries.ENCHANTMENT)
                .getHolderOrThrow(Enchantments.LOYALTY);
        BlockPos floor = helper.absolutePos(BlockPos.ZERO);
        for (int enchanted = 0; enchanted <= 3; enchanted++) {
            ItemStack trident = new ItemStack(Items.TRIDENT);
            if (enchanted > 0) {
                trident.enchant(loyalty, enchanted);
            }
            ThrownTrident thrown = new ThrownTrident(level, floor.getX(), floor.getY(), floor.getZ(), trident);
            int speed = EnchantmentHelper.getTridentReturnToOwnerAcceleration(level, trident, thrown);
            helper.assertTrue(speed == enchanted, "Loyalty " + enchanted + " returns a trident at speed " + speed);
        }
        // The mod's copy is the one loaded, in place of the game's: it alone names the mod's item tag.
        ResourceLocation items = id(CosmioCraft.MOD_ID, "enchantable/loyalty");
        helper.assertTrue(loyalty.value().definition().supportedItems().unwrapKey()
                        .filter(tag -> tag.location().equals(items)).isPresent(),
                "the game's own Loyalty is loaded, not the mod's");
        helper.assertTrue(new ItemStack(Items.TRIDENT).supportsEnchantment(loyalty), "Loyalty is refused on a trident");
        helper.assertTrue(!new ItemStack(Items.DIAMOND_SWORD).supportsEnchantment(loyalty), "Loyalty goes on a sword");
        helper.succeed();
    }

    /**
     * A wild monster does not walk through a portal into a dimension that is left to its own mobs: the game's creeper
     * is held back from the Aether and let into the Twilight Forest, whose own lists hold it, and into the Nether.
     * One with a name tag travels anywhere. The mod's rules for the six dimensions load without those mods, and the
     * event is the one a portal fires, so this runs without the dimensions.
     */
    @GameTest(template = "empty")
    public static void wildMonstersStayOutOfOtherModsDimensions(GameTestHelper helper) {
        // Made by hand: a mob that the test helper spawns is marked as never despawning.
        Creeper creeper = Objects.requireNonNull(EntityType.CREEPER.create(helper.getLevel()));
        helper.assertTrue(!CommonHooks.onTravelToDimension(creeper, dimension("aether", "the_aether")),
                "a wild creeper may walk into the Aether");
        helper.assertTrue(!CommonHooks.onTravelToDimension(creeper, dimension("northstar", "moon")),
                "a wild creeper may walk onto the Moon");
        helper.assertTrue(CommonHooks.onTravelToDimension(creeper, dimension("twilightforest", "twilight_forest")),
                "a creeper is held back from the Twilight Forest, which lists it");
        helper.assertTrue(CommonHooks.onTravelToDimension(creeper, Level.NETHER),
                "a creeper is held back from the Nether");
        Cow cow = Objects.requireNonNull(EntityType.COW.create(helper.getLevel()));
        helper.assertTrue(CommonHooks.onTravelToDimension(cow, dimension("aether", "the_aether")),
                "a cow is held back from the Aether");
        creeper.setPersistenceRequired();
        helper.assertTrue(CommonHooks.onTravelToDimension(creeper, dimension("aether", "the_aether")),
                "a creeper that never despawns is held back from the Aether");
        helper.succeed();
    }

    /**
     * The loot tables that stand in for the ones other mods lack read as loot tables. Each loads only with its mod,
     * so here they are read from their files, their conditions left aside. A stand-in for a block's own drop names
     * an item of its mod, which this server does not have: it is counted and not read.
     */
    @GameTest(template = "empty")
    public static void lootTableStandInsAreLootTables(GameTestHelper helper) {
        MinecraftServer server = helper.getLevel().getServer();
        RegistryOps<JsonElement> ops = RegistryOps.create(JsonOps.INSTANCE, server.registryAccess());
        Map<ResourceLocation, Resource> files = server.getResourceManager().listResources("loot_table",
                file -> !file.getNamespace().equals(CosmioCraft.MOD_ID) && file.getPath().endsWith(".json"));
        int standIns = 0;
        for (Map.Entry<ResourceLocation, Resource> file : files.entrySet()) {
            JsonObject json;
            try (Reader reader = file.getValue().openAsReader()) {
                json = JsonParser.parseReader(reader).getAsJsonObject();
            } catch (IOException | RuntimeException e) {
                throw new IllegalStateException(file.getKey() + " is not readable", e);
            }
            if (json.remove("neoforge:conditions") == null) {
                continue;
            }
            standIns++;
            if (file.getKey().getPath().startsWith("loot_table/blocks/")
                    && !ModList.get().isLoaded(file.getKey().getNamespace())) {
                continue;
            }
            helper.assertTrue(LootTable.DIRECT_CODEC.parse(ops, json).isSuccess(), file.getKey() + " is no loot table");
        }
        helper.assertTrue(standIns >= 20, "only " + standIns + " stand-in loot tables found");
        helper.succeed();
    }

    private static ResourceKey<Level> dimension(String namespace, String path) {
        return ResourceKey.create(Registries.DIMENSION, id(namespace, path));
    }

    /**
     * The triggers behind the quests' hidden advancements are registered and read their conditions: a chat message
     * shares a waypoint only when Xaero's Minimap wrote it, and a lunar event condition names one event. Runs without
     * the mods that fire them.
     */
    @GameTest(template = "empty")
    public static void questTriggersReadTheirConditions(GameTestHelper helper) {
        helper.assertTrue(Speaking.sharesWaypoint("xaero-waypoint:Base:B:10:64:-20:6:false:0:Internal-overworld")
                && Speaking.sharesWaypoint("xaero_waypoint_add:Base:B:10:64:-20:6:false:0")
                && !Speaking.sharesWaypoint("meet at xaero-waypoint:Base") && !Speaking.sharesWaypoint("hello"),
                "waypoint messages are not told apart from other chat");
        RegistryOps<JsonElement> ops = RegistryOps.create(JsonOps.INSTANCE, helper.getLevel().registryAccess());
        Criterion<?> shared = criterion(ops,
                "{\"trigger\": \"cosmiocraft:spoke\", \"conditions\": {\"shares_waypoint\": true}}");
        Criterion<?> spoke = criterion(ops, "{\"trigger\": \"cosmiocraft:spoke\"}");
        helper.assertTrue(shared.trigger() == Triggers.SPOKE.get(), "cosmiocraft:spoke is not registered");
        SpokeTrigger.TriggerInstance waypoint = (SpokeTrigger.TriggerInstance) shared.triggerInstance();
        SpokeTrigger.TriggerInstance any = (SpokeTrigger.TriggerInstance) spoke.triggerInstance();
        helper.assertTrue(waypoint.matches(true) && !waypoint.matches(false) && any.matches(true) && any.matches(false),
                "shares_waypoint is not read");
        Criterion<?> ended = criterion(ops, "{\"trigger\": \"cosmiocraft:lunar_event_ended\","
                + " \"conditions\": {\"lunar_event\": \"enhancedcelestials2defaultlunarevents:blood_moon\"}}");
        helper.assertTrue(ended.trigger() == Triggers.LUNAR_EVENT_ENDED.get(),
                "cosmiocraft:lunar_event_ended is not registered");
        LunarEventTrigger.TriggerInstance blood = (LunarEventTrigger.TriggerInstance) ended.triggerInstance();
        helper.assertTrue(blood.matches(id("enhancedcelestials2defaultlunarevents", "blood_moon"))
                && !blood.matches(id("enhancedcelestials2defaultlunarevents", "super_blood_moon")),
                "lunar_event does not name one event");
        helper.assertTrue(criterion(ops, "{\"trigger\": \"cosmiocraft:enchanted_during_lunar_event\"}").trigger()
                        == Triggers.ENCHANTED_DURING_LUNAR_EVENT.get()
                && criterion(ops, "{\"trigger\": \"cosmiocraft:voice_group_joined\"}").trigger()
                        == Triggers.VOICE_GROUP_JOINED.get()
                && criterion(ops, "{\"trigger\": \"cosmiocraft:chunk_claimed\"}").trigger()
                        == Triggers.CHUNK_CLAIMED.get(),
                "a trigger id is not registered");
        helper.succeed();
    }

    private static Criterion<?> criterion(RegistryOps<JsonElement> ops, String json) {
        return Criterion.CODEC.parse(ops, JsonParser.parseString(json)).getOrThrow();
    }

    private static ServerPlayer fakePlayer(ServerLevel level, String name, BlockPos floor, int east) {
        UUID uuid = UUID.nameUUIDFromBytes(("cosmiocraft-test-" + name).getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = FakePlayerFactory.get(level, new GameProfile(uuid, "test_" + name));
        player.moveTo(floor.getX() + 0.5 + east, floor.getY() + 1.0, floor.getZ() + 0.5);
        return player;
    }

    @GameTestGenerator
    public static List<TestFunction> testsWithOptionalMods() {
        List<TestFunction> tests = new ArrayList<>();
        if (loaded("northstar")) {
            tests.add(test("landingonthemoon", GameContentGameTests::landingOnTheMoon));
            tests.add(test("nightonmercury", GameContentGameTests::nightOnMercury));
        }
        if (loaded("northstar", "farmersdelight")) {
            tests.add(test("mealonmars", GameContentGameTests::mealOnMars));
        }
        if (loaded("northstar", "biomesoplenty")) {
            tests.add(test("treeonmars", GameContentGameTests::treeOnMars));
        }
        if (loaded("northstar", "brewinandchewin")) {
            tests.add(test("spiritsareweakerfuel", GameContentGameTests::spiritsAreWeakerFuel));
        }
        if (loaded("brewinandchewin")) {
            tests.add(test("keghandsspiritstopipes", GameContentGameTests::kegHandsSpiritsToPipes));
        }
        if (loaded("quark")) {
            tests.add(test("openingthematrixtable", GameContentGameTests::openingTheMatrixTable));
        }
        if (loaded("simplyswords")) {
            tests.add(test("holdingauniqueweapon", GameContentGameTests::holdingAUniqueWeapon));
        }
        if (loaded(Emotes.MOD_ID)) {
            tests.add(test("wavinghello", GameContentGameTests::wavingHello));
        }
        if (loaded("northstar_structures")) {
            tests.add(test("loyaltyonthemedusasword", GameContentGameTests::loyaltyOnTheMedusaSword));
        }
        return tests;
    }

    private static TestFunction test(String name, Consumer<GameTestHelper> body) {
        return new TestFunction("cosmiocraftcontent", "gamecontentgametests." + name, TEMPLATE, 400, 0L, true, body);
    }

    /**
     * With Northstar Structures loaded, the mod's Loyalty is the one the game keeps (loyaltyBringsATridentBack runs
     * too, and fails on that mod's copy), the Medusa sword takes the enchantment, and the sword as thrown keeps that
     * mod's count from zero: its own code adds what it needs to the number.
     */
    private static void loyaltyOnTheMedusaSword(GameTestHelper helper) {
        ServerLevel level = helper.getLevel();
        Holder<Enchantment> loyalty = level.registryAccess().registryOrThrow(Registries.ENCHANTMENT)
                .getHolderOrThrow(Enchantments.LOYALTY);
        ItemStack sword = new ItemStack(BuiltInRegistries.ITEM.get(id("northstar_structures", "medusa_sword")));
        helper.assertTrue(!sword.isEmpty(), "Northstar Structures has no medusa_sword");
        helper.assertTrue(sword.supportsEnchantment(loyalty), "Loyalty is refused on the Medusa sword");
        Entity thrown = BuiltInRegistries.ENTITY_TYPE.get(id("northstar_structures", "medusa_projectile"))
                .create(level);
        helper.assertTrue(thrown != null && thrown.getType().is(TagKey.create(Registries.ENTITY_TYPE,
                id(CosmioCraft.MOD_ID, "loyalty_from_zero"))), "the thrown Medusa sword is not in loyalty_from_zero");
        for (int enchanted = 1; enchanted <= 3; enchanted++) {
            ItemStack stack = sword.copy();
            stack.enchant(loyalty, enchanted);
            int speed = EnchantmentHelper.getTridentReturnToOwnerAcceleration(level, stack, thrown);
            helper.assertTrue(speed == enchanted - 1,
                    "Loyalty " + enchanted + " returns the Medusa sword at speed " + speed);
        }
        helper.succeed();
    }

    /**
     * The advancement's criterion as loaded, and the same criterion decoded again with its planet replaced by the
     * overworld: the GameTest world has the overworld only (GameTestServer builds the flat preset without datapack
     * dimensions), so the rest of each criterion (on the ground, night, the meal, the leaves) is tested there.
     */
    private record Criteria(SimpleCriterionTrigger.SimpleInstance asLoaded,
                            SimpleCriterionTrigger.SimpleInstance inOverworld) {
    }

    private static Criteria criteria(GameTestHelper helper, String advancement, String criterion) {
        MinecraftServer server = helper.getLevel().getServer();
        AdvancementHolder holder = server.getAdvancements().get(id(CosmioCraft.MOD_ID, advancement));
        helper.assertTrue(holder != null, advancement + " did not load");
        JsonObject json;
        try (Reader reader = server.getResourceManager()
                .getResourceOrThrow(id(CosmioCraft.MOD_ID, "advancement/" + advancement + ".json")).openAsReader()) {
            json = JsonParser.parseReader(reader).getAsJsonObject();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        String text = json.getAsJsonObject("criteria").get(criterion).toString()
                .replaceAll("\"northstar:(moon|mars|venus|mercury|[a-z]+_orbit)\"", "\"minecraft:overworld\"");
        Criterion<?> moved = Criterion.CODEC.parse(RegistryOps.create(JsonOps.INSTANCE, server.registryAccess()),
                JsonParser.parseString(text)).getOrThrow();
        return new Criteria((SimpleCriterionTrigger.SimpleInstance) holder.value().criteria().get(criterion)
                .triggerInstance(), (SimpleCriterionTrigger.SimpleInstance) moved.triggerInstance());
    }

    private static boolean playerMatches(SimpleCriterionTrigger.SimpleInstance instance, ServerPlayer player) {
        return instance.player().map(predicate -> predicate.matches(EntityPredicate.createContext(player, player)))
                .orElse(true);
    }

    /**
     * A fake player standing on {@code block}, placed in the test structure. It never joins the server: a mock player
     * that does fails as soon as a mod sends it a network payload.
     */
    private static ServerPlayer standOn(GameTestHelper helper, BlockState block) {
        helper.setBlock(BlockPos.ZERO, block);
        BlockPos floor = helper.absolutePos(BlockPos.ZERO);
        UUID uuid = UUID.nameUUIDFromBytes(floor.toString().getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = FakePlayerFactory.get(helper.getLevel(), new GameProfile(uuid, "[CosmioCraft test]"));
        player.moveTo(floor.getX() + 0.5, floor.getY() + 1.0, floor.getZ() + 0.5);
        player.setOnGround(true);
        return player;
    }

    private static void landingOnTheMoon(GameTestHelper helper) {
        Criteria moon = criteria(helper, "mission/moon", "on_the_moon");
        ServerPlayer player = standOn(helper, Blocks.STONE.defaultBlockState());
        helper.assertFalse(playerMatches(moon.asLoaded(), player), "a landing on the Moon counted in the overworld");
        player.setOnGround(false);
        helper.assertFalse(playerMatches(moon.inOverworld(), player), "a landing counted in mid-air");
        player.setOnGround(true);
        helper.assertTrue(playerMatches(moon.inOverworld(), player), "standing on the ground did not count");
        helper.succeed();
    }

    private static void nightOnMercury(GameTestHelper helper) {
        Criteria night = criteria(helper, "mission/mercury_night", "mercury_at_night");
        ServerLevel level = helper.getLevel();
        long time = level.getDayTime();
        ServerPlayer player = standOn(helper, Blocks.STONE.defaultBlockState());
        try {
            level.setDayTime(18000);
            helper.assertFalse(playerMatches(night.asLoaded(), player), "a night on Mercury counted in the overworld");
            helper.assertTrue(playerMatches(night.inOverworld(), player), "midnight did not count as night");
            level.setDayTime(24000L * 5 + 18000);
            helper.assertTrue(playerMatches(night.inOverworld(), player), "midnight of a later day did not count");
            level.setDayTime(6000);
            helper.assertFalse(playerMatches(night.inOverworld(), player), "noon counted as night");
        } finally {
            level.setDayTime(time);
        }
        helper.succeed();
    }

    private static void mealOnMars(GameTestHelper helper) {
        Criteria meal = criteria(helper, "meals/mars", "meal_on_mars");
        ConsumeItemTrigger.TriggerInstance eaten = (ConsumeItemTrigger.TriggerInstance) meal.inOverworld();
        ServerPlayer player = standOn(helper, Blocks.STONE.defaultBlockState());
        ItemStack stew = new ItemStack(BuiltInRegistries.ITEM.get(id("farmersdelight", "beef_stew")));
        helper.assertFalse(playerMatches(meal.asLoaded(), player), "a meal on Mars counted in the overworld");
        helper.assertTrue(playerMatches(eaten, player) && eaten.matches(stew), "beef stew did not count as a meal");
        helper.assertFalse(eaten.matches(new ItemStack(BuiltInRegistries.ITEM.get(id("minecraft", "mushroom_stew")))),
                "a vanilla stew counted as a Delight meal");
        helper.succeed();
    }

    private static void treeOnMars(GameTestHelper helper) {
        Criteria tree = criteria(helper, "garden/mars_tree", "on_grown_tree");
        Block leaves = BuiltInRegistries.BLOCK.get(id("biomesoplenty", "jacaranda_leaves"));
        ServerPlayer player = standOn(helper, leaves.defaultBlockState().setValue(LeavesBlock.PERSISTENT, true));
        helper.assertFalse(playerMatches(tree.inOverworld(), player), "leaves placed by hand counted as a grown tree");
        helper.setBlock(BlockPos.ZERO, leaves.defaultBlockState().setValue(LeavesBlock.PERSISTENT, false));
        helper.assertTrue(playerMatches(tree.inOverworld(), player), "standing on grown leaves did not count");
        helper.assertFalse(playerMatches(tree.asLoaded(), player), "a tree on Mars counted in the overworld");
        helper.setBlock(BlockPos.ZERO, Blocks.OAK_LEAVES.defaultBlockState().setValue(LeavesBlock.PERSISTENT, false));
        helper.assertFalse(playerMatches(tree.inOverworld(), player), "a vanilla tree counted");
        helper.succeed();
    }

    /** Northstar's own lookup: vodka is a fuel, with less energy per millibucket than biofuel. */
    private static void spiritsAreWeakerFuel(GameTestHelper helper) {
        try {
            Class<?> fuelType = Class.forName("com.lightning.northstar.contraption.FuelType");
            fuelType.getMethod("recacheFuels", RegistryAccess.class).invoke(null, helper.getLevel().registryAccess());
            Object spirits = fuelType.getMethod("getFuelType", Fluid.class)
                    .invoke(null, BuiltInRegistries.FLUID.get(id("brewinandchewin", "vodka")));
            Object biofuel = fuelType.getMethod("getFuelType", Fluid.class)
                    .invoke(null, BuiltInRegistries.FLUID.get(id("northstar", "biofuel")));
            helper.assertTrue(spirits != null, "vodka is not a Northstar fuel");
            helper.assertTrue(biofuel != null, "biofuel is not a Northstar fuel");
            float spiritsEnergy = (float) fuelType.getMethod("gjPerMb").invoke(spirits);
            float biofuelEnergy = (float) fuelType.getMethod("gjPerMb").invoke(biofuel);
            helper.assertTrue(spiritsEnergy > 0 && spiritsEnergy < biofuelEnergy,
                    "spirits give " + spiritsEnergy + " GJ/mB, biofuel " + biofuelEnergy);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("Northstar's FuelType changed", e);
        }
        helper.succeed();
    }

    /** A keg exposes its tank to pipes, so a keg of spirits can feed a rocket's fuel tanks. */
    private static void kegHandsSpiritsToPipes(GameTestHelper helper) {
        BlockPos keg = BlockPos.ZERO;
        helper.setBlock(keg, BuiltInRegistries.BLOCK.get(id("brewinandchewin", "keg")));
        IFluidHandler tank = helper.getLevel().getCapability(Capabilities.FluidHandler.BLOCK, helper.absolutePos(keg),
                Direction.DOWN);
        helper.assertTrue(tank != null, "the keg has no fluid handler");
        Fluid vodka = BuiltInRegistries.FLUID.get(id("brewinandchewin", "vodka"));
        int filled = tank.fill(new FluidStack(vodka, 1000), IFluidHandler.FluidAction.EXECUTE);
        helper.assertTrue(filled > 0, "the keg took no vodka");
        FluidStack drained = tank.drain(250, IFluidHandler.FluidAction.EXECUTE);
        helper.assertTrue(drained.getFluid() == vodka && drained.getAmount() == 250,
                "the keg gave " + drained.getAmount() + " mB of " + BuiltInRegistries.FLUID.getKey(drained.getFluid()));
        helper.succeed();
    }

    /**
     * Waving Hello: Emotecraft's own server event, fired for a player who has another player 8 blocks away, grants
     * {@code cosmiocraft:social/emote}; with the only other player 40 blocks away it does not. The players are made
     * here and put in the player list and the level only for the moment of the check: a mock player that joins the
     * server fails as soon as a mod sends it a network payload, and a fake player cannot earn advancements.
     */
    private static void wavingHello(GameTestHelper helper) {
        MinecraftServer server = helper.getLevel().getServer();
        ServerLevel level = helper.getLevel();
        AdvancementHolder emote = server.getAdvancements().get(id(CosmioCraft.MOD_ID, "social/emote"));
        helper.assertTrue(emote != null, "social/emote did not load");
        helper.assertTrue(Emotes.listening(), "the listener is not registered with Emotecraft");
        BlockPos floor = helper.absolutePos(BlockPos.ZERO);
        ServerPlayer waving = player(server, level, "waving", floor, 0);
        ServerPlayer friend = player(server, level, "friend", floor, 8);
        ServerPlayer stranger = player(server, level, "stranger", floor, 40);
        Map<UUID, ServerPlayer> byUuid = playersByUuid(server);
        List<ServerPlayer> inLevel = level.players();
        try {
            byUuid.put(waving.getUUID(), waving);
            inLevel.add(waving);
            inLevel.add(stranger);
            emotecraftReportsEmote(waving.getUUID());
            helper.assertFalse(waving.getAdvancements().getOrStartProgress(emote).isDone(),
                    "an emote counted with nobody within 16 blocks");
            inLevel.add(friend);
            emotecraftReportsEmote(waving.getUUID());
            helper.assertTrue(waving.getAdvancements().getOrStartProgress(emote).isDone(),
                    "an emote with a player 8 blocks away did not count");
        } finally {
            byUuid.remove(waving.getUUID());
            inLevel.removeAll(List.of(waving, friend, stranger));
            for (ServerPlayer player : List.of(waving, friend, stranger)) {
                player.getAdvancements().stopListening();
            }
        }
        helper.succeed();
    }

    /** Opening Quark's matrix enchanting table grants {@code cosmiocraft:tools/matrix_table}; a vanilla one doesn't. */
    private static void openingTheMatrixTable(GameTestHelper helper) {
        BlockPos table = helper.absolutePos(BlockPos.ZERO);
        ServerPlayer player = player(helper.getLevel().getServer(), helper.getLevel(), "matrix", table, 1);
        AdvancementHolder matrix = helper.getLevel().getServer().getAdvancements()
                .get(id(CosmioCraft.MOD_ID, "tools/matrix_table"));
        helper.assertTrue(matrix != null, "tools/matrix_table did not load");
        try {
            helper.setBlock(BlockPos.ZERO, Blocks.ENCHANTING_TABLE);
            CriteriaTriggers.DEFAULT_BLOCK_USE.trigger(player, table);
            helper.assertFalse(player.getAdvancements().getOrStartProgress(matrix).isDone(),
                    "a vanilla enchanting table counted");
            helper.setBlock(BlockPos.ZERO, BuiltInRegistries.BLOCK.get(id("quark", "matrix_enchanter")));
            CriteriaTriggers.DEFAULT_BLOCK_USE.trigger(player, table);
            helper.assertTrue(player.getAdvancements().getOrStartProgress(matrix).isDone(),
                    "the matrix enchanting table did not count");
        } finally {
            player.getAdvancements().stopListening();
        }
        helper.succeed();
    }

    /** Any of Simply Swords' unique weapons counts for {@code cosmiocraft:tools/unique_weapon}; its tablet doesn't. */
    private static void holdingAUniqueWeapon(GameTestHelper helper) {
        InventoryChangeTrigger.TriggerInstance unique = (InventoryChangeTrigger.TriggerInstance)
                criteria(helper, "tools/unique_weapon", "unique_weapon").asLoaded();
        ServerPlayer player = standOn(helper, Blocks.STONE.defaultBlockState());
        for (Map.Entry<String, Boolean> item : Map.of("emberblade", true, "brimstone_claymore", true,
                "runic_tablet", false, "iron_claymore", false).entrySet()) {
            ItemStack stack = new ItemStack(BuiltInRegistries.ITEM.get(id("simplyswords", item.getKey())));
            helper.assertFalse(stack.isEmpty(), "Simply Swords has no " + item.getKey());
            helper.assertTrue(unique.matches(player.getInventory(), stack, 0, 0, 0) == item.getValue(),
                    item.getKey() + (item.getValue() ? " did not count" : " counted"));
        }
        helper.succeed();
    }

    private static ServerPlayer player(MinecraftServer server, ServerLevel level, String name, BlockPos floor,
            int east) {
        UUID uuid = UUID.nameUUIDFromBytes(("cosmiocraft-emote-" + name).getBytes(StandardCharsets.UTF_8));
        ServerPlayer player = new ServerPlayer(server, level, new GameProfile(uuid, "test_" + name),
                ClientInformation.createDefault());
        // The five-argument moveTo: ServerPlayer's three-argument one tells the (missing) connection.
        player.moveTo(floor.getX() + 0.5 + east, floor.getY() + 1.0, floor.getZ() + 0.5, 0.0F, 0.0F);
        return player;
    }

    @SuppressWarnings("unchecked")
    private static Map<UUID, ServerPlayer> playersByUuid(MinecraftServer server) {
        try {
            Field field = PlayerList.class.getDeclaredField("playersByUUID");
            field.setAccessible(true);
            return (Map<UUID, ServerPlayer>) field.get(server.getPlayerList());
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("PlayerList changed", e);
        }
    }

    /** What Emotecraft's server does when a player's emote goes out: ServerEmoteEvents.EMOTE_PLAY, by UUID. */
    private static void emotecraftReportsEmote(UUID player) {
        try {
            Class<?> events = Class.forName("io.github.kosmx.emotes.api.events.server.ServerEmoteEvents");
            Class<?> listenerType = Class.forName(events.getName() + "$EmotePlayEvent");
            Class<?> animation = Class.forName("dev.kosmx.playerAnim.core.data.KeyframeAnimation");
            Object event = events.getField("EMOTE_PLAY").get(null);
            Object invoker = event.getClass().getMethod("invoker").invoke(event);
            listenerType.getMethod("onEmotePlay", animation, UUID.class).invoke(invoker, null, player);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("Emotecraft's server API changed", e);
        }
    }

    /**
     * The recipe viewer's "where it comes from" file names real things: every item, mob and block of the game itself
     * that it names is in this game. (Other mods' ids can only be checked in a game that has those mods.)
     */
    @GameTest(template = "empty")
    public static void theSourcesFileNamesTheGamesOwnThings(GameTestHelper helper) {
        List<ItemSources> all = ItemSources.load();
        helper.assertTrue(all.size() > 500, "sources.json has " + all.size() + " entries");
        int checked = 0;
        for (ItemSources sources : all) {
            if (sources.item().startsWith("minecraft:")) {
                helper.assertTrue(BuiltInRegistries.ITEM.getOptional(ResourceLocation.parse(sources.item())).isPresent(),
                        "no item " + sources.item());
                checked++;
            }
            for (String mob : sources.mobs()) {
                if (mob.startsWith("minecraft:")) {
                    helper.assertTrue(BuiltInRegistries.ENTITY_TYPE.getOptional(ResourceLocation.parse(mob)).isPresent(),
                            "no mob " + mob);
                    checked++;
                }
            }
            for (String block : sources.blocks()) {
                if (block.startsWith("minecraft:")) {
                    helper.assertTrue(BuiltInRegistries.BLOCK.getOptional(ResourceLocation.parse(block)).isPresent(),
                            "no block " + block);
                    checked++;
                }
            }
        }
        helper.assertTrue(checked > 200, "only " + checked + " of the game's own ids were named");
        helper.succeed();
    }

    /**
     * Each music disc of the pack is an item with a song the game has loaded, the song's sound is one of the music
     * file's, and the mod has no song without a disc: the list in {@link MusicDiscs} and the song files that
     * {@code tools/build-music.py} writes from {@code pack/music.json} are the same list.
     */
    @GameTest(template = "empty")
    public static void everyMusicDiscHasItsSong(GameTestHelper helper) {
        Registry<JukeboxSong> songs = helper.getLevel().registryAccess().registryOrThrow(Registries.JUKEBOX_SONG);
        for (String key : MusicDiscs.KEYS) {
            Item disc = BuiltInRegistries.ITEM.getOptional(MusicDiscs.item(key)).orElse(null);
            helper.assertTrue(disc != null, "no item " + MusicDiscs.item(key));
            JukeboxPlayable playable = new ItemStack(disc).get(net.minecraft.core.component.DataComponents.JUKEBOX_PLAYABLE);
            helper.assertTrue(playable != null, MusicDiscs.item(key) + " plays nothing");
            Holder<JukeboxSong> song = playable.song().unwrap(helper.getLevel().registryAccess()).orElse(null);
            helper.assertTrue(song != null, "the game has no jukebox song " + MusicDiscs.song(key).location());
            ResourceLocation sound = song.value().soundEvent().value().getLocation();
            helper.assertTrue(sound.equals(ResourceLocation.fromNamespaceAndPath("cosmiocraft_music", "disc." + key)),
                    key + " plays " + sound);
            helper.assertTrue(song.value().lengthInSeconds() > 60, key + " is " + song.value().lengthInSeconds() + " s long");
        }
        List<String> own = songs.keySet().stream().filter(id -> id.getNamespace().equals(CosmioCraft.MOD_ID))
                .map(ResourceLocation::getPath).sorted().toList();
        helper.assertTrue(own.equals(MusicDiscs.KEYS.stream().sorted().toList()),
                "the mod's jukebox songs are " + own + ", its discs " + MusicDiscs.KEYS);
        LootTable chest = helper.getLevel().getServer().reloadableRegistries().getLootTable(ResourceKey.create(
                Registries.LOOT_TABLE, ResourceLocation.fromNamespaceAndPath(CosmioCraft.MOD_ID, "chests/world/music_disc")));
        helper.assertTrue(chest != LootTable.EMPTY, "no loot table cosmiocraft:chests/world/music_disc");
        helper.succeed();
    }
}
