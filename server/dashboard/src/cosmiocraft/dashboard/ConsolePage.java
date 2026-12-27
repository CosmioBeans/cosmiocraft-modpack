package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The Console page: the game's log lines as they arrive, and the commands typed on the page. */
final class ConsolePage extends DashboardPart {
    ConsolePage(Dashboard dashboard) {
        super(dashboard);
    }

    /**
     * The console's lines after the line {@code after} of this run of the dashboard. run: the run the page's lines are
     * from; a page from an earlier run gets the newest lines again, as line numbers start again with each run.
     */
    public Map<String, Object> page(long after, long run) {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean sameRun = run == log.run();
        List<Map<String, Object>> lines = new ArrayList<>();
        for (LogBook.Line l : log.linesAfter(sameRun ? after : 0, 1500)) lines.add(l.toJson());
        m.put("run", log.run());
        m.put("lines", lines);
        m.put("running", running());
        m.put("rcon", Rcon.loginFrom(properties.get()) != null);
        m.put("setupCommand", config.dashboardCommand("setup"));
        m.put("players", log.knownNames());
        return m;
    }

    /** The game's log files, for the Console page's chooser: the one written now, then the earlier ones. */
    public Map<String, Object> logFiles() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (LogFiles.LogFile file : logs().list()) out.add(file.toJson());
        return Map.of("logs", out);
    }

    LogFiles logs() {
        return new LogFiles(config.server);
    }

    /** Runs a command typed on the Console page, and records it. */
    public String command(String command, String from) throws IOException {
        String clean = Rcon.cleanCommand(command);
        Map<String, Object> d = from(from);
        d.put("command", clean);
        try {
            String answer = rcon.run(clean);
            notes.note(null, "console", "Console command: " + clean, d);
            return answer;
        } catch (IOException e) {
            if (mayHaveRun(e)) notes.note(null, "console", "Console command: " + clean, d);
            throw e;
        } finally {
            state.forget();
        }
    }

    /** The longest text choices are asked for: the command line takes no more. */
    static final int MOST_TYPED = 1400;
    /** How long a command that is running is waited for before the page is told to ask again, in milliseconds. */
    private static final long CHOICES_WAIT_MS = 300;

    /**
     * What the game offers for a command as far as it is typed: the choices at its end, the hint for what follows
     * and the fault that keeps the text from being a command. The server mod answers ({@code /cosmiocraft choices}),
     * from the game's own commands, so every mod's are in it. Asking runs nothing and is not recorded.
     *
     * <p>{@code state} says what the answer is: {@code ok} with the choices; {@code busy} where the game could not be
     * asked just now (another command is running, the server is stopping), so the page keeps what it shows; and
     * {@code none} where the server's mod has no such command, so the page stops asking.
     */
    public Map<String, Object> choices(String typed) {
        String command = choicesCommand(typed);
        if (command == null) return Map.of("state", "ok", "start", 0, "end", 0, "total", 0, "choices", List.of(),
            "hints", List.of());
        String answer;
        try {
            answer = rcon.runIfFree(command, CHOICES_WAIT_MS);
        } catch (IOException e) {
            return Map.of("state", "busy");
        }
        if (answer == null) return Map.of("state", "busy");
        Map<String, Object> read = choicesAnswer(answer);
        return read == null ? Map.of("state", "none") : read;
    }

    /**
     * The command that asks for the choices of a typed text, or null for a text no command line holds. The text keeps
     * the spaces at its end, which decide what is offered: a mark ends it, since a command loses them on its way.
     */
    static String choicesCommand(String typed) {
        if (typed == null || typed.length() > MOST_TYPED) return null;
        StringBuilder text = new StringBuilder(typed.length());
        for (int i = 0; i < typed.length(); i++) {
            char c = typed.charAt(i);
            text.append(Character.isISOControl(c) ? ' ' : c);
        }
        return CHOICES + text + CHOICES_END;
    }

    static final String CHOICES = "cosmiocraft choices ";
    static final char CHOICES_END = '|';
    private static final long CHOICES_FORMAT = 1;

    /** The server mod's answer as the page gets it, or null for an answer that is not one of its. */
    static Map<String, Object> choicesAnswer(String answer) {
        Object parsed;
        try {
            parsed = Json.parse(answer.strip());
        } catch (RuntimeException e) {
            return null;
        }
        if (!(parsed instanceof Map<?, ?> raw) || !(raw.get("format") instanceof Number format)
            || format.longValue() != CHOICES_FORMAT) {
            return null;
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("state", "ok");
        for (String key : List.of("start", "end", "total")) {
            m.put(key, raw.get(key) instanceof Number n ? n.longValue() : 0L);
        }
        List<Object> choices = new ArrayList<>();
        if (raw.get("choices") instanceof List<?> list) {
            for (Object choice : list) {
                if (!(choice instanceof List<?> parts) || parts.isEmpty() || !(parts.get(0) instanceof String text)) {
                    continue;
                }
                List<String> one = new ArrayList<>();
                one.add(text);
                if (parts.size() > 1 && parts.get(1) instanceof String note) one.add(note);
                choices.add(one);
            }
        }
        m.put("choices", choices);
        List<String> hints = new ArrayList<>();
        if (raw.get("hints") instanceof List<?> list) {
            for (Object hint : list) if (hint instanceof String text) hints.add(text);
        }
        m.put("hints", hints);
        if (raw.get("fault") instanceof String fault) m.put("fault", fault);
        return m;
    }

    /**
     * Whether a console command that failed this way is recorded all the same: one that was sent and got no answer
     * may have run (a stop that ends the game before it answers). One that never left (the server is stopped, RCON is
     * off) is not recorded: the logbook says what was done.
     */
    static boolean mayHaveRun(IOException e) {
        return e instanceof Problem p && p.code().equals("rcon.unknown");
    }
}
