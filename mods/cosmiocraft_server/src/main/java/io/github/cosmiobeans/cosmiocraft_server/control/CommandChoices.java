package io.github.cosmiobeans.cosmiocraft_server.control;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.ParseResults;
import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.context.SuggestionContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.suggestion.Suggestion;
import com.mojang.brigadier.suggestion.Suggestions;
import com.mojang.brigadier.tree.CommandNode;
import com.mojang.brigadier.tree.LiteralCommandNode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Predicate;

/**
 * What the game offers for a command as far as it is typed: the choices at its end, the hint for what comes next and
 * the fault that keeps the text from being a command. The game's chat shows the three to a player; this gives them
 * to the server dashboard's console, which asks with {@code /cosmiocraft choices}. The game's own command tree
 * answers, so every mod's commands and each command's own choices (players, items, backups) are in it.
 *
 * <p>Asking runs nothing: the text is read as a command and never carried out.
 *
 * <p>The answer is one line of JSON: {@code format}; {@code start} and {@code end}, the part of the text a choice
 * takes the place of; {@code choices}, each a text and, where the game has one, a note; {@code total}, how many
 * there are, where not all of them fit; {@code hints}, what may follow where nothing is left to choose from; and
 * {@code fault}, why the text is no command.
 *
 * <p>No Minecraft types here, so the plain unit tests cover it.
 */
public final class CommandChoices {
    public static final int FORMAT = 1;
    /** The mark that ends the typed text, so the spaces at its end reach the command as they were typed. */
    public static final char END = '|';
    /** The choices and the hints an answer holds at most. */
    static final int MOST = 100;
    static final int MOST_HINTS = 6;
    /** The characters an answer has at most: RCON sends 4096 in a packet, and an answer fits one. */
    static final int MOST_LENGTH = 3200;
    /** How long a command's own choices are waited for, in milliseconds; the game's are there at once. */
    static final long WAIT_MS = 250;

    private CommandChoices() {
    }

    /** The typed text without the mark at its end, or null where the mark is missing. */
    public static String typed(String marked) {
        if (marked == null || marked.isEmpty() || marked.charAt(marked.length() - 1) != END) return null;
        return marked.substring(0, marked.length() - 1);
    }

    /** The answer for a text as far as it is typed, without a slash before it. */
    public static <S> String answer(CommandDispatcher<S> dispatcher, S source, String typed) {
        return answer(dispatcher, source, typed, command -> false);
    }

    /**
     * The same, without the choices that {@code hidden} names: it gets the text as it would stand with a choice
     * taken. For commands that are no person's to type, such as the one that asks for these choices.
     */
    public static <S> String answer(CommandDispatcher<S> dispatcher, S source, String typed,
            Predicate<String> hidden) {
        ParseResults<S> parse = dispatcher.parse(new StringReader(typed), source);
        Suggestions all = suggestions(dispatcher, parse, typed.length());
        String before = typed.substring(0, Math.min(typed.length(), all.getRange().getStart()));
        Set<String> refused = refused(source, parse, typed.length());
        List<Suggestion> list = new ArrayList<>();
        for (Suggestion suggestion : all.getList()) {
            if (!refused.contains(suggestion.getText()) && !hidden.test(before + suggestion.getText())) {
                list.add(suggestion);
            }
        }
        Suggestions found = new Suggestions(all.getRange(), list);

        JsonObject answer = new JsonObject();
        answer.addProperty("format", FORMAT);
        boolean none = found.isEmpty();
        answer.addProperty("start", none ? typed.length() : found.getRange().getStart());
        answer.addProperty("end", none ? typed.length() : found.getRange().getEnd());
        answer.addProperty("total", found.getList().size());

        JsonArray hints = new JsonArray();
        String fault = null;
        if (none) {
            // As the game's chat does it: a fault of the text read so far first; then what may follow; and only
            // where nothing may follow, that the rest of the text is no part of a command.
            fault = faultRead(parse);
            if (fault == null) {
                for (String hint : hints(dispatcher, source, parse, typed.length())) {
                    if (hints.size() < MOST_HINTS) hints.add(hint);
                }
                if (hints.isEmpty()) fault = faultLeft(parse);
            }
        }
        answer.add("hints", hints);
        if (fault != null) answer.addProperty("fault", fault);

        JsonArray choices = new JsonArray();
        answer.add("choices", choices);
        int length = answer.toString().length();
        for (Suggestion suggestion : found.getList()) {
            if (choices.size() >= MOST) break;
            JsonArray choice = new JsonArray();
            choice.add(suggestion.getText());
            if (suggestion.getTooltip() != null) {
                String note = suggestion.getTooltip().getString();
                if (note != null && !note.isBlank()) choice.add(note);
            }
            length += choice.toString().length() + 1;
            if (length > MOST_LENGTH) break;
            choices.add(choice);
        }
        return answer.toString();
    }

