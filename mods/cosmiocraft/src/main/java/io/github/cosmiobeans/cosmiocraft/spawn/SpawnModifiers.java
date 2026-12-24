package io.github.cosmiobeans.cosmiocraft.spawn;

import com.mojang.serialization.MapCodec;
import io.github.cosmiobeans.cosmiocraft.CosmioCraft;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.common.world.BiomeModifier;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;
import net.neoforged.neoforge.registries.NeoForgeRegistries;

/** The mod's biome modifier types. */
public final class SpawnModifiers {
    private static final DeferredRegister<MapCodec<? extends BiomeModifier>> MODIFIERS =
            DeferredRegister.create(NeoForgeRegistries.Keys.BIOME_MODIFIER_SERIALIZERS, CosmioCraft.MOD_ID);

    public static final DeferredHolder<MapCodec<? extends BiomeModifier>, MapCodec<ScaleSpawns>> SCALE_SPAWNS =
            MODIFIERS.register("scale_spawns", () -> ScaleSpawns.CODEC);

    public static final DeferredHolder<MapCodec<? extends BiomeModifier>, MapCodec<OwnSpawns>> OWN_SPAWNS =
            MODIFIERS.register("own_spawns", () -> OwnSpawns.CODEC);

    private SpawnModifiers() {
    }

    public static void register(IEventBus modBus) {
        MODIFIERS.register(modBus);
    }
}
