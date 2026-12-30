package io.github.cosmiobeans.cosmiocraft_server.gametest;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import io.github.cosmiobeans.cosmiocraft_server.CosmioCraftServer;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.ServerToolsConfig;
import io.github.cosmiobeans.cosmiocraft_server.Translations;
import io.github.cosmiobeans.cosmiocraft_server.files.EventLog;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import io.github.cosmiobeans.cosmiocraft_server.world.WeekQuests;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.lang.reflect.Method;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.commands.CommandSource;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestAssertException;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.ServerConfigurationPacketListenerImpl;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.Level;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;

/**
 * GameTests run on a real server by {@code gradlew runGameTestServer}. They live in the gametest source set, so they
 * never ship in the jar. "empty" is the 1x1x1 structure in src/gametest/resources/data/cosmiocraft_server/structure;
 * the test advancement is in src/gametest/resources/data/cosmiocraft/advancement.
 *
 * <p>Each test uses a mock player with a new random UUID, joins it, does one thing, and then reads the event file the
 * mod wrote: that checks the game event, the mod's listener, the writer thread and the file together.
 */
@GameTestHolder(CosmioCraftServer.MOD_ID)
@PrefixGameTestTemplate(false)
@SuppressWarnings("removal") // makeMockServerPlayerInLevel: Mojang marks it so, and it is the only server-side mock player
public final class ServerToolsGameTests {
    private static final ResourceLocation TEST_ADVANCEMENT = ResourceLocation.fromNamespaceAndPath("cosmiocraft",
            "gametest/server_tools");

    private ServerToolsGameTests() {
    }

    @GameTest(template = "empty")
    public static void modLoadsOnTheServer(GameTestHelper helper) {
        helper.assertTrue(ModList.get().isLoaded(CosmioCraftServer.MOD_ID), "the mod is not loaded");
        helper.assertTrue(ServerToolsConfig.SPEC.isLoaded(), "the COMMON settings are not loaded");
        helper.assertFalse(Translations.get("es_ar", "fml.menu.mods.info.description.cosmiocraft_server")
                .equals(Translations.get("en_us", "fml.menu.mods.info.description.cosmiocraft_server")),
                "the Spanish text is missing from the jar");
        helper.assertTrue(ServerTools.active() != null, "the server tools did not start");
        helper.succeed();
    }

    /** rules.json lists every game rule with its default, and follows a change within seconds. */
    @GameTest(template = "empty", timeoutTicks = 2000)
    public static void aGameRuleChangeIsInTheRulesFile(GameTestHelper helper) {
        ServerTools tools = ServerTools.active();
        MinecraftServer server = helper.getLevel().getServer();
        int before = server.getGameRules().getInt(GameRules.RULE_SPAWN_CHUNK_RADIUS);
        int set = before == 4 ? 5 : 4;
        helper.assertTrue(run(server, "gamerule spawnChunkRadius " + set) == set, "the command failed");
        helper.succeedWhen(() -> {
            JsonObject rule = rule(tools, "spawnChunkRadius");
            helper.assertTrue(rule != null, "no spawnChunkRadius in rules.json");
            helper.assertTrue("number".equals(Json.string(rule, "kind")), "kind: " + rule);
            helper.assertTrue("2".equals(Json.string(rule, "default")), "default: " + rule);
            helper.assertTrue(String.valueOf(set).equals(Json.string(rule, "value")), "value: " + rule);
            run(server, "gamerule spawnChunkRadius " + before);
        });
    }

    private static JsonObject rule(ServerTools tools, String name) {
        try {
            JsonObject file = Json.parseObject(Files.readString(tools.paths.rules(), StandardCharsets.UTF_8));
            for (var item : Json.array(file, "rules")) {
                if (name.equals(Json.string(item.getAsJsonObject(), "name"))) {
                    return item.getAsJsonObject();
                }
            }
        } catch (IOException e) {
            throw new GameTestAssertException("no rules.json yet");
        }
        return null;
    }

