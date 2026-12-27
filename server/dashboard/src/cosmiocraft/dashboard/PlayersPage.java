package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The Players page: the players with their whitelist, operator status and bans, the connection attempts by address and
 * by name, the quest book's progress, and the world's firsts and common works from the server mod's files. What the
 * page does to a player, an address or the whitelist is here too.
 */
final class PlayersPage extends DashboardPart {
    PlayersPage(Dashboard dashboard) {
        super(dashboard);
    }

    public Map<String, Object> page() {
        return page(null);
    }

    /** The Players page; language: the page's (de, pt-BR, ...), for the quest book's titles. */
    public Map<String, Object> page(String language) {
        Players.Online o = state.online();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("running", o != null);
        if (o != null) m.put("max", o.max());
        m.put("whitelist", "true".equalsIgnoreCase(properties.get("white-list", "false").strip()));
        m.put("easyAuth", players.hasEasyAuth());
        List<Map<String, Object>> list = players.all(o, log.online(), log.lastSeen());
        if (o != null) {
            Map<String, Players.Place> where = dashboard.places(o.names());
            for (Map<String, Object> p : list) {
                Players.Place place = where.get((String) p.get("name"));
                if (place != null) p.put("place", place.toJson());
            }
        }
        for (Map<String, Object> p : list) {
            // Where each player has joined from, newest first: the address view has the rest.
            Map<String, Object> seen = log.attempts().name((String) p.get("name"));
            List<String> from = new ArrayList<>();
            if (seen != null) for (Object u : Json.array(seen.get("joinedFrom"))) from.add(Json.string(Json.object(u).get("address")));
            if (!from.isEmpty()) p.put("joinedFrom", from);
        }
        m.put("players", list);
        // Who was online when, over the last week.
        long now = System.currentTimeMillis();
        long from = Math.max(now - SESSION_DAYS * 86_400_000L, history.get());
        m.put("sessionsFrom", now - SESSION_DAYS * 86_400_000L);
        m.put("sessionsTo", now);
        m.put("sessions", Sessions.of(log.eventsSince(from), from, now, log.online()));
        Map<String, Object> book = quests.summary(players.namesByUuid(), language);
        m.put("quests", book);
        m.put("board", board(list, book));
        m.put("records", records(files));
        m.put("works", works(files));
        return m;
    }

    /** The statistics the board lists, in its order, by their names in a player's entry. */
    static final List<String> BOARD = List.of("playSeconds", "metres", "mobKills", "deaths");
    /** How many players the board lists for each record. */
    static final int BOARD_PLACES = 3;

