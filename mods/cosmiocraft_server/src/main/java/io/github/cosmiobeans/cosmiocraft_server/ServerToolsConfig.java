package io.github.cosmiobeans.cosmiocraft_server;

import java.util.List;
import net.neoforged.neoforge.common.ModConfigSpec;

/**
 * Settings in {@code config/cosmiocraft_server-common.toml}. They are {@code COMMON} settings: NeoForge never sends
 * them to players, unlike {@code SERVER} settings. docs/server-files.md lists them too.
 */
public final class ServerToolsConfig {
    public static final ModConfigSpec SPEC;
    public static final ModConfigSpec.BooleanValue LOG_OPTIONAL_MOD_EVENTS;

    public static final ModConfigSpec.IntValue EVENT_DAYS;
    public static final ModConfigSpec.IntValue ADDRESS_DAYS;

    public static final ModConfigSpec.BooleanValue ALERT_OPERATORS;
    public static final ModConfigSpec.BooleanValue THROTTLE;
    public static final ModConfigSpec.IntValue THROTTLE_REFUSALS;
    public static final ModConfigSpec.IntValue THROTTLE_WINDOW_MINUTES;
    public static final ModConfigSpec.IntValue THROTTLE_BLOCK_MINUTES;
    public static final ModConfigSpec.ConfigValue<List<? extends String>> THROTTLE_EXEMPT;
    public static final ModConfigSpec.BooleanValue HOLD;

    public static final ModConfigSpec.ConfigValue<List<? extends String>> GAME_RULES;
    public static final ModConfigSpec.ConfigValue<String> SPAWN;

    public static final ModConfigSpec.BooleanValue ANNOUNCE_FIRSTS;
    public static final ModConfigSpec.ConfigValue<List<? extends String>> ADVANCEMENT_NAMESPACES;
    public static final ModConfigSpec.BooleanValue SHARE_MILESTONES;

    public static final ModConfigSpec.ConfigValue<List<? extends Integer>> WORKS_THRESHOLDS;
    public static final ModConfigSpec.ConfigValue<List<? extends String>> WORKS_GOAL_THRESHOLDS;

    public static final ModConfigSpec.BooleanValue WEEK;
    public static final ModConfigSpec.IntValue WEEK_LEVELS;

    public static final ModConfigSpec.BooleanValue PREGEN_PAUSE;

    public static final ModConfigSpec.IntValue LAG_MILLISECONDS;
    public static final ModConfigSpec.IntValue LAG_SECONDS;