    private static <S> Suggestions suggestions(CommandDispatcher<S> dispatcher, ParseResults<S> parse, int cursor) {
        try {
            return dispatcher.getCompletionSuggestions(parse, cursor).get(WAIT_MS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (ExecutionException | TimeoutException | RuntimeException e) {
            // A command whose choices fail or take long has none here; the game's chat shows none then either.
        }
        return Suggestions.empty().join();
    }

    /**
     * The words at the cursor that the source may not use, such as a command for players alone at the console: the
     * command tree offers them all the same, since a player's game gets a tree without them.
     */
    private static <S> Set<String> refused(S source, ParseResults<S> parse, int cursor) {
        Set<String> words = new HashSet<>();
        try {
            for (CommandNode<S> next : parse.getContext().findSuggestionContext(cursor).parent.getChildren()) {
                if (next instanceof LiteralCommandNode && !next.canUse(source)) words.add(next.getName());
            }
        } catch (RuntimeException e) {
            // No place in the tree for this cursor: nothing is offered there either.
        }
        return words;
    }

    /** What may follow at the cursor that is no fixed word: {@code <targets> [<reason>]}. */
    private static <S> List<String> hints(CommandDispatcher<S> dispatcher, S source, ParseResults<S> parse,
            int cursor) {
        List<String> hints = new ArrayList<>();
        try {
            SuggestionContext<S> at = parse.getContext().findSuggestionContext(cursor);
            Map<CommandNode<S>, String> usage = dispatcher.getSmartUsage(at.parent, source);
            for (Map.Entry<CommandNode<S>, String> next : usage.entrySet()) {
                if (!(next.getKey() instanceof LiteralCommandNode)) hints.add(next.getValue());
            }
        } catch (RuntimeException e) {
            // No place in the tree for this cursor: no hint.
        }
        return hints;
    }

    /** The fault the game found while it read the text, as the game's chat words it; null where it found none. */
    private static <S> String faultRead(ParseResults<S> parse) {
        boolean unknownWord = false;
        for (CommandSyntaxException found : parse.getExceptions().values()) {
            if (found.getType() == CommandSyntaxException.BUILT_IN_EXCEPTIONS.literalIncorrect()) {
                unknownWord = true;
            } else {
                String text = text(found);
                if (text != null) return text;
            }
        }
        return unknownWord ? text(CommandSyntaxException.BUILT_IN_EXCEPTIONS.dispatcherUnknownCommand().create())
                : null;
    }

    /** Why the rest of the text is no part of a command; null where the whole text was read. */
    private static <S> String faultLeft(ParseResults<S> parse) {
        if (!parse.getReader().canRead()) return null;
        if (parse.getContext().getRange().isEmpty()) {
            return text(CommandSyntaxException.BUILT_IN_EXCEPTIONS.dispatcherUnknownCommand().create());
        }
        return text(CommandSyntaxException.BUILT_IN_EXCEPTIONS.dispatcherUnknownArgument().create());
    }

    /** The game's chat shows the place of a fault under its text; a text that points there ends before that. */
    private static final String SEE_BELOW = ", see below for error";

    private static String text(CommandSyntaxException fault) {
        String text = fault.getRawMessage() == null ? null : fault.getRawMessage().getString();
        if (text == null || text.isBlank()) return null;
        return text.endsWith(SEE_BELOW) ? text.substring(0, text.length() - SEE_BELOW.length()) : text;
    }
}
