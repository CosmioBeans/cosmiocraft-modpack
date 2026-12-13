package io.github.cosmiobeans.cosmiocraft.spawn;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.RegistryCodecs;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.MobSpawnSettings;
import net.neoforged.neoforge.common.world.BiomeModifier;
import net.neoforged.neoforge.common.world.ModifiableBiomeInfo;

/**
 * A biome modifier ({@code cosmiocraft:scale_spawns}) that multiplies the spawn weight of some mobs in every biome
 * that has them, once every mod has added its spawns (the MODIFY phase). Group sizes stay as they are, and a weight
 * never drops below 1. The pack uses it to keep one mod's monsters from crowding out the others:
 * {@code data/cosmiocraft/neoforge/biome_modifier} holds the files, each naming an entity tag and a factor.
 */
public record ScaleSpawns(HolderSet<EntityType<?>> entities, float factor) implements BiomeModifier {
    public static final MapCodec<ScaleSpawns> CODEC = RecordCodecBuilder.mapCodec(instance -> instance.group(
            RegistryCodecs.homogeneousList(Registries.ENTITY_TYPE).fieldOf("entities").forGetter(ScaleSpawns::entities),
            Codec.floatRange(0.0F, 16.0F).fieldOf("factor").forGetter(ScaleSpawns::factor)
    ).apply(instance, ScaleSpawns::new));

    @Override
    public void modify(Holder<Biome> biome, Phase phase, ModifiableBiomeInfo.BiomeInfo.Builder builder) {
        if (phase != Phase.MODIFY) {
            return;
        }
        for (MobCategory category : MobCategory.values()) {
            List<MobSpawnSettings.SpawnerData> spawners = builder.getMobSpawnSettings().getSpawner(category);
            for (int i = 0; i < spawners.size(); i++) {
                MobSpawnSettings.SpawnerData spawner = spawners.get(i);
                if (entities.contains(BuiltInRegistries.ENTITY_TYPE.wrapAsHolder(spawner.type))) {
                    spawners.set(i, new MobSpawnSettings.SpawnerData(spawner.type,
                            scaled(spawner.getWeight().asInt(), factor), spawner.minCount, spawner.maxCount));
                }
            }
        }
    }

    /** The weight times the factor, rounded, and at least 1. */
    public static int scaled(int weight, float factor) {
        return Math.max(1, Math.round(weight * factor));
    }

    @Override
    public MapCodec<? extends BiomeModifier> codec() {
        return SpawnModifiers.SCALE_SPAWNS.get();
    }
}