    @GameTest(template = "empty", timeoutTicks = 200)
    public static void aDimensionChangeIsAnEventAndAFirstArrival(GameTestHelper helper) {
        ServerTools tools = ServerTools.active();
        MinecraftServer server = helper.getLevel().getServer();
        ServerLevel nether = server.getLevel(Level.NETHER);
        helper.assertTrue(tools != null && nether != null, "no server tools or no Nether");
        boolean recordedBefore = tools.milestones.records().dimensions().containsKey("minecraft:the_nether");
        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        try {
            player.teleportTo(nether, 0.5, 70, 0.5, 0, 0);
            String uuid = player.getUUID().toString();
            JsonObject change = findEvent(tools, "dimension", uuid);
            helper.assertTrue(change != null, "no dimension event for the mock player");
            helper.assertTrue("minecraft:the_nether".equals(Json.string(change, "to")), "wrong destination: "
                    + change);
            helper.assertTrue(findEvent(tools, "join", uuid) != null, "no join event for the mock player");
            var first = tools.milestones.records().dimensions().get("minecraft:the_nether");
            helper.assertTrue(first != null, "the Nether has no first arrival");
            if (!recordedBefore) {
                helper.assertTrue(uuid.equals(first.uuid()), "the first arrival is not the mock player");
                helper.assertTrue(findEvent(tools, "first-arrival", uuid) != null, "no first-arrival event");
            }
        } finally {
            server.getPlayerList().remove(player);
        }
        helper.assertTrue(findEvent(tools, "leave", player.getUUID().toString()) != null, "no leave event");
        helper.succeed();
    }

    @GameTest(template = "empty", timeoutTicks = 200)
    public static void anAdvancementInTheCosmioCraftNamespaceIsRecorded(GameTestHelper helper) {
        ServerTools tools = ServerTools.active();
        MinecraftServer server = helper.getLevel().getServer();
        AdvancementHolder advancement = server.getAdvancements().get(TEST_ADVANCEMENT);
        helper.assertTrue(tools != null && advancement != null, "no server tools or no test advancement");
        boolean recordedBefore = tools.milestones.records().advancements().containsKey(TEST_ADVANCEMENT.toString());
        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        try {
            helper.assertTrue(player.getAdvancements().award(advancement, "impossible"), "the award failed");
            String uuid = player.getUUID().toString();
            JsonObject earned = findEvent(tools, "advancement", uuid);
            helper.assertTrue(earned != null, "no advancement event for the mock player");
            helper.assertTrue(TEST_ADVANCEMENT.toString().equals(Json.string(earned, "id")), "wrong id: " + earned);
            helper.assertTrue("Server tools test".equals(Json.string(earned, "title")), "wrong title: " + earned);
            helper.assertTrue(earned.get("first").getAsBoolean() == !recordedBefore, "wrong first flag: " + earned);
            var first = tools.milestones.records().advancements().get(TEST_ADVANCEMENT.toString());
            helper.assertTrue(first != null, "the advancement has no first earner");
            if (!recordedBefore) {
                helper.assertTrue(uuid.equals(first.uuid()), "the first earner is not the mock player");
            }
        } finally {
            server.getPlayerList().remove(player);
        }
        helper.succeed();
    }

