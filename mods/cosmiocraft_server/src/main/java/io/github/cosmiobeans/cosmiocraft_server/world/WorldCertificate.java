package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.files.AtomicFiles;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import io.github.cosmiobeans.cosmiocraft_server.files.ModPaths;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.TreeSet;
import net.minecraft.SharedConstants;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.storage.LevelResource;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.event.level.LevelEvent;
import net.neoforged.neoforge.internal.versions.neoforge.NeoForgeVersion;
import net.neoforged.neoforgespi.language.IModInfo;
import org.slf4j.Logger;

/**
 * The world's birth certificate, {@code <world>/cosmiocraft/world.json}: name, seed, spawn and spawn biome, date,
 * pack and NeoForge versions, a hash of the mod list and the game rules. Written once, at the first start with
 * this mod; for a world the mod saw being created it also applies the configured game rules and spawn.
 */
public final class WorldCertificate {
    public static final int FORMAT = 1;
    private static final Logger LOGGER = LogUtils.getLogger();

    private WorldCertificate() {
    }

    /** Keeps the configured spawn for a new world; true when the setting named one. */
    public static boolean applyConfiguredSpawn(LevelEvent.CreateSpawnPosition event) {
        ServerToolsConfig.Spawn spawn = ServerToolsConfig.Spawn.parse(ServerToolsConfig.SPAWN.get());
        if (spawn == null) {
            return false;
        }
        event.getSettings().setSpawn(new BlockPos(spawn.x(), spawn.y(), spawn.z()), 0.0F);
        event.setCanceled(true);
        LOGGER.info("CosmioCraft server tools: the new world's spawn is {},{},{} from the settings", spawn.x(),
                spawn.y(), spawn.z());
        return true;
    }

    /** At server start: for a new world, applies the game rules; then writes world.json unless it exists. */
    public static void onServerStarted(ServerTools tools, MinecraftServer server, boolean newWorld,
            boolean spawnFromConfig) {
        if (server.overworld() == null) {
            return;
        }
        List<String> applied = newWorld ? applyGameRules(server) : List.of();
        Instant now = Instant.now();
        JsonObject certificate = build(server, newWorld, now, applied, spawnFromConfig, tools.packVersion());
        Path file = ModPaths.worldRecords(server.getWorldPath(LevelResource.ROOT).toAbsolutePath().normalize())
                .resolve("world.json");
        String text = Json.PRETTY.toJson(certificate) + "\n";
        tools.writer.submit(() -> {
            if (Files.exists(file)) {
                return;
            }
            try {
                AtomicFiles.write(file, text);
                tools.event(Event.of("world-certificate", now)
                        .put("name", Json.string(certificate, "name"))
                        .put("seed", Json.string(certificate, "seed"))
                        .put("seenCreation", newWorld));
                LOGGER.info("CosmioCraft server tools: wrote {}", file);
            } catch (IOException e) {
                LOGGER.warn("CosmioCraft server tools: cannot write {}: {}", file, e.toString());
            }
        });
    }

    private static List<String> applyGameRules(MinecraftServer server) {
        List<String> applied = new ArrayList<>();
        for (String rule : ServerToolsConfig.GAME_RULES.get()) {
            int equals = rule.indexOf('=');
            String name = rule.substring(0, equals).trim();
            String value = rule.substring(equals + 1).trim();
            server.getCommands().performPrefixedCommand(
                    server.createCommandSourceStack().withSuppressedOutput().withPermission(4),
                    "gamerule " + name + " " + value);
            CompoundTag rules = server.getGameRules().createTag();
            if (rules.contains(name) && rules.getString(name).equals(value)) {
                applied.add(name + "=" + value);
            } else {
                LOGGER.warn("CosmioCraft server tools: the game rule {}={} from the settings did not apply", name,
                        value);
            }
        }
        if (!applied.isEmpty()) {
            LOGGER.info("CosmioCraft server tools: game rules for the new world: {}", applied);
        }
        return applied;
    }

    /** The certificate's contents, read on the server thread. */
    static JsonObject build(MinecraftServer server, boolean seenCreation, Instant now, List<String> appliedRules,
            boolean spawnFromConfig, String packVersion) {
        ServerLevel overworld = server.overworld();
        BlockPos spawn = overworld.getSharedSpawnPos();
        JsonObject root = new JsonObject();
        root.addProperty("v", FORMAT);
        root.addProperty("name", server.getWorldPath(LevelResource.ROOT).toAbsolutePath().normalize().getFileName()
                .toString());
        root.addProperty("levelName", server.getWorldData().getLevelName());
        root.addProperty("seed", Long.toString(server.getWorldData().worldGenOptions().seed()));
        JsonObject spawnJson = new JsonObject();
        spawnJson.addProperty("x", spawn.getX());
        spawnJson.addProperty("y", spawn.getY());
        spawnJson.addProperty("z", spawn.getZ());
        spawnJson.addProperty("angle", overworld.getSharedSpawnAngle());
        spawnJson.addProperty("fromSettings", spawnFromConfig);
        root.add("spawn", spawnJson);
        root.addProperty("spawnBiome", overworld.getBiome(spawn).unwrapKey()
                .map(key -> key.location().toString()).orElse(null));
        root.addProperty("created", seenCreation ? Json.time(now) : null);
        root.addProperty("recorded", Json.time(now));
        root.addProperty("seenCreation", seenCreation);
        root.addProperty("pack", packVersion);
        root.addProperty("minecraft", SharedConstants.getCurrentVersion().getName());
        root.addProperty("neoforge", NeoForgeVersion.getVersion());
        List<IModInfo> mods = new ArrayList<>(ModList.get().getMods());
        mods.sort(Comparator.comparing(IModInfo::getModId));
        StringBuilder lines = new StringBuilder();
        JsonArray modList = new JsonArray();
        for (IModInfo mod : mods) {
            String version = mod.getVersion().toString();
            lines.append(mod.getModId()).append(' ').append(version).append('\n');
            JsonObject item = new JsonObject();
            item.addProperty("id", mod.getModId());
            item.addProperty("version", version);
            modList.add(item);
        }
        root.addProperty("modsSha256", sha256(lines.toString()));
        root.add("mods", modList);
        JsonObject rules = new JsonObject();
        CompoundTag tag = server.getGameRules().createTag();
        for (String key : new TreeSet<>(tag.getAllKeys())) {
            rules.addProperty(key, tag.getString(key));
        }
        root.add("gameRules", rules);
        root.add("appliedGameRules", Json.of(appliedRules));
        return root;
    }

    /** SHA-256 of the sorted "modid version" lines, in hex. */
    public static String sha256(String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
