package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.regex.Pattern;

/**
 * A note for the players who join: a line the owner writes on the Server page ("The Nether resets on Sunday"), which
 * each player gets once, in chat, a few seconds after their next join. The dashboard sends it itself with the game's
 * {@code tellraw} over RCON, so it needs RCON and a running dashboard, and no mod. The note is kept in
 * {@code cosmiocraft/dashboard/join-note.json} with the names it has been shown to; a new text starts that list anew.
 */
final class JoinNote {
    /** The longest note: a line or two of chat. */
    static final int MOST = 200;
    /** A name a command can take as its target: the game's own, and a Bedrock player's with its prefix. */
    private static final Pattern NAME = Pattern.compile("[A-Za-z0-9_.+-]{1,32}");
    /** What stands before the note in chat, as before a line said from the console. */
    private static final String FROM = "[Server] ";

    /** Runs a command in the game and returns what it printed. */
    interface Game {
        String run(String command) throws IOException;
    }

    private final Path file;
    private final Game game;
    private String text = "";
    private long since;
    private final TreeSet<String> seen = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);

    JoinNote(Path data, Game game) {
        this.file = data.resolve("join-note.json");
        this.game = game;
        try {
            if (Files.isRegularFile(file)) {
                Map<String, Object> m = Json.object(Json.parse(Files.readString(file, StandardCharsets.UTF_8)));
                String kept = Json.string(m.get("text"));
                text = kept == null ? "" : clean(kept);
                since = m.get("since") instanceof Number n ? n.longValue() : 0;
                for (Object name : Json.array(m.get("seen"))) if (name instanceof String s) seen.add(s);
            }
        } catch (IOException | RuntimeException | RequestError e) {
            // a file that can't be read is no note
            text = "";
        }
    }

    /** The note for the page: its text ("" for none), since when it stands, and how many players have had it. */
    synchronized Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("text", text);
        m.put("most", MOST);
        if (!text.isEmpty()) {
            m.put("since", since);
            m.put("shown", seen.size());
        }
        return m;
    }

    synchronized String text() {
        return text;
    }

    /** Sets the note, or takes it away with an empty text. A text that differs is shown to every player again. */
    synchronized void set(String wanted) throws RequestError, IOException {
        String next = clean(wanted == null ? "" : wanted);
        if (next.equals(text)) return;
        text = next;
        since = System.currentTimeMillis();
        seen.clear();
        save();
    }

    /** One line without control characters, at most {@link #MOST} characters. */
    static String clean(String wanted) throws RequestError {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < wanted.length(); i++) {
            char c = wanted.charAt(i);
            out.append(Character.isISOControl(c) ? ' ' : c);
        }
        String line = out.toString().strip().replaceAll(" {2,}", " ");
        if (line.length() > MOST) {
            throw new RequestError("note.long", "The note is longer than " + MOST + " characters.", "most", MOST);
        }
        return line;
    }

    /**
     * A player has joined: sends them the note unless they have had it, and returns whether it was sent. A player
     * the game doesn't find (gone again already) gets it at their next join.
     */
    boolean joined(String name) {
        String command;
        synchronized (this) {
            if (text.isEmpty() || name == null || seen.contains(name)) return false;
            command = command(name, text);
        }
        if (command == null) return false;
        try {
            // The game says nothing when the line went out, and names the fault when it found no such player.
            if (!game.run(command).isBlank()) return false;
        } catch (IOException e) {
            return false;
        }
        synchronized (this) {
            // The note may have changed while the command ran: the new one is still to be shown.
            if (!command.equals(command(name, text))) return false;
            seen.add(name);
            try {
                save();
            } catch (IOException e) {
                System.err.println("dashboard: the note's list of players was not written: " + e.getMessage());
            }
        }
        return true;
    }

    /** The command that shows the note to one player, or null for a name no command can take. */
    static String command(String name, String text) {
        if (!NAME.matcher(name).matches()) return null;
        List<Object> line = new ArrayList<>();
        line.add("");
        Map<String, Object> from = new LinkedHashMap<>();
        from.put("text", FROM);
        from.put("color", "gold");
        line.add(from);
        line.add(Map.of("text", text));
        return "tellraw " + name + " " + Json.write(line);
    }

    private void save() throws IOException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("text", text);
        m.put("since", since);
        m.put("seen", new ArrayList<>(seen));
        FileReplace.write(file, Json.pretty(m));
    }
}
