package io.github.cosmiobeans.cosmiocraft_server.control;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.builder.RequiredArgumentBuilder;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

/** The choices, hints and faults the dashboard's console gets for a command as far as it is typed. */
class CommandChoicesTest {
    /** A small tree: gamemode with three modes and a player, give with an item of many and a count, say, kick. */
    private static CommandDispatcher<Object> tree(List<String> ran) {
        CommandDispatcher<Object> dispatcher = new CommandDispatcher<>();
        LiteralArgumentBuilder<Object> gamemode = LiteralArgumentBuilder.literal("gamemode");
        for (String mode : List.of("adventure", "creative", "survival")) {
            gamemode.then(LiteralArgumentBuilder.<Object>literal(mode)
                    .executes(c -> ran.add(mode) ? 1 : 0)
                    .then(RequiredArgumentBuilder.<Object, String>argument("target", StringArgumentType.word())
                            .suggests((c, builder) -> {
                                builder.suggest("Alex", () -> "A player");
                                builder.suggest("Steve");
                                return builder.buildFuture();
                            })
                            .executes(c -> ran.add(mode) ? 1 : 0)));
        }
        dispatcher.register(gamemode);
        dispatcher.register(LiteralArgumentBuilder.<Object>literal("gamerule").executes(c -> 1));
        dispatcher.register(LiteralArgumentBuilder.<Object>literal("give")
                .then(RequiredArgumentBuilder.<Object, String>argument("item", StringArgumentType.word())
                        .suggests((c, builder) -> {
                            for (int item = 0; item < 500; item++) {
                                String name = String.format("a_block_with_a_long_name_%03d", item);
                                if (name.startsWith(builder.getRemaining())) builder.suggest(name);
                            }
                            return builder.buildFuture();
                        })
                        .then(RequiredArgumentBuilder.<Object, Integer>argument("count",
                                IntegerArgumentType.integer(1, 64)).executes(c -> ran.add("give") ? 1 : 0))));
        dispatcher.register(LiteralArgumentBuilder.<Object>literal("kick")
                .then(RequiredArgumentBuilder.<Object, String>argument("targets", StringArgumentType.word())
                        .executes(c -> ran.add("kick") ? 1 : 0)
                        .then(RequiredArgumentBuilder.<Object, String>argument("reason",
                                StringArgumentType.greedyString()).executes(c -> ran.add("kick") ? 1 : 0))));
        dispatcher.register(LiteralArgumentBuilder.<Object>literal("slow")
                .then(RequiredArgumentBuilder.<Object, String>argument("name", StringArgumentType.word())
                        .suggests((c, builder) -> new CompletableFuture<>())));
        return dispatcher;
    }

    private static JsonObject ask(String typed) {
        List<String> ran = new ArrayList<>();
        String answer = CommandChoices.answer(tree(ran), new Object(), typed);
        assertTrue(ran.isEmpty(), "asking for choices carried a command out: " + ran);
        assertFalse(answer.contains("\n"), "the answer is one line");
        assertTrue(answer.length() <= CommandChoices.MOST_LENGTH, "the answer fits a packet: " + answer.length());
        JsonObject parsed = JsonParser.parseString(answer).getAsJsonObject();
        assertEquals(CommandChoices.FORMAT, parsed.get("format").getAsInt());
        return parsed;
    }

    private static List<String> texts(JsonObject answer) {
        List<String> texts = new ArrayList<>();
        for (var choice : answer.getAsJsonArray("choices")) texts.add(choice.getAsJsonArray().get(0).getAsString());
        return texts;
    }

    @Test
    void nothingTypedOffersEveryCommand() {
        JsonObject answer = ask("");
        assertEquals(List.of("gamemode", "gamerule", "give", "kick", "slow"), texts(answer));
        assertEquals(0, answer.get("start").getAsInt());
        assertEquals(0, answer.get("end").getAsInt());
        assertNull(answer.get("fault"));
    }

    @Test
    void aWordTheSourceMayNotUseIsNotOffered() {
        CommandDispatcher<Object> dispatcher = tree(new ArrayList<>());
        dispatcher.register(LiteralArgumentBuilder.<Object>literal("gather").requires(source -> false)
                .executes(c -> 1));
        JsonObject answer = JsonParser.parseString(CommandChoices.answer(dispatcher, new Object(), "ga"))
                .getAsJsonObject();
        assertEquals(List.of("gamemode", "gamerule"), texts(answer));
        assertEquals(2, answer.get("total").getAsInt());
    }

