package cosmiocraft.dashboard;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Who was online when: each player's sessions in a span of time, for the Players page. They are read from the
 * logbook's own events, so they reach as far back as the log does and need no mod: a join opens a session and a
 * departure ends it, as does the server stopping or crashing. A stop the log does not tell of (the process was ended)
 * leaves the end unknown: the session then ends at the last event before it, the last moment the server is known to
 * have run.
 */
final class Sessions {
    private Sessions() {}

    /** A span of a player's time online; open: still going on at the span's end. */
    record Session(long from, long to, boolean open) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("from", from);
            m.put("to", to);
            if (open) m.put("open", true);
            return m;
        }
    }

    /**
     * The sessions between {@code from} and {@code now}, for each player who has one: {@code name}, {@code total} (the
     * time online in the span, in milliseconds) and {@code sessions}, oldest first. Players with the most time come
     * first. events: the logbook's, oldest first, from {@code from} on. online: who is online now and since when.
     */
    static List<Map<String, Object>> of(List<LogBook.Event> events, long from, long now, Map<String, Long> online) {
        Map<String, List<Session>> byName = new LinkedHashMap<>();
        Map<String, Long> open = new LinkedHashMap<>();
        long last = from;
        for (LogBook.Event e : events) {
            long time = Math.min(Math.max(e.time(), from), now);
            switch (e.kind()) {
                case LogBook.JOINED -> {
                    // A second join without a departure between: the earlier session ended no later than this.
                    Long before = open.put(e.player(), time);
                    if (before != null) add(byName, e.player(), before, last, false);
                }
                case LogBook.LEFT -> {
                    Long began = open.remove(e.player());
                    // A session that began before the span: the departure tells since when.
                    if (began == null) began = e.detail().get("since") instanceof Number n ? Math.max(n.longValue(), from) : from;
                    add(byName, e.player(), began, time, false);
                }
                case LogBook.STOPPED, LogBook.CRASH, LogBook.STARTED -> {
                    // Told of afterwards, at the next start: the end is the last moment known, not that start.
                    boolean late = e.kind().equals(LogBook.STARTED) || Boolean.TRUE.equals(e.detail().get("unexpected"));
                    for (Map.Entry<String, Long> s : open.entrySet()) add(byName, s.getKey(), s.getValue(), late ? last : time, false);
                    open.clear();
                }
                default -> { }
            }
            last = time;
        }
        // Who is online now is the logbook's word; a session of someone else that never ended is left out.
        for (Map.Entry<String, Long> o : online.entrySet()) add(byName, o.getKey(), Math.max(o.getValue(), from), now, true);

        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, List<Session>> p : byName.entrySet()) {
            long total = 0;
            List<Map<String, Object>> sessions = new ArrayList<>();
            for (Session s : p.getValue()) {
                total += s.to() - s.from();
                sessions.add(s.toJson());
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", p.getKey());
            m.put("total", total);
            m.put("sessions", sessions);
            out.add(m);
        }
        out.sort(Comparator.comparingLong((Map<String, Object> m) -> (Long) m.get("total")).reversed());
        return out;
    }

    private static void add(Map<String, List<Session>> byName, String name, long from, long to, boolean open) {
        if (name == null || to < from) return;
        byName.computeIfAbsent(name, n -> new ArrayList<>()).add(new Session(from, to, open));
    }
}
