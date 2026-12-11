package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Everything the pages show and do, put together from the parts. The web side ({@link Web}) only turns requests into
 * calls here and the answers into JSON. Each page's answer is one method here; a new page adds one.
 */
public final class Dashboard {
    private static final long DAY = 24L * 3_600_000;

    final Config config;
    final ZoneId zone = ZoneId.systemDefault();
    final ServerProperties properties;
    final Rcon rcon;
    final LogBook log;
    final ActionNotes notes;
    final Players players;
    final Quests quests;
    final Backups backups;
    final Machine machine;
    final Metrics metrics;
    final Control control;
    final Pack pack;
    final Auth auth;
    final UpdateLock update;
    final CrashReports crashes;
    final ServerState state;
    final Attention attention;
    private final ScheduledExecutorService timers = Executors.newScheduledThreadPool(3, Thread.ofPlatform().daemon().factory());

    private final Map<String, Players.Place> places = new HashMap<>();
    private volatile long placesAt;
    private volatile List<Metrics.Tick> ticks = List.of();
    private volatile long ticksAt;
    private volatile long lastScheduledTry;

    public Dashboard(Config config) throws IOException {
        this.config = config;
        Files.createDirectories(config.data);
        this.properties = new ServerProperties(config.server);
        this.rcon = new Rcon(() -> Rcon.loginFrom(properties.get()));
        this.log = new LogBook(config.server, zone);
        this.notes = new ActionNotes(config.data, log);
        this.players = new Players(config.server, properties::world, rcon);
        this.quests = new Quests(config.server, properties::world);
        this.backups = new Backups(config, zone, properties::worldName);
        this.machine = new Machine(config.server);
        this.metrics = new Metrics(config.data);
        this.update = new UpdateLock(config.server);
        this.control = new Control(config, rcon::run, notes, update, this::gameUp);
        this.pack = new Pack(config.server);
        this.auth = new Auth(config.data);
        this.crashes = new CrashReports(config.server);
        this.state = new ServerState(rcon, properties, machine, control, log, update);
        this.attention = new Attention(config, log, players, crashes, machine, backups, pack);
    }

    private boolean gameUp() {
        return state.gameUp();
    }

    public void start() {
        log.addKnownNames(players.knownNames());
        log.loadHistory();
        notes.load();
        timers.scheduleWithFixedDelay(safely(log::poll), 0, 500, TimeUnit.MILLISECONDS);
        timers.scheduleWithFixedDelay(safely(this::sample), 5, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(this::scheduledBackup), 90, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(() -> log.addKnownNames(players.knownNames())), 60, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(() -> pack.status(true)), 20, 3600, TimeUnit.SECONDS);
    }

    private Runnable safely(Runnable r) {
        return () -> {
            try {
                r.run();
            } catch (RuntimeException e) {
                System.err.println("dashboard: " + e);
            }
        };
    }

    /** The server's name: the first line of its message in the server list, or the pack's name. */
    String serverName() {
        String motd = properties.motd().strip();
        int nl = motd.indexOf('\n');
        if (nl >= 0) motd = motd.substring(0, nl).strip();
        if (motd.isEmpty() || motd.equals("A Minecraft Server")) {
            String pack = Json.string(this.pack.release().get("name"));
            return pack == null ? "Minecraft server" : pack;
        }
        return motd;
    }

    boolean running() {
        return state.running();
    }

    // ---- what the pages ask for ---------------------------------------------------------------------------------

