package io.github.cosmiobeans.cosmiocraft.spawn;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.MobSpawnSettings;
import net.neoforged.neoforge.common.world.BiomeModifier;
import net.neoforged.neoforge.common.world.ModifiableBiomeInfo;

/**
 * A biome modifier ({@code cosmiocraft:own_spawns}) that leaves a dimension its own mobs. In every biome of the mods
 * named in {@code biomes_of}, a spawn stays only if its mob is from one of the mods named in {@code mobs_of}; both
 * lists hold namespaces. It runs once every mod has added and changed its spawns (the AFTER_EVERYTHING phase), so it
 * also catches spawns that a mod adds in code or to every biome there is, as Born in Chaos does with 45 of its mobs.
 * A mod that isn't installed matches nothing. {@code data/cosmiocraft/neoforge/biome_modifier} holds one file for
 * each dimension. Spawners and structures are not biome spawns and stay as they are; {@link OwnDimensions} holds back
 * the monsters that would walk in through a portal, unless the file says {@code "monsters_enter": true}: that is
 * for a dimension that holds what players put there and that no portal leads to, such as the spatial storage of
 * Applied Energistics 2, where a room is stored with the mobs that stand in it.
 */
public record OwnSpawns(List<String> biomesOf, List<String> mobsOf, boolean monstersEnter) implements BiomeModifier {
    private static final AtomicInteger TAKEN_OUT = new AtomicInteger();

    public static final MapCodec<OwnSpawns> CODEC = RecordCodecBuilder.mapCodec(instance -> instance.group(
            Codec.STRING.listOf().fieldOf("biomes_of").forGetter(OwnSpawns::biomesOf),
            Codec.STRING.listOf().fieldOf("mobs_of").forGetter(OwnSpawns::mobsOf),
            Codec.BOOL.optionalFieldOf("monsters_enter", false).forGetter(OwnSpawns::monstersEnter)
    ).apply(instance, OwnSpawns::new));

    /** A rule that also holds wild monsters back. */
    public OwnSpawns(List<String> biomesOf, List<String> mobsOf) {
        this(biomesOf, mobsOf, false);
    }

    @Override
    public void modify(Holder<Biome> biome, Phase phase, ModifiableBiomeInfo.BiomeInfo.Builder builder) {
        if (phase != Phase.AFTER_EVERYTHING) {
            return;
        }
        String biomeMod = biome.unwrapKey().map(key -> key.location().getNamespace()).orElse("");
        if (!biomesOf.contains(biomeMod)) {
            return;
        }
        for (MobCategory category : MobCategory.values()) {
            List<MobSpawnSettings.SpawnerData> spawners = builder.getMobSpawnSettings().getSpawner(category);
            int before = spawners.size();
            spawners.removeIf(
                    spawner -> !stays(BuiltInRegistries.ENTITY_TYPE.getKey(spawner.type).getNamespace(), mobsOf));
            TAKEN_OUT.addAndGet(before - spawners.size());
        }
    }

    /** How many spawns the rules have taken out since this was last asked; the count starts again. */
    public static int takenOut() {
        return TAKEN_OUT.getAndSet(0);
    }

    /** Whether a mob of this mod keeps its spawn in a biome that only {@code mobsOf} may spawn in. */
    public static boolean stays(String mobMod, List<String> mobsOf) {
        return mobsOf.contains(mobMod);
    }

    @Override
    public MapCodec<? extends BiomeModifier> codec() {
        return SpawnModifiers.OWN_SPAWNS.get();
    }
}
