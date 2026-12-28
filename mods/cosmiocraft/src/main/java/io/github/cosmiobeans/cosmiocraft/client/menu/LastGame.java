package io.github.cosmiobeans.cosmiocraft.client.menu;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Optional;

/**
 * {@code cosmiocraft/last-game.json} in the game folder: the server or the world this game was in last, which the
 * main menu's Continue button goes back to and names. The record is written as the player enters a world, and holds
 * a server's address as the player's list of servers has it or a world's folder, with the name the player gave it.
 * Only a player's game has one, and it never leaves the computer.
 */
public final class LastGame {
    public static final String FILE = "cosmiocraft/last-game.json";
    /** The longest address, folder or name the record takes; a longer one is no record. */
    static final int LONGEST = 255;

    public enum Kind {
        SERVER,
        WORLD
    }

    /**
     * @param id   a server's address, or a world's folder under {@code saves}
     * @param name what the player calls it
     */
    public record Game(Kind kind, String id, String name) {
    }

    /** What the main menu knows of the last server, which it asks as it opens. */
    public enum Answer {
        CHECKING,
        ONLINE,
        /** It answered, as a server of another version of the game. */
        OTHER_VERSION,
        OFFLINE
    }

    private LastGame() {
    }

    /**
     * @param failed      whether the question could not be asked or got no answer
     * @param answered    whether the server answered in full
     * @param sameVersion whether its version of the game is this game's
     * @param old         whether it answered as a server from before the game's current way of asking
     */
    public static Answer answer(boolean failed, boolean answered, boolean sameVersion, boolean old) {
        if (answered) {
            return sameVersion ? Answer.ONLINE : Answer.OTHER_VERSION;
        }
        return old ? Answer.OTHER_VERSION : failed ? Answer.OFFLINE : Answer.CHECKING;
    }

    /**
     * A question to a server. The game's own fails with exceptions it does not declare, a refused connection for
     * one.
     */
    @FunctionalInterface
    public interface Question {
        void send() throws Exception;
    }

    /**
     * Sends a question. False when it failed on the way out, whatever it failed with: the server counts as
     * offline.
     */
    public static boolean sent(Question question) {
        try {
            question.send();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** The record in a file's text; empty for text of another shape. */
    public static Optional<Game> parse(String text) {
        try {
            JsonElement root = JsonParser.parseString(text);
            if (!root.isJsonObject()) {
                return Optional.empty();
            }
            JsonObject record = root.getAsJsonObject();
            String kind = text(record, "kind");
            String id = text(record, "id");
            String name = text(record, "name");
            if (id.isEmpty() || id.length() > LONGEST || name.length() > LONGEST) {
                return Optional.empty();
            }
            for (Kind known : Kind.values()) {
                if (known.name().toLowerCase(Locale.ROOT).equals(kind)) {
                    return Optional.of(new Game(known, id, name.isEmpty() ? id : name));
                }
            }
            return Optional.empty();
        } catch (JsonParseException | IllegalStateException e) {
            return Optional.empty();
        }
    }

    public static String text(Game game) {
        JsonObject record = new JsonObject();
        record.addProperty("kind", game.kind().name().toLowerCase(Locale.ROOT));
        record.addProperty("id", game.id());
        record.addProperty("name", game.name());
        return record.toString();
    }

    private static String text(JsonObject object, String name) {
        JsonElement value = object.get(name);
        return value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isString()
                ? value.getAsString().strip() : "";
    }

    public static Optional<Game> read(Path gameFolder) {
        Path file = gameFolder.resolve(FILE);
        try {
            return Files.isRegularFile(file) ? parse(Files.readString(file, StandardCharsets.UTF_8)) : Optional.empty();
        } catch (IOException | RuntimeException e) {
            return Optional.empty();
        }
    }

    public static void write(Path gameFolder, Game game) throws IOException {
        Path file = gameFolder.resolve(FILE);
        Files.createDirectories(file.getParent());
        Path temporary = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(temporary, text(game) + "\n", StandardCharsets.UTF_8);
        Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
    }
}
