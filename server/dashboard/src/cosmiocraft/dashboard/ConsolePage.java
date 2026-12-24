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

    /**
     * Whether a console command that failed this way is recorded all the same: one that was sent and got no answer
     * may have run (a stop that ends the game before it answers). One that never left (the server is stopped, RCON is
     * off) is not recorded: the logbook says what was done.
     */
    static boolean mayHaveRun(IOException e) {
        return e instanceof Problem p && p.code().equals("rcon.unknown");
    }
}
