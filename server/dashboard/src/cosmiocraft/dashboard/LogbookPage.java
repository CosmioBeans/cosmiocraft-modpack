package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The Logbook page and the frame around every page: the server's name and state, who is playing and where, what needs
 * looking at (and dismissing an item of it), and the events, newest first.
 */
final class LogbookPage extends DashboardPart {
    LogbookPage(Dashboard dashboard) {
        super(dashboard);
    }

    /** What a page needs before anyone has signed in: the server's name, and how to set a password when none is. */
    public Map<String, Object> session(boolean loggedIn) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("loggedIn", loggedIn);
        m.put("hasPassword", auth.hasPassword());
        m.put("name", dashboard.serverName());
        if (!auth.hasPassword()) {
            m.put("passwordCommand", config.dashboardCommand("password"));
            m.put("asRoot", !config.service.isEmpty());
        }
        return m;
    }

    /** What the frame around every page shows: the server's name and state, and how many things need looking at. */
    public Map<String, Object> sidebar() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", dashboard.serverName());
        Map<String, Object> st = serverJson();
        m.put("server", st);
        m.put("needs", needs(st).size());
        return m;
    }

    /** What needs looking at, without what has been dismissed. */
    private List<Map<String, Object>> needs(Map<String, Object> serverJson) {
        return dismissed.filter(attention.items(serverJson));
    }

    /** Takes an item off the logbook's list until something newer happens. */
    public void dismiss(String key) throws IOException, RequestError {
        dismissed.dismiss(key, needs(serverJson()));
    }

    public Map<String, Object> overview() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", dashboard.serverName());
        Map<String, Object> st = serverJson();
        m.put("server", st);
        Players.Online o = state.online();
        Map<String, Object> playing = new LinkedHashMap<>();
        if (o != null) {
            playing.put("count", o.count());
            playing.put("max", o.max());
            Map<String, Long> since = log.online();
            List<Map<String, Object>> list = new ArrayList<>();
            Map<String, Players.Place> where = dashboard.places(o.names());
            for (String name : o.names()) {
                Map<String, Object> p = new LinkedHashMap<>();
                p.put("name", name);
                Long s = since.get(name);
                if (s != null) p.put("since", s);
                Players.Place place = where.get(name);
                if (place != null) p.put("place", place.toJson());
                list.add(p);
            }
            playing.put("list", list);
        }
        m.put("playing", playing);
        // The world's day and time, while the server runs and the server mod says them.
        ServerFiles.State modState = o == null ? null : files.state();
        m.put("world", modState != null && modState.fresh(System.currentTimeMillis()) ? modState.worldClock() : Map.of());
        m.put("needs", needs(st));
        m.put("easyAuth", players.hasEasyAuth());
        m.put("events", json(log.newest(400)));
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("newest", backups.newestWorldBackup());
        b.put("next", backups.nextDue(System.currentTimeMillis()));
        b.put("busy", backups.busy());
        m.put("backups", b);
        return m;
    }

    /**
     * The server's state ({@link ServerState#toJson}) with the planned restart and the maintenance flag ("plan", see
     * {@link RestartPlan#toJson}), and "mod": whether CosmioCraft server tools has written its files.
     */
    private Map<String, Object> serverJson() {
        Map<String, Object> st = state.toJson();
        st.put("plan", plan.toJson());
        st.put("mod", files.present());
        return st;
    }

    private List<Map<String, Object>> json(List<LogBook.Event> events) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (LogBook.Event e : events) out.add(eventJson(e));
        return out;
    }

    /** An event for the pages; a lag entry with the dimension that took most of the tick time then, when known. */
    Map<String, Object> eventJson(LogBook.Event e) {
        Map<String, Object> m = e.toJson();
        if (e.kind().equals(LogBook.LAG)) {
            String where = metrics.costliestAround(e.time());
            if (where != null) {
                Map<String, Object> d = new LinkedHashMap<>(e.detail());
                d.put("dimension", where);
                m.put("detail", d);
            }
        }
        return m;
    }

    /**
     * Older events, a page at a time, for the logbook's "earlier" link: those before the event beforeSeq, the oldest
     * the page shows (beforeTime, its time, when the dashboard no longer keeps it).
     */
    public Map<String, Object> events(long beforeTime, long beforeSeq) {
        return events(beforeTime, beforeSeq, null, null, null, null, true);
    }

    /**
     * The same for a search: the events of a view that hold a text ({@link EventFilter}), read through everything the
     * logbook holds. Both 0: the newest of them. kinds and actions: those whose wording on the page holds the text.
     * chat: whether chat lines are among them.
     */
    public Map<String, Object> events(long beforeTime, long beforeSeq, String view, String text,
                                      Collection<String> kinds, Collection<String> actions, boolean chat) {
        return Map.of("events",
            json(log.eventsBefore(beforeTime, beforeSeq, 400, EventFilter.of(view, text, kinds, actions, chat))));
    }
}
