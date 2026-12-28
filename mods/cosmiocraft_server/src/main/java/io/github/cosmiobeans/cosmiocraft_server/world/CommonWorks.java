package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import io.github.cosmiobeans.cosmiocraft_server.files.Event;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.scores.Objective;
import net.minecraft.world.scores.PlayerScoreEntry;
import net.minecraft.world.scores.Scoreboard;
import net.minecraft.world.scores.criteria.ObjectiveCriteria;
import org.slf4j.Logger;

/**
 * Common Works: the scoreboard objective {@code cc_works}, whose fake holders {@code #<goal>} are shared goals that
 * quest rewards add to. When a goal's score passes one of its thresholds, the mod announces it once, records the
 * date in works.json and writes an event. Server thread only.
 */
public final class CommonWorks {
    public static final String OBJECTIVE = "cc_works";
    /** A key the CosmioCraft mod may translate in players' games; others see the English fallback. */
    public static final String TITLE_KEY = "cosmiocraft.common_works";
    private static final Logger LOGGER = LogUtils.getLogger();

    private final ServerTools tools;
    private final Records records = new Records();
    private final Map<String, Integer> scores = new TreeMap<>();
    private Path folder;
    private boolean keepFile;
    private boolean firstPoll = true;

    public CommonWorks(ServerTools tools) {
        this.tools = tools;
    }

    /** Reads works.json; startup only. */
    public void load(Path worldFolder) {
        folder = worldFolder;
        firstPoll = true;
        scores.clear();
        keepFile = !Milestones.readInto(folder.resolve("works.json"), records::readWorks);
    }

    public void flush(boolean force) {
        if (folder != null && records.takeWorksDirty() && !keepFile) {
            tools.writeFile(folder.resolve("works.json"), records.worksJson(), records::markWorksDirty);
        }
    }

    public void ensureObjective(MinecraftServer server) {
        Scoreboard scoreboard = server.getScoreboard();
        if (scoreboard.getObjective(OBJECTIVE) == null) {
            scoreboard.addObjective(OBJECTIVE, ObjectiveCriteria.DUMMY,
                    Component.translatableWithFallback(TITLE_KEY, Translations.text("en_us", "works.title")),
                    ObjectiveCriteria.RenderType.INTEGER, true, null);
            LOGGER.info("CosmioCraft server tools: created the scoreboard objective {}", OBJECTIVE);
        }
    }

    /**
     * Reads every goal's score. Thresholds already passed at the first reading after a start are recorded without
     * an announcement: they may have been passed while the mod was not running.
     */
    public void poll(MinecraftServer server, Instant now) {
        Scoreboard scoreboard = server.getScoreboard();
        Objective objective = scoreboard.getObjective(OBJECTIVE);
        if (objective == null) {
            return;
        }
        boolean quiet = firstPoll;
        firstPoll = false;
        scores.clear();
        for (PlayerScoreEntry entry : scoreboard.listPlayerScores(objective)) {
            if (!entry.owner().startsWith("#") || entry.owner().length() < 2) {
                continue;
            }
            String goal = entry.owner().substring(1);
            scores.put(goal, entry.value());
            List<Integer> reached = records.reachWorks(goal, entry.value(), thresholds(goal), now);
            for (int threshold : reached) {
                tools.event(Event.of("works", now)
                        .put("goal", goal)
                        .put("threshold", threshold)
                        .put("score", entry.value())
                        .put("announced", !quiet && threshold == reached.get(reached.size() - 1)));
            }
            if (!quiet && !reached.isEmpty()) {
                int highest = reached.get(reached.size() - 1);
                String shown = goal.replace('_', ' ');
                for (ServerPlayer player : new ArrayList<>(server.getPlayerList().getPlayers())) {
                    player.sendSystemMessage(Component.literal(Translations.text(
                            player.clientInformation().language(), "works.threshold", shown, highest)));
                }
            }
        }
    }

    public JsonObject scoresJson() {
        JsonObject json = new JsonObject();
        scores.forEach(json::addProperty);
        return json;
    }

    /**
     * The goals for the status answer, by name: [{goal, score, next}], where next is the lowest threshold the score
     * has not reached, or null when every one is passed.
     */
    public JsonArray shared(int most) {
        JsonArray array = new JsonArray();
        scores.entrySet().stream().limit(most).forEach(entry -> {
            JsonObject item = new JsonObject();
            item.addProperty("goal", entry.getKey());
            item.addProperty("score", entry.getValue());
            item.addProperty("next", thresholds(entry.getKey()).stream().sorted()
                    .filter(threshold -> threshold > entry.getValue()).findFirst().orElse(null));
            array.add(item);
        });
        return array;
    }

    /** The thresholds of a goal: its own line in goalThresholds, else the shared list. */
    public static List<Integer> thresholds(String goal, List<? extends Integer> shared,
            List<? extends String> perGoal) {
        for (String line : perGoal) {
            int equals = line.indexOf('=');
            if (equals > 0 && line.substring(0, equals).trim().equals(goal)) {
                List<Integer> values = new ArrayList<>();
                for (String part : line.substring(equals + 1).split(",")) {
                    try {
                        values.add(Integer.parseInt(part.trim()));
                    } catch (NumberFormatException e) {
                        // the setting's validator keeps this from happening
                    }
                }
                return values;
            }
        }
        return new ArrayList<>(shared);
    }

    private static List<Integer> thresholds(String goal) {
        return thresholds(goal, ServerToolsConfig.WORKS_THRESHOLDS.get(), ServerToolsConfig.WORKS_GOAL_THRESHOLDS.get());
    }
}
