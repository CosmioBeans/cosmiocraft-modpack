package io.github.cosmiobeans.cosmiocraft.guide;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.BitSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.WeakHashMap;
import net.minecraft.core.Holder;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.StringTag;
import net.minecraft.nbt.Tag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.MobSpawnSettings;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructureSpawnOverride;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.handling.IPayloadContext;

/**
 * Where each mob appears by itself: the biomes and the structures. Only the server knows: the game tells its players
 * nothing of it, and data packs, settings and mods change it. So the Guide asks the server, and this class reads it
 * from the running world, every change included.
 *
 * <p>Only biomes that one of the world's dimensions can hold count, each for the first dimension that has it. A mob that
 * only spawners, bosses' altars or other mobs bring into the world has no entry.
 *
 * @param dimensions the dimensions' ids
 * @param biomes     the biomes, each with the number of its dimension
 * @param structures the ids of the structures that have mobs of their own
 * @param inBiomes   for a mob's id, the numbers of its biomes
 * @param inStructures for a mob's id, the numbers of its structures
 */
public record MobHomes(List<ResourceLocation> dimensions, List<Home> biomes, List<ResourceLocation> structures,
        Map<ResourceLocation, BitSet> inBiomes, Map<ResourceLocation, BitSet> inStructures) {
    /** A game may ask this often; one that asks sooner gets no answer. */
    private static final long AGAIN_NANOS = 5_000_000_000L;
    private static WeakReference<MinecraftServer> readFrom = new WeakReference<>(null);
    private static HomesPayload answer;
    private static final Map<ServerPlayer, Long> ASKED = new WeakHashMap<>();

    /** A biome and the number of the dimension it is in. */
    public record Home(ResourceLocation biome, int dimension) {
    }

    /** A player's game asks. The world's biomes stay as they are while it runs, so they are read once. */
    public static void asked(AskHomesPayload payload, IPayloadContext context) {
        if (!(context.player() instanceof ServerPlayer player) || !player.connection.hasChannel(HomesPayload.TYPE)) {
            return;
        }
        long now = System.nanoTime();
        Long last = ASKED.put(player, now);
        if (last != null && now - last < AGAIN_NANOS) {
            return;
        }
        if (readFrom.get() != player.server) {
            answer = new HomesPayload(of(player.server).write());
            readFrom = new WeakReference<>(player.server);
        }
        PacketDistributor.sendToPlayer(player, answer);
    }

    /** Reads a running world. */
    public static MobHomes of(MinecraftServer server) {
        Registry<Biome> registry = server.registryAccess().registryOrThrow(Registries.BIOME);
        List<ResourceLocation> dimensions = new ArrayList<>();
        List<Home> biomes = new ArrayList<>();
        Map<ResourceLocation, BitSet> inBiomes = new TreeMap<>();
        BitSet seen = new BitSet();
        for (ServerLevel level : server.getAllLevels()) {
            int dimension = dimensions.size();
            dimensions.add(level.dimension().location());
            for (Holder<Biome> holder : level.getChunkSource().getGenerator().getBiomeSource().possibleBiomes()) {
                int number = registry.getId(holder.value());
                ResourceLocation id = registry.getKey(holder.value());
                if (id == null || number < 0 || seen.get(number)) {
                    continue;
                }
                seen.set(number);
                MobSpawnSettings settings = holder.value().getMobSettings();
                for (MobCategory category : MobCategory.values()) {
                    for (MobSpawnSettings.SpawnerData mob : settings.getMobs(category).unwrap()) {
                        add(inBiomes, mob, biomes.size());
                    }
                }
                biomes.add(new Home(id, dimension));
            }
        }
        List<ResourceLocation> structures = new ArrayList<>();
        Map<ResourceLocation, BitSet> inStructures = new TreeMap<>();
        for (var entry : server.registryAccess().registryOrThrow(Registries.STRUCTURE).entrySet()) {
            Structure structure = entry.getValue();
            boolean any = false;
            for (StructureSpawnOverride override : structure.spawnOverrides().values()) {
                for (MobSpawnSettings.SpawnerData mob : override.spawns().unwrap()) {
                    add(inStructures, mob, structures.size());
                    any = true;
                }
            }
            if (any) {
                structures.add(entry.getKey().location());
            }
        }
        return new MobHomes(dimensions, biomes, structures, inBiomes, inStructures);
    }

    private static void add(Map<ResourceLocation, BitSet> homes, MobSpawnSettings.SpawnerData mob, int number) {
        if (mob.getWeight().asInt() > 0) {
            homes.computeIfAbsent(BuiltInRegistries.ENTITY_TYPE.getKey(mob.type), id -> new BitSet()).set(number);
        }
    }

    /** For the message to a player's game: names once, and for each mob one bit for each place. */
    public CompoundTag write() {
        CompoundTag data = new CompoundTag();
        data.put("dimensions", names(dimensions));
        data.put("biomes", names(biomes.stream().map(Home::biome).toList()));
        data.putIntArray("biome_dimensions", biomes.stream().mapToInt(Home::dimension).toArray());
        data.put("structures", names(structures));
        data.put("in_biomes", bits(inBiomes));
        data.put("in_structures", bits(inStructures));
        return data;
    }

    /** What a server told. A name that can't be read leaves its mob or its place out. */
    public static MobHomes read(CompoundTag data) {
        List<ResourceLocation> dimensions = names(data, "dimensions");
        List<ResourceLocation> names = names(data, "biomes");
        int[] of = data.getIntArray("biome_dimensions");
        List<Home> biomes = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            biomes.add(new Home(names.get(i), i < of.length && of[i] >= 0 && of[i] < dimensions.size() ? of[i] : -1));
        }
        List<ResourceLocation> structures = names(data, "structures");
        return new MobHomes(dimensions, biomes, structures, bits(data.getCompound("in_biomes"), biomes.size()),
                bits(data.getCompound("in_structures"), structures.size()));
    }

    private static ListTag names(List<ResourceLocation> ids) {
        ListTag list = new ListTag();
        ids.forEach(id -> list.add(StringTag.valueOf(id.toString())));
        return list;
    }

    private static List<ResourceLocation> names(CompoundTag data, String key) {
        List<ResourceLocation> ids = new ArrayList<>();
        for (Tag entry : data.getList(key, Tag.TAG_STRING)) {
            ResourceLocation id = ResourceLocation.tryParse(entry.getAsString());
            // The places are told by their number in the list, so one that can't be read keeps its place.
            ids.add(id == null ? ResourceLocation.withDefaultNamespace("unknown") : id);
        }
        return ids;
    }

    private static CompoundTag bits(Map<ResourceLocation, BitSet> homes) {
        CompoundTag data = new CompoundTag();
        homes.forEach((mob, places) -> data.putLongArray(mob.toString(), places.toLongArray()));
        return data;
    }

    private static Map<ResourceLocation, BitSet> bits(CompoundTag data, int places) {
        Map<ResourceLocation, BitSet> homes = new HashMap<>();
        for (String name : data.getAllKeys()) {
            ResourceLocation id = ResourceLocation.tryParse(name);
            BitSet bits = BitSet.valueOf(data.getLongArray(name));
            if (id != null) {
                bits.clear(places, Math.max(places, bits.length()));
                homes.put(id, bits);
            }
        }
        return homes;
    }
}