    @Test
    void aPartOfAWordOffersTheWordsThatStartWithIt() {
        JsonObject answer = ask("game");
        assertEquals(List.of("gamemode", "gamerule"), texts(answer));
        // A choice takes the place of the part that is typed of it.
        assertEquals(0, answer.get("start").getAsInt());
        assertEquals(4, answer.get("end").getAsInt());
        assertEquals(2, answer.get("total").getAsInt());
    }

    @Test
    void theSpaceAtTheEndCounts() {
        // A word that is typed whole is no choice any more, as in the game's chat.
        assertTrue(texts(ask("gamemode")).isEmpty());
        assertEquals(List.of("gamemode"), texts(ask("gamemod")));
        JsonObject after = ask("gamemode ");
        assertEquals(List.of("adventure", "creative", "survival"), texts(after));
        assertEquals(9, after.get("start").getAsInt());
        // The mark keeps that space on its way to the command.
        assertEquals("gamemode ", CommandChoices.typed("gamemode " + CommandChoices.END));
        assertEquals("", CommandChoices.typed(String.valueOf(CommandChoices.END)));
        assertNull(CommandChoices.typed("gamemode "));
        assertNull(CommandChoices.typed(""));
    }

    @Test
    void aCommandsOwnChoicesComeWithTheirNotes() {
        JsonObject answer = ask("gamemode creative ");
        assertEquals(List.of("Alex", "Steve"), texts(answer));
        JsonArray alex = answer.getAsJsonArray("choices").get(0).getAsJsonArray();
        assertEquals("A player", alex.get(1).getAsString());
        assertEquals(1, answer.getAsJsonArray("choices").get(1).getAsJsonArray().size());
    }

    @Test
    void manyChoicesAreCutAndCounted() {
        JsonObject answer = ask("give ");
        assertEquals(500, answer.get("total").getAsInt());
        List<String> texts = texts(answer);
        assertTrue(texts.size() <= CommandChoices.MOST && texts.size() >= 20, texts.size() + " choices");
        assertEquals("a_block_with_a_long_name_000", texts.get(0));
        // Typing on narrows them.
        JsonObject narrowed = ask("give a_block_with_a_long_name_49");
        assertEquals(10, narrowed.get("total").getAsInt());
        assertEquals(5, narrowed.get("start").getAsInt());
    }

    @Test
    void whereNothingIsLeftToChooseTheHintSaysWhatFollows() {
        JsonObject answer = ask("kick ");
        assertTrue(texts(answer).isEmpty());
        assertEquals("<targets> [<reason>]", answer.getAsJsonArray("hints").get(0).getAsString());
        assertNull(answer.get("fault"));
        JsonObject count = ask("give a_block_with_a_long_name_001 ");
        assertEquals("<count>", count.getAsJsonArray("hints").get(0).getAsString());
    }

    @Test
    void aTextThatIsNoCommandHasItsFault() {
        JsonObject unknown = ask("gamemoed creative");
        assertTrue(texts(unknown).isEmpty());
        assertTrue(unknown.get("fault").getAsString().toLowerCase().contains("unknown"), unknown.toString());
        JsonObject wrong = ask("give a_block_with_a_long_name_001 many");
        assertTrue(wrong.has("fault"), wrong.toString());
        // A whole command has neither a fault nor a hint it does not need.
        JsonObject whole = ask("gamemode creative Alex");
        assertNull(whole.get("fault"));
    }

    @Test
    void aHiddenCommandIsNotOffered() {
        List<String> ran = new ArrayList<>();
        String answer = CommandChoices.answer(tree(ran), new Object(), "game", command -> command.equals("gamerule"));
        JsonObject parsed = JsonParser.parseString(answer).getAsJsonObject();
        assertEquals(List.of("gamemode"), texts(parsed));
        assertEquals(1, parsed.get("total").getAsInt());
        // Only as a whole command: a word of that name further on stays.
        String later = CommandChoices.answer(tree(ran), new Object(), "gamemode ",
                command -> command.equals("creative"));
        assertEquals(3, texts(JsonParser.parseString(later).getAsJsonObject()).size());
    }

    @Test
    void choicesThatNeverComeAreNotWaitedFor() {
        long before = System.nanoTime();
        JsonObject answer = ask("slow ");
        long took = (System.nanoTime() - before) / 1_000_000;
        assertTrue(texts(answer).isEmpty());
        assertTrue(took < 2000, "waited " + took + " ms");
    }
}