    static {
        ModConfigSpec.Builder builder = new ModConfigSpec.Builder();
        LOG_OPTIONAL_MOD_EVENTS = builder
                .comment("Writes a log line for each event received from optional mods (FTB Quests, Chunky).",
                        "For troubleshooting.")
                .define("logOptionalModEvents", false);

        builder.comment("Files in <server>/cosmiocraft/server-mod/").push("files");
        EVENT_DAYS = builder
                .comment("Days of event files (events-YYYY-MM-DD.jsonl) to keep.")
                .defineInRange("eventDays", 60, 1, 3650);
        ADDRESS_DAYS = builder
                .comment("Days an address stays in a name's address history (addresses.json) after its last use.")
                .defineInRange("addressDays", 90, 1, 3650);
        builder.pop();

        builder.comment("Connections: alerts, the throttle and the hold").push("connections");
        ALERT_OPERATORS = builder
                .comment("Tells online operators in chat when a known name logs in from an address it never used.")
                .define("alertOperators", true);
        THROTTLE = builder
                .comment("Refuses new connections from an address after too many refused connections from it.",
                        "Kept in memory only, never in banned-ips.json. Turn it off behind a proxy, where every",
                        "player arrives from the proxy's address, or list the proxy in throttleExempt.")
                .define("throttle", true);
        THROTTLE_REFUSALS = builder
                .comment("Refused connections within throttleWindowMinutes that start the throttle.")
                .defineInRange("throttleRefusals", 5, 1, 1000);
        THROTTLE_WINDOW_MINUTES = builder
                .comment("Minutes in which throttleRefusals refusals count.")
                .defineInRange("throttleWindowMinutes", 10, 1, 1440);
        THROTTLE_BLOCK_MINUTES = builder
                .comment("Minutes the throttle refuses an address.")
                .defineInRange("throttleBlockMinutes", 15, 1, 1440);
        THROTTLE_EXEMPT = builder
                .comment("Addresses the throttle never refuses, for example a proxy's.")
                .defineListAllowEmpty("throttleExempt", List.of(), () -> "", o -> o instanceof String);
        HOLD = builder
                .comment("Refuses a whitelisted name with an offline account that arrives from an address it never",
                        "used, until an operator runs /cosmiocraft approve <name>. It adds a check and weakens",
                        "nothing: EasyAuth and online mode work as before.")
                .define("hold", false);
        builder.pop();

        builder.comment("A new world: applied once, when the server creates the world").push("newWorld");
        GAME_RULES = builder
                .comment("Game rules set when the world is created, as name=value.",
                        "playersSleepingPercentage=1: one player in bed skips the night, however many are online.")
                .defineListAllowEmpty("gameRules", List.of("keepInventory=true", "playersSleepingPercentage=1"),
                        () -> "keepInventory=true",
                        o -> o instanceof String s && s.matches("[A-Za-z0-9_.:-]+=[A-Za-z0-9_.-]+"));
        SPAWN = builder
                .comment("The world spawn as x,y,z, for example 120,72,-48, to reproduce an earlier world's spawn.",
                        "Empty: the game picks one. world.json records the spawn of each world.")
                .define("spawn", "", o -> o instanceof String s && (s.isBlank() || Spawn.parse(s) != null));
        builder.pop();

        builder.comment("Milestones: server firsts and quest chapters").push("milestones");
        ANNOUNCE_FIRSTS = builder
                .comment("Announces each server first in chat, one plain line in each player's language.")
                .define("announceFirsts", true);
        ADVANCEMENT_NAMESPACES = builder
                .comment("Advancement namespaces whose first earners are recorded.")
                .defineListAllowEmpty("advancementNamespaces", List.of("cosmiocraft"), () -> "cosmiocraft",
                        o -> o instanceof String s && s.matches("[a-z0-9_.-]+"));
        SHARE_MILESTONES = builder
                .comment("Adds the newest server firsts and the Common Works scores to the server's status answer,",
                        "where the CosmioCraft app shows them on Home. Anyone who can reach the server's port can",
                        "read that answer, and the firsts name players and parties.")
                .define("shareInStatus", false);
        builder.pop();

        builder.comment("Common Works: the cc_works scoreboard objective").push("commonWorks");
        WORKS_THRESHOLDS = builder
                .comment("Scores at which every goal is announced, unless goalThresholds names the goal.")
                .defineListAllowEmpty("thresholds", List.of(100, 250, 500, 1000, 2500), () -> 100,
                        o -> o instanceof Integer i && i > 0);
        WORKS_GOAL_THRESHOLDS = builder
                .comment("Thresholds for single goals, as goal=score,score; for example titanium=50,100,200.")
                .defineListAllowEmpty("goalThresholds", List.of(), () -> "goal=100",
                        o -> o instanceof String s && s.matches("[^=\\s]+=\\d+(,\\d+)*"));
        builder.pop();

        builder.comment("This week's quests: three of the quest book's repeatable quests, others every Monday").push("week");
        WEEK = builder
                .comment("Picks a boss rematch, a hunt and a delivery that some party can already do, and tells each",
                        "player at the first join of a day which of them the party has left.")
                .define("enabled", true);
        WEEK_LEVELS = builder
                .comment("Experience levels for each player of a party online when it first finishes one of them.")
                .defineInRange("extraLevels", 5, 0, 100);
        builder.pop();

        builder.comment("Pregeneration with Chunky").push("pregeneration");
        PREGEN_PAUSE = builder
                .comment("Pauses running Chunky tasks while players are online and continues them when the last",
                        "player leaves. Leaves them alone while the pack updater's lock (cosmiocraft/lock) exists.")
                .define("pauseWhilePlayersOnline", true);
        builder.pop();

        builder.comment("Health").push("health");
        LAG_MILLISECONDS = builder
                .comment("Mean milliseconds per tick over the last 100 ticks above which a dimension lags.")
                .defineInRange("lagMilliseconds", 50, 1, 10000);
        LAG_SECONDS = builder
                .comment("Seconds a dimension must lag before a lag event is written.")
                .defineInRange("lagSeconds", 10, 1, 3600);
        builder.pop();

        SPEC = builder.build();
    }

    private ServerToolsConfig() {
    }

    /** A spawn position from the {@code spawn} setting. */
    public record Spawn(int x, int y, int z) {
        public static Spawn parse(String text) {
            if (text == null) {
                return null;
            }
            String[] parts = text.trim().split("\\s*,\\s*");
            if (parts.length != 3) {
                return null;
            }
            try {
                return new Spawn(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
            } catch (NumberFormatException e) {
                return null;
            }
        }
    }
}
