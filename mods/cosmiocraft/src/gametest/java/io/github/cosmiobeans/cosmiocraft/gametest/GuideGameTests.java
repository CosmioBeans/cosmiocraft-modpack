package io.github.cosmiobeans.cosmiocraft.gametest;

import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import io.github.cosmiobeans.cosmiocraft.guide.MobHomes;
import java.util.BitSet;
import java.util.List;
import java.util.Map;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/** What the server tells the Guide of where the mobs live. */
@GameTestHolder(CosmioCraft.MOD_ID)
@PrefixGameTestTemplate(false)
public final class GuideGameTests {
    private GuideGameTests() {
    }

    private static List<String> places(Map<ResourceLocation, BitSet> homes, String mob, List<ResourceLocation> places) {
        return homes.getOrDefault(ResourceLocation.withDefaultNamespace(mob), new BitSet()).stream()
                .mapToObj(place -> places.get(place).getPath()).toList();
    }

    /** Biomes and structures come from the lists the game spawns mobs by, and survive the way to the player. */
    @GameTest(template = "empty")
    public static void theServerTellsWhereMobsLive(GameTestHelper helper) {
        MobHomes homes = MobHomes.read(MobHomes.of(helper.getLevel().getServer()).write());
        List<ResourceLocation> biomes = homes.biomes().stream().map(MobHomes.Home::biome).toList();
        List<String> cow = places(homes.inBiomes(), "cow", biomes);
        helper.assertTrue(cow.contains("plains"), "cows live in " + cow);
        List<String> strider = places(homes.inBiomes(), "strider", biomes);
        helper.assertTrue(strider.contains("nether_wastes") && !strider.contains("plains"), "striders live in " + strider);
        List<String> blaze = places(homes.inStructures(), "blaze", homes.structures());
        helper.assertTrue(blaze.equals(List.of("fortress")), "blazes live in " + blaze);
        helper.succeed();
    }
}