    /**
     * A /cosmiocraft command typed on the console with no dashboard is refused at once; with a dashboard (played here by
     * the test: running.json and one answer file) it becomes a request file, and the final answer ends it. The mod
     * reads these files on its writer thread every few seconds; the test has the writer read them at once, since a
     * GameTest server runs its ticks as fast as it can.
     */
    @GameTest(template = "empty")
    public static void aCommandBecomesARequestAndTheAnswerEndsIt(GameTestHelper helper) {
        ServerTools tools = ServerTools.active();
        MinecraftServer server = helper.getLevel().getServer();
        Path running = tools.paths.dashboard().resolve("running.json");
        Path answers = tools.paths.dashboard().resolve("answers");
        try {
            Files.deleteIfExists(running);
            onWriter(helper, tools, tools.dashboard::readRunning);
            helper.assertFalse(tools.dashboard.running(System.currentTimeMillis()), "no dashboard, yet running");
            helper.assertTrue(run(server, "cosmiocraft restart in 2h") == 0, "a request went out with no dashboard");

            write(running, "{\"v\":1,\"time\":" + System.currentTimeMillis()
                    + ",\"backups\":[\"world-test.tar.gz\"]}");
            onWriter(helper, tools, tools.dashboard::readRunning);
            helper.assertTrue(tools.dashboard.running(System.currentTimeMillis()), "running.json was not read");
            helper.assertTrue(tools.dashboard.backups().equals(List.of("world-test.tar.gz")),
                    "the backups for completion: " + tools.dashboard.backups());
            long sent = System.currentTimeMillis();
            helper.assertTrue(run(server, "cosmiocraft restart in 2h") == 1, "the command failed");
            onWriter(helper, tools, () -> { });

            JsonObject request = onlyRequest(helper, tools.paths.requests());
            helper.assertTrue("restart".equals(Json.string(request, "action")), "action: " + request);
            JsonObject args = Json.object(request, "args");
            helper.assertTrue("at".equals(Json.string(args, "when")), "when: " + request);
            helper.assertTrue(Math.abs(args.get("at").getAsLong() - sent - 7_200_000L) < 5000, "at: " + request);
            helper.assertTrue("console".equals(Json.string(Json.object(request, "source"), "via")),
                    "source: " + request);
            String id = Json.string(request, "id");

            onWriter(helper, tools, tools.dashboard::poll);
            helper.assertTrue(Files.exists(tools.paths.requests().resolve(id + ".json")),
                    "the request was withdrawn before its answer");
            Path answer = answers.resolve(id + "-1.json");
            write(answer, "{\"v\":1,\"id\":\"" + id + "\",\"n\":1,\"final\":true,\"ok\":true,"
                    + "\"lines\":[{\"key\":\"restart.planned\",\"values\":[\"2026-12-14 04:00\"]}]}");
            onWriter(helper, tools, tools.dashboard::poll);
            helper.assertFalse(Files.exists(tools.paths.requests().resolve(id + ".json")),
                    "the request file stayed after the final answer");
            Files.deleteIfExists(answer);
            Files.deleteIfExists(running);
            onWriter(helper, tools, tools.dashboard::readRunning);
        } catch (IOException e) {
            helper.fail("file trouble: " + e);
        }
        helper.succeed();
    }

    /**
     * The console's question about a text as far as it is typed is answered from the game's own commands, with one
     * line the dashboard reads; nothing of the text is run. A player has no such command, an operator included: the
     * chat has its own choices.
     */
    @GameTest(template = "empty")
    public static void theConsoleGetsTheChoicesForACommand(GameTestHelper helper) {
        MinecraftServer server = helper.getLevel().getServer();
        long day = helper.getLevel().getDayTime();

        JsonObject words = choices(helper, server, "game");
        helper.assertTrue(choiceTexts(words).equals(List.of("gamemode", "gamerule")), "for game: " + words);
        helper.assertTrue(words.get("start").getAsInt() == 0 && words.get("end").getAsInt() == 4, "range: " + words);

        JsonObject modes = choices(helper, server, "gamemode ");
        helper.assertTrue(choiceTexts(modes).contains("survival") && modes.get("start").getAsInt() == 9,
                "for a game mode: " + modes);

        JsonObject own = choices(helper, server, "cosmiocraft ");
        helper.assertTrue(choiceTexts(own).contains("restart"), "the mod's own commands: " + own);
        helper.assertFalse(choiceTexts(own).contains("choices"), "the asking command is offered: " + own);
        helper.assertFalse(choiceTexts(own).contains("week"), "a player's command is offered: " + own);

        JsonObject times = choices(helper, server, "time set ");
        helper.assertTrue(choiceTexts(times).contains("noon"), "for a time: " + times);
        helper.assertTrue(helper.getLevel().getDayTime() == day, "the typed text was run");

        JsonObject none = choices(helper, server, "nope");
        helper.assertTrue(none.has("fault") && choiceTexts(none).isEmpty(), "for no command: " + none);

        List<String> unmarked = answers(server, "cosmiocraft choices gamemode");
        helper.assertTrue(unmarked.size() == 1 && !unmarked.get(0).startsWith("{"),
                "without the mark at the end: " + unmarked);

        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        try {
            server.getCommands().getDispatcher().execute("cosmiocraft choices game|",
                    player.createCommandSourceStack().withPermission(4));
            helper.fail("an operator in the game got the console's choices");
        } catch (CommandSyntaxException expected) {
            // No such command for a player.
        } finally {
            server.getPlayerList().remove(player);
        }
        helper.succeed();
    }

