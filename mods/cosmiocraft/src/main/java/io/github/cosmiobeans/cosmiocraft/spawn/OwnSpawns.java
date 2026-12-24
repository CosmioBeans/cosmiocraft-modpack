package io.github.cosmiobeans.cosmiocraft.spawn;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.level.biome.Biome;
import net.neoforged.neoforge.common.world.BiomeModifier;
import net.neoforged.neoforge.common.world.ModifiableBiomeInfo;

/**
 * A biome modifier ({@code cosmiocraft:own_spawns}) that leaves a dimension its own mobs. In every biome of the mods
 * named in {@code biomes_of}, a spawn stays only if its mob is from one of the mods named in {@code mobs_of}; both
 * lists hold namespaces. It runs once every mod has added and changed its spawns (the AFTER_EVERYTHING phase), so it
 * also catches spawns that a mod adds in code or to every biome there is, as Born in Chaos does with 45 of its mobs.
 * A mod that isn't installed matches nothing. {@code data/cosmiocraft/neoforge/biome_modifier} holds one file for
 * each dimension. Spawners and structures are not biome spawns and stay as they are; {@link OwnDimensions} holds back
 * the monsters that would walk in through a portal.
 */
public record OwnSpawns(List<String> biomesOf, List<String> mobsOf) implements BiomeModifier {
    public static final MapCodec<OwnSpawns> CODEC = RecordCodecBuilder.mapCodec(instance -> instance.group(
            Codec.STRING.listOf().fieldOf("biomes_of").forGetter(OwnSpawns::biomesOf),
            Codec.STRING.listOf().fieldOf("mobs_of").forGetter(OwnSpawns::mobsOf)
    ).apply(instance, OwnSpawns::new));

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
            builder.getMobSpawnSettings().getSpawner(category).removeIf(
                    spawner -> !stays(BuiltInRegistries.ENTITY_TYPE.getKey(spawner.type).getNamespace(), mobsOf));
        }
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
