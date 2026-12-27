package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The Server page: the pack and its updates, the server-list line, the game's settings, the planned restart, and the
 * dashboard's certificate, history start, password and sessions.
 */
final class ServerPage extends DashboardPart {
    ServerPage(Dashboard dashboard) {
        super(dashboard);
    }

    /**
     * The Server page: the pack and its updates, the server-list line, the game's settings, the certificate, the history
     * start, the sessions, and the planned restart with the maintenance flag.
     */
    public Map<String, Object> page(String token) {
        Map<String, Object> m = new LinkedHashMap<>();
        Map<String, Object> listing = serverList.toJson();
        Map<String, Object> release = pack.release();
        String name = Json.string(release.get("name"));
        listing.put("packName", name == null || name.isEmpty() ? "CosmioCraft" : name);
        String version = Json.string(release.get("version"));
        if (version != null && !version.isEmpty()) listing.put("version", version);
        String standard = serverList.defaultMotd(release);
        if (standard != null) listing.put("defaultMotd", standard);
        m.put("listing", listing);
        Map<String, Object> versions = pack.status(true);
        versions.put("command", config.updateCommand());
        m.put("pack", versions);
        m.put("update", packUpdate.toJson());
        m.put("certificate", tls.status());
        Map<String, Object> h = new LinkedHashMap<>();
        long start = history.get();
        if (start > 0) h.put("start", start);
        m.put("history", h);
        m.put("sessions", auth.list(token));
        Map<String, Object> password = new LinkedHashMap<>();
        password.put("min", Auth.MIN_LENGTH);
        long changed = auth.passwordSet();
        if (changed > 0) password.put("changed", changed);
        m.put("password", password);
        // The planned restart ({@link RestartPlan}), with what the page needs to offer one.
        Map<String, Object> restart = plan.toJson();
        restart.put("canRestart", control.canStart());
        restart.put("warnSeconds", config.warnSeconds);
        restart.put("mod", files.present());
        m.put("restart", restart);
        m.put("running", running());
        m.put("settings", settings.list(!state.gameUp(), log.startedAt()));
        // The note for players who join, which goes out over RCON.
        Map<String, Object> note = dashboard.joinNote.toJson();
        note.put("rcon", Rcon.loginFrom(properties.get()) != null);
        m.put("joinNote", note);
        return m;
    }

    /** Starts a check of the newest release against this server, or the update to it ({@link PackUpdate}). */
    public void packUpdate(String kind, String from) throws RequestError {
        packUpdate.start(kind, from);
    }

    /** Asks GitHub for the newest release now: the page's Check Again. It changes nothing on the server. */
    public void checkRelease() {
        pack.checkNow();
    }

    /** Changes a setting of server.properties; says whether the running game uses it already. */
    public Map<String, Object> setSetting(String key, String value, String from) throws RequestError {
        update.refuse();
        boolean running = running();
        // The game writes the whole file while it starts.
        if (!running && state.gameUp()) throw new RequestError("server.starting", "The server is starting or stopping.");
        GameSettings.Change change = settings.set(key, value, running, rcon::run);
        if (change == null) return Map.of("done", true, "applied", true);
        Map<String, Object> d = from(from);
        d.put("setting", change.key());
        d.put("value", change.after());
        d.put("before", change.before());
        notes.note(null, "setting", "Setting " + change.key() + " set to " + change.after() + " (was " + change.before() + ")", d);
        return Map.of("done", true, "applied", change.applied());
    }

    public void setMotd(String motd, String from) throws RequestError {
        update.refuse();
        // The game writes the whole file while it starts.
        if (!running() && state.gameUp()) throw new RequestError("server.starting", "The server is starting or stopping.");
        String before = serverList.motd();
        serverList.setMotd(motd);
        // Read again by the game, the message outlasts the commands that write the file from memory.
        if (running()) GameSettings.reload(rcon::run);
        Map<String, Object> d = from(from);
        d.put("before", before);
        d.put("after", serverList.motd());
        notes.note(null, "motd", "Server list message changed", d);
    }

    /** Sets the note for players who join ({@link JoinNote}); an empty text takes it away. */
    public void setJoinNote(String text, String from) throws RequestError {
        String before = dashboard.joinNote.text();
        try {
            dashboard.joinNote.set(text);
        } catch (IOException e) {
            throw RequestError.of(e);
        }
        String after = dashboard.joinNote.text();
        if (after.equals(before)) return;
        Map<String, Object> d = from(from);
        if (!before.isEmpty()) d.put("before", before);
        if (!after.isEmpty()) d.put("after", after);
        if (after.isEmpty()) notes.note(null, "joinNoteCleared", "Note for players who join removed", d);
        else notes.note(null, "joinNote", "Note for players who join set", d);
    }

    public void setIcon(byte[] png, String from) throws RequestError {
        serverList.setIcon(png);
        notes.note(null, "icon", "Server list icon replaced", from(from));
    }

    /** Sets the history start (0: none) for every history the pages show. Nothing is deleted. */
    public void setHistoryStart(long time, String from) throws RequestError {
        try {
            history.set(time);
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing the history start failed: " + e.getMessage(),
                "file", "history-start", "detail", String.valueOf(e.getMessage()));
        }
        log.historyStart(time);
        metrics.historyStart(time);
        Map<String, Object> d = from(from);
        if (time > 0) d.put("start", time);
        if (time > 0) notes.note(null, "historyStart", "History start set", d);
        else notes.note(null, "historyCleared", "History start cleared", d);
    }

    public void endSession(String id, String token, String from) throws RequestError {
        auth.end(id, token);
        notes.note(null, "sessionEnded", "Signed-in session ended", from(from));
    }

    public int endOtherSessions(String token, String from) {
        int ended = auth.endOthers(token);
        Map<String, Object> d = from(from);
        d.put("count", ended);
        notes.note(null, "sessionsEnded", "Other signed-in sessions ended (" + ended + ")", d);
        return ended;
    }

    /**
     * Changes the dashboard's password from the page. A wrong current password is recorded as a wrong sign-in from
     * that address is, and counts toward the same wait.
     */
    public Auth.Change changePassword(String current, String next, String token, String from)
            throws IOException, RequestError {
        Auth.Change change = auth.change(from, current == null ? null : current.toCharArray(),
            next == null ? null : next.toCharArray(), token);
        Map<String, Object> d = from(from);
        switch (change.signIn().outcome()) {
            case OK -> {
                d.put("count", change.ended());
                notes.note(null, "passwordChanged", "Dashboard password changed from " + from, d);
            }
            case LOCKED ->
                notes.note(null, "lockout", "Sign-in locked for " + from + " after repeated wrong passwords", d);
            case WRONG -> notes.note(null, "signInFailed", "Wrong password from " + from, d);
            default -> { }
        }
        return change;
    }
}