    /**
     * The board of the players' records: who has the most of each statistic the game keeps (time played, distance
     * traveled, mobs killed, deaths), and which party has completed the most quests. For each record, "record" (the
     * statistic's name, or "quests") and "top" [{name, value}]: the most first, three at most, nobody with nothing,
     * and the same amount in the order of the names. A record nobody has anything of is left out.
     */
    static List<Map<String, Object>> board(List<Map<String, Object>> players, Map<String, Object> quests) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String record : BOARD) {
            List<Map<String, Object>> entries = new ArrayList<>();
            for (Map<String, Object> p : players) {
                if (p.get(record) instanceof Number n && n.longValue() > 0) entries.add(entry(Json.string(p.get("name")), n.longValue()));
            }
            place(out, record, entries);
        }
        List<Map<String, Object>> parties = new ArrayList<>();
        if (quests != null) {
            for (Object o : Json.array(quests.get("teams"))) {
                Map<String, Object> team = Json.object(o);
                String name = Json.string(team.get("name"));
                List<Object> members = Json.array(team.get("members"));
                if ((name == null || name.isBlank()) && !members.isEmpty()) name = String.valueOf(members.get(0));
                if (team.get("done") instanceof Number n && n.longValue() > 0) parties.add(entry(name, n.longValue()));
            }
        }
        place(out, "quests", parties);
        return out;
    }

    private static Map<String, Object> entry(String name, long value) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name == null ? "" : name);
        m.put("value", value);
        return m;
    }

    private static void place(List<Map<String, Object>> board, String record, List<Map<String, Object>> entries) {
        if (entries.isEmpty()) return;
        entries.sort(Comparator.comparingLong((Map<String, Object> e) -> (Long) e.get("value")).reversed()
            .thenComparing(e -> (String) e.get("name"), String.CASE_INSENSITIVE_ORDER));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("record", record);
        m.put("top", new ArrayList<>(entries.subList(0, Math.min(entries.size(), BOARD_PLACES))));
        board.add(m);
    }

    /** The days of sessions the page shows. */
    static final int SESSION_DAYS = 7;

    /**
     * The world's firsts, from the server mod's records.json: "dimensions" [{id, name, time}] (the first player in
     * each), "advancements" [{id, title, name, time}] (the first to earn each), "chapters" [{id, title, party, time,
     * parties}] (the first party to complete each, and how many have). Null without the file.
     */
    static Map<String, Object> records(ServerFiles files) {
        Map<String, Object> r = files.worldFile("records.json");
        if (r == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        List<Map<String, Object>> dims = new ArrayList<>();
        for (Map.Entry<String, Object> e : Json.object(r.get("dimensions")).entrySet()) {
            Map<String, Object> d = Json.object(e.getValue());
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("id", e.getKey());
            x.put("name", Json.string(d.get("name")));
            x.put("time", ServerFiles.time(d.get("time")));
            dims.add(x);
        }
        List<Map<String, Object>> advancements = new ArrayList<>();
        for (Map.Entry<String, Object> e : Json.object(r.get("advancements")).entrySet()) {
            Map<String, Object> d = Json.object(e.getValue());
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("id", e.getKey());
            x.put("title", Json.string(d.get("title")));
            x.put("name", Json.string(d.get("name")));
            x.put("time", ServerFiles.time(d.get("time")));
            advancements.add(x);
        }
        Map<String, Map<String, Object>> chapters = new LinkedHashMap<>();
        for (Object o : Json.array(r.get("chapters"))) {
            Map<String, Object> c = Json.object(o);
            String id = Json.string(c.get("chapter"));
            if (id == null) continue;
            Map<String, Object> x = chapters.computeIfAbsent(id.toUpperCase(java.util.Locale.ROOT), k -> {
                Map<String, Object> y = new LinkedHashMap<>();
                y.put("id", k);
                y.put("parties", 0);
                return y;
            });
            x.put("parties", (int) x.get("parties") + 1);
            long time = ServerFiles.time(c.get("time"));
            if (Boolean.TRUE.equals(c.get("first")) || !x.containsKey("party")) {
                x.put("title", Json.string(c.get("title")));
                x.put("party", Json.string(Json.object(c.get("party")).get("name")));
                x.put("time", time);
            }
        }
        Comparator<Map<String, Object>> byTime = Comparator.comparingLong(x -> Json.number(x.get("time")));
        dims.sort(byTime);
        advancements.sort(byTime);
        List<Map<String, Object>> chapterList = new ArrayList<>(chapters.values());
        chapterList.sort(byTime);
        m.put("dimensions", dims);
        m.put("advancements", advancements);
        m.put("chapters", chapterList);
        return m;
    }

    /**
     * Common Works, the goals every player adds to: [{goal, score (from state.json, null when not known), thresholds,
     * reached: {threshold: time}}], by goal. Null when the mod has neither a score nor a threshold passed.
     */
    static List<Map<String, Object>> works(ServerFiles files) {
        ServerFiles.State s = files.state();
        Map<String, Object> scores = s == null ? Map.of() : s.object("works");
        Map<String, Object> passed = Json.object(Optional.ofNullable(files.worldFile("works.json")).orElse(Map.of()).get("goals"));
        if (scores.isEmpty() && passed.isEmpty()) return null;
        Map<String, Object> thresholds = files.thresholds();
        Map<String, Object> own = Json.object(thresholds.get("goals"));
        java.util.TreeSet<String> goals = new java.util.TreeSet<>(scores.keySet());
        goals.addAll(passed.keySet());
        List<Map<String, Object>> out = new ArrayList<>();
        for (String goal : goals) {
            Map<String, Object> g = new LinkedHashMap<>();
            g.put("goal", goal);
            g.put("score", scores.get(goal) instanceof Number n ? n.longValue() : null);
            g.put("thresholds", own.containsKey(goal) ? own.get(goal) : thresholds.get("shared"));
            Map<String, Object> reached = new LinkedHashMap<>();
            for (Map.Entry<String, Object> e : Json.object(Json.object(passed.get(goal)).get("reached")).entrySet()) {
                long time = ServerFiles.time(e.getValue());
                if (time > 0) reached.put(e.getKey(), time);
            }
            g.put("reached", reached);
            out.add(g);
        }
        return out;
    }

    /**
     * The game's bans (see {@link Players#bans}), and whether bans can be changed now: running (the game answers on
     * its console) and updating (the server's updater is at work, when they wait).
     */
    public Map<String, Object> bans() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("running", running());
        m.put("updating", update.running());
        m.putAll(players.bans());
        return m;
    }

    /**
     * Connection attempts as the log shows them (see {@link Attempts}): one address (address=...), one player name
     * (name=...), both, or the most recently seen of each (neither). Every answer has "attempts", the attempts that
     * match, newest first. Each name and attempt carries "account", the name's profile on this server ("microsoft",
     * "none" for offline, "unknown"; null without one), and each address "banned", whether the game bans it now.
     */
    public Map<String, Object> attempts(String address, String name) {
        Attempts a = log.attempts();
        Map<String, Object> m = new LinkedHashMap<>();
        if (address != null) m.put("address", a.address(address));
        if (name != null) m.put("name", a.name(name));
        if (address == null && name == null) {
            m.putAll(a.toJson(500));
        } else {
            List<Map<String, Object>> list = new ArrayList<>();
            for (Attempts.Attempt t : a.list(name, address, 1000)) list.add(t.toJson());
            m.put("attempts", list);
        }
        Map<String, String> accounts = players.accountsByName();
        java.util.Set<String> banned = players.bannedAddressSet();
        for (Object o : listOf(m.get("names"), m.get("name"))) accountOf(o, accounts);
        for (Object o : listOf(m.get("attempts"), null)) accountOf(o, accounts);
        for (Object o : listOf(m.get("addresses"), m.get("address"))) {
            if (o instanceof Map<?, ?> x) Json.object(x).put("banned", banned.contains((String) x.get("address")));
        }
        return m;
    }

    private static List<Object> listOf(Object list, Object one) {
        List<Object> out = new ArrayList<>(Json.array(list));
        if (one != null) out.add(one);
        return out;
    }

    private static void accountOf(Object o, Map<String, String> accounts) {
        if (o instanceof Map<?, ?> x && x.get("name") instanceof String n) {
            Json.object(x).put("account", accounts.get(n.toLowerCase(java.util.Locale.ROOT)));
        }
    }

    public Players.Done addPlayer(String name, boolean hasAccount, String from) throws RequestError {
        Players.Done done = players.add(name, hasAccount, running());
        notes.note(name, hasAccount ? "added" : "addedOffline", "Added " + name + " to the whitelist"
            + (hasAccount ? "" : " as an offline player"), from(from));
        log.addKnownNames(List.of(name));
        return done;
    }

    public Players.Done removePlayer(String name, String from) throws RequestError {
        Players.Done done = players.remove(name, running());
        notes.note(name, "removed", "Removed " + name + " from the whitelist", from(from));
        return done;
    }

    public Players.Done act(String name, String action, String reason, String address, String from)
        throws RequestError {
        Players.Done done = players.act(name, action, reason, address, running());
        Map<String, Object> d = from(from);
        if ("approve".equals(action)) d.put("address", address);
        String why = action.equals("kick") || action.equals("ban") ? because(reason, d) : "";
        switch (action) {
            case "op" -> notes.note(name, "op", "Made " + name + " an operator", d);
            case "deop" -> notes.note(name, "deop", "Removed operator status from " + name, d);
            case "kick" -> notes.note(name, "kick", "Kicked " + name + why, d);
            case "ban" -> notes.note(name, "ban", "Banned " + name + why, d);
            case "pardon" -> notes.note(name, "pardon", "Unbanned " + name, d);
            case "reset-password" -> notes.note(name, "passwordCleared", "Cleared the password of " + name, d);
            case "approve" -> notes.note(name, "approve", "Approved the held login of " + name, d);
            default -> { }
        }
        state.forget();
        return done;
    }

    /**
     * Bans (action "ban", with an optional reason) or unbans ("pardon") an address, and records it. Waits, like
     * starts and backups, while the server's updater is at work.
     */
    public Players.Done address(String address, String action, String reason, String from) throws RequestError {
        update.refuse();
        Players.Done done = players.address(address, action, reason, running());
        Map<String, Object> d = from(from);
        d.put("address", address);
        if (action.equals("ban")) notes.note(null, "banIp", "Banned the address " + address + because(reason, d), d);
        else notes.note(null, "pardonIp", "Unbanned the address " + address, d);
        state.forget();
        return done;
    }

    /** Keeps the reason given for a kick or a ban with its event; returns it as the event's text ends with it. */
    static String because(String reason, Map<String, Object> detail) {
        String why = reason == null ? "" : Rcon.cleanCommand(reason);
        if (why.isEmpty()) return "";
        detail.put("reason", why);
        return ": " + why;
    }

    /** Turns the whitelist on or off: through the game while it runs, else in server.properties, where it keeps it. */
    public void setWhitelist(boolean on, String from) throws RequestError {
        update.refuse();
        try {
            if (running()) rcon.run("whitelist " + (on ? "on" : "off"));
            else if (state.gameUp()) throw new RequestError("server.starting", "The server is starting or stopping.");
            else properties.set(Map.of("white-list", String.valueOf(on)));
        } catch (Problem e) {
            throw RequestError.of(e);
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing server.properties failed: " + e.getMessage(),
                "file", "server.properties", "detail", String.valueOf(e.getMessage()));
        }
        properties.forget();
        notes.note(null, on ? "whitelistOn" : "whitelistOff", "Turned the whitelist " + (on ? "on" : "off"), from(from));
    }
}
