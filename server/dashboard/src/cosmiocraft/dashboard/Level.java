package cosmiocraft.dashboard;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.zip.GZIPInputStream;

/**
 * What a world's level.dat says about it: the name it was given, its seed, the spawn point, the game rules, the
 * difficulty, the game version that last saved it, and when it was last played. level.dat is gzipped NBT with
 * everything under "Data"; read with {@link Nbt}.
 *
 * @param seed the seed as text: JSON numbers (and the page's) hold 53 bits, a seed 64
 * @param time the world's age in game ticks, which only grows while it is played
 */
public record Level(String name, String seed, int spawnX, int spawnY, int spawnZ, Map<String, String> gameRules,
                    int difficulty, boolean difficultyLocked, boolean hardcore, String version, int dataVersion,
                    long lastPlayed, long time) {

    /**
     * Minecraft 1.21.1's game rules and their defaults, as its GameRules class registers them. Mods add their own,
     * whose defaults the dashboard doesn't know.
     */
    static final Map<String, String> DEFAULT_RULES = new LinkedHashMap<>();

    static {
        String[] rules = {
            "doFireTick", "true", "mobGriefing", "true", "keepInventory", "false", "doMobSpawning", "true",
            "doMobLoot", "true", "projectilesCanBreakBlocks", "true", "doTileDrops", "true", "doEntityDrops", "true",
            "commandBlockOutput", "true", "naturalRegeneration", "true", "doDaylightCycle", "true",
            "logAdminCommands", "true", "showDeathMessages", "true", "randomTickSpeed", "3",
            "sendCommandFeedback", "true", "reducedDebugInfo", "false", "spectatorsGenerateChunks", "true",
            "spawnRadius", "10", "disableElytraMovementCheck", "false", "maxEntityCramming", "24",
            "doWeatherCycle", "true", "doLimitedCrafting", "false", "maxCommandChainLength", "65536",
            "maxCommandForkCount", "65536", "commandModificationBlockLimit", "32768", "announceAdvancements", "true",
            "disableRaids", "false", "doInsomnia", "true", "doImmediateRespawn", "false",
            "playersNetherPortalDefaultDelay", "80", "playersNetherPortalCreativeDelay", "1", "drowningDamage", "true",
            "fallDamage", "true", "fireDamage", "true", "freezeDamage", "true", "doPatrolSpawning", "true",
            "doTraderSpawning", "true", "doWardenSpawning", "true", "forgiveDeadPlayers", "true",
            "universalAnger", "false", "playersSleepingPercentage", "100", "blockExplosionDropDecay", "true",
            "mobExplosionDropDecay", "true", "tntExplosionDropDecay", "false", "snowAccumulationHeight", "1",
            "waterSourceConversion", "true", "lavaSourceConversion", "false", "globalSoundEvents", "true",
            "doVinesSpread", "true", "enderPearlsVanishOnDeath", "true", "spawnChunkRadius", "2",
        };
        for (int i = 0; i < rules.length; i += 2) DEFAULT_RULES.put(rules[i], rules[i + 1]);
    }

    /**
     * The game rules a new world is commonly given, offered by the new-world form with the current world's values:
     * the owner's world keeps its rules when it is made again.
     */
    static final List<String> COMMON_RULES = List.of("keepInventory", "mobGriefing", "doFireTick", "doInsomnia",
        "doImmediateRespawn", "playersSleepingPercentage", "spawnRadius", "doDaylightCycle", "doWeatherCycle",
        "doPatrolSpawning");

    /** Reads a level.dat file's bytes (gzipped NBT). */
    public static Level read(byte[] gzipped) throws IOException {
        try (InputStream in = new GZIPInputStream(new ByteArrayInputStream(gzipped))) {
            return of(Nbt.read(in));
        } catch (RuntimeException e) {
            throw new IOException("level.dat is damaged: " + e.getMessage(), e);
        }
    }

    /** The facts from level.dat's root compound. */
    public static Level of(Map<String, Object> root) throws IOException {
        Map<String, Object> data = Json.object(root.get("Data"));
        if (data.isEmpty()) throw new IOException("level.dat has no Data");
        Map<String, Object> gen = Json.object(data.get("WorldGenSettings"));
        // The seed is in WorldGenSettings since 1.16; RandomSeed before.
        Object seed = gen.containsKey("seed") ? gen.get("seed") : data.get("RandomSeed");
        if (!(seed instanceof Long)) throw new IOException("level.dat has no seed");
        Map<String, String> rules = new TreeMap<>();
        for (Map.Entry<String, Object> e : Json.object(data.get("GameRules")).entrySet()) {
            if (e.getValue() instanceof String s) rules.put(e.getKey(), s);
        }
        Map<String, Object> version = Json.object(data.get("Version"));
        return new Level(
            text(data.get("LevelName")), String.valueOf(seed),
            (int) Json.number(data.get("SpawnX")), (int) Json.number(data.get("SpawnY")), (int) Json.number(data.get("SpawnZ")),
            rules, (int) Json.number(data.get("Difficulty")), Json.number(data.get("DifficultyLocked")) != 0,
            Json.number(data.get("hardcore")) != 0, text(version.get("Name")),
            (int) Json.number(data.containsKey("DataVersion") ? data.get("DataVersion") : version.get("Id")),
            Json.number(data.get("LastPlayed")), Json.number(data.get("Time")));
    }

    private static String text(Object o) {
        return o instanceof String s ? s : "";
    }

    /** The facts for the page. Numbers the page doesn't do sums with are given as they are. */
    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("seed", seed);
        m.put("spawn", Map.of("x", spawnX, "y", spawnY, "z", spawnZ));
        m.put("difficulty", switch (difficulty) {
            case 0 -> "peaceful";
            case 1 -> "easy";
            case 3 -> "hard";
            default -> "normal";
        });
        m.put("difficultyLocked", difficultyLocked);
        m.put("hardcore", hardcore);
        m.put("version", version);
        m.put("dataVersion", dataVersion);
        m.put("lastPlayed", lastPlayed);
        m.put("time", time);
        return m;
    }

    /**
     * The game rules for the page: those that differ from the game's defaults first, then those mods added (default
     * unknown), then the rest; by name within each. Each has its value, the default when known, and whether it differs.
     */
    public List<Map<String, Object>> rules() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, String> e : gameRules.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            String def = DEFAULT_RULES.get(e.getKey());
            m.put("name", e.getKey());
            m.put("value", e.getValue());
            m.put("default", def);
            m.put("changed", def != null && !def.equals(e.getValue()));
            out.add(m);
        }
        out.sort(Comparator.comparingInt((Map<String, Object> m) -> rank(m)).thenComparing(m -> (String) m.get("name")));
        return out;
    }

    private static int rank(Map<String, Object> rule) {
        if (Boolean.TRUE.equals(rule.get("changed"))) return 0;
        return rule.get("default") == null ? 1 : 2;
    }
}
