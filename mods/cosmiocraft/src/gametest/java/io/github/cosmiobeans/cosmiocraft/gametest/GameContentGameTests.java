package io.github.cosmiobeans.cosmiocraft.gametest;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.authlib.GameProfile;
import com.mojang.serialization.JsonOps;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.advancements.Criterion;
import net.minecraft.advancements.critereon.ConsumeItemTrigger;
import net.minecraft.advancements.critereon.EntityPredicate;
import net.minecraft.advancements.critereon.SimpleCriterionTrigger;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestGenerator;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.gametest.framework.TestFunction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.RegistryOps;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.LeavesBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.material.Fluid;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.capabilities.Capabilities;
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
        helper.assertTrue(title.equals("Mission log"), "the server reads the root's title as " + title);
        if (loaded("northstar")) {
            Registry<?> fuels = server.registryAccess()
                    .registryOrThrow(ResourceKey.createRegistryKey(id("northstar", "fuel_type")));
            helper.assertTrue(fuels.containsKey(id(CosmioCraft.MOD_ID, "spirits")) == loaded("brewinandchewin"),
                    "the spirits fuel type does not follow Brewin' and Chewin'");
        }
        helper.succeed();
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
        return tests;
    }

    private static TestFunction test(String name, Consumer<GameTestHelper> body) {
        return new TestFunction("cosmiocraftcontent", "gamecontentgametests." + name, TEMPLATE, 400, 0L, true, body);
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
}