    /**
     * A second after a join, its times are in the event file. The test server runs its ticks without a pause, so the
     * test holds the server thread for that second, as a slow login would: that is the long tick it then finds. The
     * mock player joins without the game's login step, so that step's time is empty; its hook is in the game's class
     * (the class would not load with a failed one).
     */
    @GameTest(template = "empty", timeoutTicks = 200)
    public static void aJoinIsTimed(GameTestHelper helper) {
        ServerTools tools = ServerTools.active();
        MinecraftServer server = helper.getLevel().getServer();
        helper.assertTrue(tools != null, "no server tools");
        helper.assertTrue(Arrays.stream(ServerConfigurationPacketListenerImpl.class.getDeclaredMethods())
                .map(Method::getName).anyMatch(name -> name.contains("cosmiocraft_server$loginStarts")),
                "the game's login step has no hook");
        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        String uuid = player.getUUID().toString();
        server.getPlayerList().remove(player);
        helper.assertTrue(findEvent(tools, "join-time", uuid) == null, "the join was timed before its second was over");
        try {
            Thread.sleep(1100);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        helper.succeedWhen(() -> {
            JsonObject time = findEvent(tools, "join-time", uuid);
            helper.assertTrue(time != null, "no join-time event for the mock player");
            helper.assertTrue(time.has("loginMs") && time.get("loginMs").isJsonNull(), "a login time out of nowhere: "
                    + time);
            helper.assertTrue(time.get("worstTickMs").getAsDouble() >= 1000, "the long tick was not counted: " + time);
            JsonObject join = findEvent(tools, "join", uuid);
            helper.assertTrue(join != null && Json.string(join, "time").equals(Json.string(time, "time")),
                    "the times of the join and of its timing differ");
        });
    }

    /**
     * This week's quests with a book of three: the answer names them, the first time a party finishes one its players
     * get the levels, the second time nothing, and a finished one is no longer named.
     */
    @GameTest(template = "empty")
    public static void aQuestOfTheWeekGivesLevelsOnce(GameTestHelper helper) {
        ServerTools tools = ServerTools.active();
        MinecraftServer server = helper.getLevel().getServer();
        WeekQuests week = new WeekQuests(tools);
        week.setBook(new WeekQuests.Book() {
            @Override
            public List<String> open(List<String> chapterIds) {
                return List.of("Quest" + chapterIds.get(0));
            }

            @Override
            public String title(String quest, String language) {
                return "Title of " + quest;
            }

            @Override
            public String party(ServerPlayer player) {
                return "party";
            }
        });
        week.poll(Instant.now());
        ServerPlayer player = helper.makeMockServerPlayerInLevel();
        try {
            // The ids of the chapters boss_rematches, bounties and supply_runs, as the quest book has them.
            List<String> quests = List.of("Quest2BC2F0C74BF78F10", "Quest0262E0F0816C0EF8", "Quest0773063AA0D049BF");
            String all = week.answer(player).getString();
            quests.forEach(quest -> helper.assertTrue(all.contains("Title of " + quest), quest + " in: " + all));
            int before = player.experienceLevel;
            week.onQuest(quests.get(0), "party", List.of(player));
            helper.assertTrue(player.experienceLevel == before + ServerToolsConfig.WEEK_LEVELS.get(),
                    "levels after the first time: " + player.experienceLevel);
            week.onQuest(quests.get(0), "party", List.of(player));
            week.onQuest("another", "party", List.of(player));
            helper.assertTrue(player.experienceLevel == before + ServerToolsConfig.WEEK_LEVELS.get(),
                    "levels given twice: " + player.experienceLevel);
            helper.assertFalse(week.answer(player).getString().contains(quests.get(0)), "a finished quest is named");
            week.onQuest(quests.get(1), "party", List.of());
            week.onQuest(quests.get(2), "party", List.of());
            helper.assertTrue(week.answer(player).getString().equals(Translations.text("en_us", "week.none")),
                    "with none left: " + week.answer(player).getString());
        } finally {
            server.getPlayerList().remove(player);
        }
        helper.succeed();
    }

    /** Runs a task on the mod's writer thread and waits for it, as the mod's own timers would. */
    private static void onWriter(GameTestHelper helper, ServerTools tools, Runnable task) {
        helper.assertTrue(tools.writer.submit(task) && tools.writer.awaitIdle(5000), "the writer thread is stuck");
    }

    private static int run(MinecraftServer server, String command) {
        try {
            return server.getCommands().getDispatcher().execute(command, server.createCommandSourceStack());
        } catch (CommandSyntaxException e) {
            throw new GameTestAssertException(command + ": " + e.getMessage());
        }
    }

    /** What the console reads after a command: its lines, in order. */
    private static List<String> answers(MinecraftServer server, String command) {
        List<String> lines = new ArrayList<>();
        CommandSource console = new CommandSource() {
            @Override
            public void sendSystemMessage(Component line) {
                lines.add(line.getString());
            }

            @Override
            public boolean acceptsSuccess() {
                return true;
            }

            @Override
            public boolean acceptsFailure() {
                return true;
            }

            @Override
            public boolean shouldInformAdmins() {
                return false;
            }
        };
        CommandSourceStack source = server.createCommandSourceStack().withSource(console);
        try {
            server.getCommands().getDispatcher().execute(command, source);
        } catch (CommandSyntaxException e) {
            throw new GameTestAssertException(command + ": " + e.getMessage());
        }
        return lines;
    }

    /** The mod's answer about a typed text, as the dashboard asks for it. */
    private static JsonObject choices(GameTestHelper helper, MinecraftServer server, String typed) {
        List<String> lines = answers(server, "cosmiocraft choices " + typed + "|");
        helper.assertTrue(lines.size() == 1, "one line for " + typed + ": " + lines);
        JsonObject answer = JsonParser.parseString(lines.get(0)).getAsJsonObject();
        helper.assertTrue(answer.get("format").getAsInt() == 1, "format: " + answer);
        return answer;
    }

    private static List<String> choiceTexts(JsonObject answer) {
        List<String> texts = new ArrayList<>();
        for (JsonElement choice : answer.getAsJsonArray("choices")) {
            texts.add(choice.getAsJsonArray().get(0).getAsString());
        }
        return texts;
    }

    private static void write(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Files.writeString(file, text, StandardCharsets.UTF_8);
    }

    /** The one request file there, parsed; fails (and is tried again next tick) until there is exactly one. */
    private static JsonObject onlyRequest(GameTestHelper helper, Path folder) {
        List<Path> files;
        try (var list = Files.list(folder)) {
            files = list.filter(p -> p.getFileName().toString().endsWith(".json")).toList();
        } catch (IOException e) {
            throw new GameTestAssertException("no requests folder yet");
        }
        helper.assertTrue(files.size() == 1, "request files: " + files);
        try {
            JsonObject request = Json.parseObject(Files.readString(files.get(0), StandardCharsets.UTF_8));
            helper.assertTrue(request != null, "an unreadable request");
            return request;
        } catch (IOException e) {
            throw new GameTestAssertException("cannot read " + files.get(0));
        }
    }

    /** Waits for the writer thread, then finds the newest event of the type for the player in today's file. */
    private static JsonObject findEvent(ServerTools tools, String type, String uuid) {
        if (!tools.writer.awaitIdle(5000)) {
            return null;
        }
        Path file = tools.paths.folder().resolve(EventLog.fileName(LocalDate.now(tools.zone)));
        List<String> lines;
        try {
            lines = Files.readAllLines(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            return null;
        }
        JsonObject found = null;
        for (String line : lines) {
            JsonObject event = Json.parseObject(line);
            if (event != null && type.equals(Json.string(event, "type")) && uuid.equals(Json.string(event, "uuid"))) {
                found = event;
            }
        }
        return found;
    }
}