    /** What a page needs before anyone has signed in: the server's name, and how to set a password when none is. */
    public Map<String, Object> session(boolean loggedIn) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("loggedIn", loggedIn);
        m.put("hasPassword", auth.hasPassword());
        m.put("name", serverName());
        if (!auth.hasPassword()) {
            m.put("passwordCommand", config.dashboardCommand("password"));
            m.put("asRoot", !config.service.isEmpty());
        }
        return m;
    }

    /** What the frame around every page shows: the server's name and state, and how many things need looking at. */
    public Map<String, Object> sidebar() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", serverName());
        Map<String, Object> st = state.toJson();
        m.put("server", st);
        m.put("needs", attention.items(st).size());
        return m;
    }

    public Map<String, Object> overview() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", serverName());
        Map<String, Object> st = state.toJson();
        m.put("server", st);
        Players.Online o = state.online();
        Map<String, Object> playing = new LinkedHashMap<>();
        if (o != null) {
            playing.put("count", o.count());
            playing.put("max", o.max());
            Map<String, Long> since = log.online();
            List<Map<String, Object>> list = new ArrayList<>();
            Map<String, Players.Place> where = places(o.names());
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
        m.put("needs", attention.items(st));
        m.put("events", json(log.newest(400)));
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("newest", backups.newestWorldBackup());
        b.put("next", backups.nextDue(System.currentTimeMillis()));
        b.put("busy", backups.busy());
        m.put("backups", b);
        return m;
    }

    private static List<Map<String, Object>> json(List<LogBook.Event> events) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (LogBook.Event e : events) out.add(e.toJson());
        return out;
    }

    private synchronized Map<String, Players.Place> places(List<String> names) {
        if (System.currentTimeMillis() - placesAt > 10_000) {
            places.clear();
            for (String n : names) {
                Players.Place p = players.livePlace(n);
                if (p != null) places.put(n, p);
            }
            placesAt = System.currentTimeMillis();
        }
        return new HashMap<>(places);
    }

    /**
     * Older events, a page at a time, for the logbook's "earlier" link: those before the event beforeSeq, the oldest
     * the page shows (beforeTime, its time, when the dashboard no longer keeps it).
     */
    public Map<String, Object> events(long beforeTime, long beforeSeq) {
        return Map.of("events", json(log.eventsBefore(beforeTime, beforeSeq, 400)));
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

    /**
     * The game's bans (see {@link Players#bans}), and whether bans can be changed now: running (the game answers on
     * its console) and updating (the server's updater is at work, when they wait).
     */
    public Map<String, Object> bansPage() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("running", running());
        m.put("updating", update.running());
        m.putAll(players.bans());
        return m;
    }

    public Map<String, Object> playersPage() {
        return playersPage(null);
    }

    /** The Players page; language: the page's (de, pt-BR, ...), for the quest book's titles. */
    public Map<String, Object> playersPage(String language) {
        Players.Online o = state.online();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("running", o != null);
        if (o != null) m.put("max", o.max());
        m.put("whitelist", "true".equalsIgnoreCase(properties.get("white-list", "false").strip()));
        m.put("easyAuth", players.hasEasyAuth());
        List<Map<String, Object>> list = players.all(o, log.online(), log.lastSeen());
        if (o != null) {
            Map<String, Players.Place> where = places(o.names());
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
        m.put("quests", quests.summary(players.namesByUuid(), language));
        return m;
    }

    /**
     * The console's lines after the line {@code after} of this run of the dashboard. run: the run the page's lines are
     * from; a page from an earlier run gets the newest lines again, as line numbers start again with each run.
     */
    public Map<String, Object> consolePage(long after, long run) {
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

    public Map<String, Object> backupsPage() {
        Map<String, Object> m = new LinkedHashMap<>();
        List<Map<String, Object>> list = new ArrayList<>();
        for (Backups.Backup b : backups.list()) list.add(b.toJson());
        m.put("backups", list);
        m.put("every", config.backupEveryHours);
        m.put("keep", config.keepWorldBackups);
        m.put("next", backups.nextDue(System.currentTimeMillis()));
        m.put("busy", backups.busy());
        m.put("updating", update.running());
        m.put("error", backups.lastError() == null ? null : backups.lastError().toJson());
        m.put("worldFolder", shown(config.worldBackups));
        m.put("updateFolder", shown(config.updateBackups));
        m.put("worldName", properties.worldName());
        m.put("service", config.service.isEmpty() ? null : config.service);
        m.put("windows", Machine.WINDOWS);
        return m;
    }

    /** A folder as the pages show it: from the server folder when it's inside it, else in full. */
    private String shown(Path folder) {
        Path a = folder.toAbsolutePath().normalize();
        Path s = config.server.toAbsolutePath().normalize();
        return a.startsWith(s) && !a.equals(s) ? s.relativize(a).toString() : a.toString();
    }

    public Map<String, Object> healthPage(boolean fresh) {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean running = running();
        m.put("running", running);
        if (running && (fresh || System.currentTimeMillis() - ticksAt > 15_000)) {
            try {
                ticks = Metrics.parseTps(rcon.run("neoforge tps"));
            } catch (IOException e) {
                ticks = List.of();
            }
            ticksAt = System.currentTimeMillis();
        }
        List<Map<String, Object>> t = new ArrayList<>();
        if (running) {
            for (Metrics.Tick k : ticks) {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("where", k.where());
                x.put("tps", k.tps());
                x.put("mspt", k.mspt());
                t.add(x);
            }
        }
        m.put("ticks", t);
        List<Map<String, Object>> history = new ArrayList<>();
        for (Metrics.Sample s : metrics.since(System.currentTimeMillis() - DAY)) history.add(Metrics.json(s));
        m.put("history", history);
        List<Map<String, Object>> lag = new ArrayList<>();
        for (LogBook.Event e : log.eventsSince(System.currentTimeMillis() - DAY)) {
            if (e.kind().equals(LogBook.LAG)) lag.add(e.toJson());
        }
        m.put("lag", lag);
        m.put("machine", machine.snapshot());
        m.put("crashes", crashes.list());
        m.put("problems", problems());
        Map<String, Object> p = pack.status(true);
        p.put("command", config.updateCommand());
        m.put("pack", p);
        return m;
    }

    /** Warnings and errors in the current log, by where they came from, most first. */
    List<Map<String, Object>> problems() {
        Map<String, Map<String, Object>> by = new LinkedHashMap<>();
        for (LogBook.Line l : log.linesAfter(0, 4000)) {
            if (!l.level().equals("WARN") && !l.level().equals("ERROR")) continue;
            Map<String, Object> p = by.computeIfAbsent(l.source(), k -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("source", k);
                x.put("warnings", 0);
                x.put("errors", 0);
                return x;
            });
            String key = l.level().equals("ERROR") ? "errors" : "warnings";
            p.put(key, (int) p.get(key) + 1);
            String text = l.text();
            int nl = text.indexOf('\n');
            p.put("last", nl >= 0 ? text.substring(0, nl) : text);
            p.put("time", l.time());
        }
        List<Map<String, Object>> out = new ArrayList<>(by.values());
        out.sort(Comparator.comparingInt((Map<String, Object> x) -> -((int) x.get("errors") * 10 + (int) x.get("warnings"))));
        return out.size() > 12 ? out.subList(0, 12) : out;
    }

    public String crashReport(String name) {
        return crashes.text(name);
    }

    // ---- doing things -------------------------------------------------------------------------------------------
    // Each is recorded in actions.tsv with the address it came from (from), so the logbook shows who did what.

    private static Map<String, Object> from(String address) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (address != null) m.put("from", address);
        return m;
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

    public Players.Done act(String name, String action, String reason, String from) throws RequestError {
        Players.Done done = players.act(name, action, reason, running());
        Map<String, Object> d = from(from);
        switch (action) {
            case "op" -> notes.note(name, "op", "Made " + name + " an operator", d);
            case "deop" -> notes.note(name, "deop", "Removed operator status from " + name, d);
            case "kick" -> notes.note(name, "kick", "Kicked " + name, d);
            case "ban" -> notes.note(name, "ban", "Banned " + name, d);
            case "pardon" -> notes.note(name, "pardon", "Unbanned " + name, d);
            case "reset-password" -> notes.note(name, "passwordCleared", "Cleared the password of " + name, d);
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
        if (action.equals("ban")) notes.note(null, "banIp", "Banned the address " + address, d);
        else notes.note(null, "pardonIp", "Unbanned the address " + address, d);
        state.forget();
        return done;
    }

    /** Runs a command typed on the Console page, and records it. */
    public String command(String command, String from) throws IOException {
        String clean = Rcon.cleanCommand(command);
        Map<String, Object> d = from(from);
        d.put("command", clean);
        notes.note(null, "console", "Console command: " + clean, d);
        try {
            return rcon.run(clean);
        } finally {
            state.forget();
        }
    }

    public void control(String action, Control.Notices notices, String from) throws RequestError {
        control.begin(action, running(), notices, from);
    }

    public boolean cancel(String from) {
        return control.cancel(from);
    }

    /** Starts a world backup in the background. A second click while one runs is refused, not recorded as a failure. */
    public void backupNow(String from) throws RequestError {
        update.refuse();
        if (!backups.claim()) throw new RequestError("backup.busy", "A backup is already in progress.");
        boolean running = running();
        Thread.ofVirtual().name("backup").start(() -> {
            Map<String, Object> d = from(from);
            try {
                Backups.Backup b = backups.makeClaimed(rcon::run, running);
                d.put("file", b.name());
                notes.note(null, "backup", "World backup " + b.name(), d);
            } catch (IOException e) {
                d.put("problem", Problem.of(e).toJson());
                notes.note(null, "backupFailed", "World backup failed: " + e.getMessage(), d);
            }
        });
    }

    private void scheduledBackup() {
        if (config.backupEveryHours == 0 || backups.busy() || update.running()) return;
        Long due = backups.nextDue(System.currentTimeMillis());
        if (due == null || due > System.currentTimeMillis()) return;
        // An unchanged world isn't backed up again: only while the server runs.
        if (!running()) return;
        // After a failure, wait a quarter of an hour before trying again.
        if (backups.lastError() != null && System.currentTimeMillis() - lastScheduledTry < 15 * 60_000) return;
        if (!backups.claim()) return;
        lastScheduledTry = System.currentTimeMillis();
        try {
            Backups.Backup b = backups.makeClaimed(rcon::run, true);
            notes.note(null, "backup", "World backup " + b.name(), Map.of("file", b.name(), "scheduled", true));
        } catch (IOException e) {
            notes.note(null, "backupFailed", "Scheduled world backup failed: " + e.getMessage(),
                Map.of("problem", Problem.of(e).toJson(), "scheduled", true));
        }
    }

    private void sample() {
        Players.Online o = state.online();
        if (o == null) return;
        double tps = -1;
        double mspt = -1;
        try {
            for (Metrics.Tick t : Metrics.parseTps(rcon.run("neoforge tps"))) {
                if (t.where().equalsIgnoreCase("Overall")) {
                    tps = t.tps();
                    mspt = t.mspt();
                }
            }
        } catch (IOException ignored) {
            // not known this minute
        }
        long memory = -1;
        double cpu = -1;
        Optional<ProcessHandle> process = machine.serverProcess();
        if (process.isPresent()) {
            long rss = machine.serverMemory(process.get().pid());
            if (rss > 0) memory = rss;
            cpu = machine.serverCpu(process.get().pid());
        }
        metrics.add(new Metrics.Sample(System.currentTimeMillis(), o.count(), tps, mspt, memory, cpu));
    }
}
