package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Whether the game runs, and who is playing: asked of the game's console at most every few seconds. While the console
 * is busy with a slow command, the last answer stands rather than every page waiting for it.
 */
public final class ServerState {
    private static final long FRESH_MS = 3000;
    /** How long a question about who is online waits for a command that is running before it takes the last answer. */
    private static final long WAIT_MS = 250;

    private final Rcon rcon;
    private final ServerProperties properties;
    private final Machine machine;
    private final Control control;
    private final LogBook log;
    private final UpdateLock update;

    private volatile Players.Online online;
    private volatile boolean reachable;
    private volatile boolean answered;
    private volatile long askedAt;
    /** When the game last answered, or didn't: {@link #askedAt} without {@link #forget}. */
    private volatile long heardAt;

    public ServerState(Rcon rcon, ServerProperties properties, Machine machine, Control control, LogBook log,
                       UpdateLock update) {
        this.rcon = rcon;
        this.properties = properties;
        this.machine = machine;
        this.control = control;
        this.log = log;
        this.update = update;
        // The pages read who is playing again right after a join or a departure: the answer from before it is old.
        log.listen(o -> {
            if (o instanceof LogBook.Event e && (e.kind().equals(LogBook.JOINED) || e.kind().equals(LogBook.LEFT))) forget();
        });
    }

    /** Who is playing; null when the game doesn't answer. */
    public Players.Online online() {
        if (rcon.isQuiet()) {
            // Stopping: the game isn't asked until it has exited (see Rcon), or has started again since.
            Long started = log.startedAt();
            if (started != null && started > rcon.quietSince() || !machine.serverUp() && !rcon.listening()) rcon.speak();
            online = null;
            reachable = false;
            askedAt = 0;
            return null;
        }
        // What the game said before a stop doesn't count after it, however short the stop was.
        if (heardAt <= rcon.quietSince()) {
            online = null;
            reachable = false;
            askedAt = 0;
        }
        if (System.currentTimeMillis() - askedAt < FRESH_MS) return online;
        try {
            String answer = answered ? rcon.runIfFree("list", WAIT_MS) : rcon.run("list");
            if (answer == null) return online;
            online = Players.parseOnline(answer);
            reachable = true;
        } catch (IOException e) {
            online = null;
            reachable = false;
        }
        answered = true;
        askedAt = System.currentTimeMillis();
        heardAt = askedAt;
        return online;
    }

    /** Whether the game answers on its console. */
    public boolean running() {
        online();
        return reachable;
    }

    /** Asks the game again next time: something has just changed who is online. */
    public void forget() {
        askedAt = 0;
    }

    /** Whether the game is still there at all: its process, or its console. For waiting until it has exited. */
    public boolean gameUp() {
        if (machine.serverUp()) return true;
        if (rcon.isQuiet()) return rcon.listening();
        forget();
        return running();
    }

    /**
     * The server's state for the pages: state (running, starting, stopping, stopped, failed), rcon (whether it's set
     * up), serviceState, gaveUp (the service restarted a failing server several times and no longer does), since
     * (when this run started), stoppedAt and unexpected (how the last run ended), updating (the updater is at work),
     * and control (a start, stop or restart under way).
     */
    public Map<String, Object> toJson() {
        Map<String, Object> m = new LinkedHashMap<>();
        Players.Online o = online();
        String service = control.serviceState();
        boolean process = o == null && machine.serverUp();
        String state;
        if (o != null) state = "running";
        else if (process && service == null) state = rcon.isQuiet() ? "stopping" : "starting";
        else if ("activating".equals(service)) state = "starting";
        else if ("deactivating".equals(service)) state = "stopping";
        else if (process && "active".equals(service)) state = rcon.isQuiet() ? "stopping" : "starting";
        else if ("failed".equals(service)) state = "failed";
        else state = control.justStarted() ? "starting" : "stopped";
        m.put("state", state);
        m.put("rcon", Rcon.loginFrom(properties.get()) != null);
        if (service != null) m.put("serviceState", service);
        if (control.gaveUp(service)) m.put("gaveUp", true);
        Long started = log.startedAt();
        if (o != null && started != null) m.put("since", started);
        if (!state.equals("running")) {
            for (LogBook.Event e : log.newest(200)) {
                if (e.kind().equals(LogBook.STOPPED)) {
                    m.put("stoppedAt", e.time());
                    // Without saying so (killed, or the machine stopped), or after a crash (the server mod's run-stop).
                    m.put("unexpected", e.detail().containsKey("unexpected")
                        || Boolean.FALSE.equals(e.detail().get("clean")));
                    break;
                }
                if (e.kind().equals(LogBook.STARTED)) break;
            }
        }
        m.put("updating", update.running());
        m.put("control", control.status());
        return m;
    }
}
