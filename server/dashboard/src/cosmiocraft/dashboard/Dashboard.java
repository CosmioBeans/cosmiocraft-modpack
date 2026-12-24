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
    private static final long HOUR = 3_600_000;
    private static final long DAY = 24 * HOUR;

    final Config config;
    final ZoneId zone = ZoneId.systemDefault();
    final ServerProperties properties;
    final Rcon rcon;
    final LogBook log;
    final ActionNotes notes;
    final Players players;
    final Quests quests;
    final Backups backups;
    final WorldLabels labels;
    final World world;
    final Machine machine;
    final Metrics metrics;
    final Control control;
    final Pack pack;
    final Auth auth;
    final UpdateLock update;
    final PackUpdate packUpdate;
    final CrashReports crashes;
    final ServerState state;
    final Attention attention;
    private final Dismissed dismissed;
    final HistoryStart history;
    final Dimensions dimensions;
    final Tracking tracking = new Tracking();
    final ServerList serverList;
    final GameSettings settings;
    final Tls tls;
    final ServerFiles files;
    final ModLog modLog;
    final RestartPlan plan;
    final Requests requests;
    private final ScheduledExecutorService timers = Executors.newScheduledThreadPool(3, Thread.ofPlatform().daemon().factory());

    private final Map<String, Players.Place> places = new HashMap<>();
    private volatile long placesAt;
    private volatile List<Metrics.Tick> ticks = List.of();
    private volatile long ticksAt;
    private volatile long lastScheduledTry;
    /** Held while a start, stop or restart or a world backup checks that the other isn't running and claims its turn. */
    private final Object actions = new Object();
    private volatile long extraSampleAt;
    private volatile List<String> backupNames = List.of();
    private volatile long backupNamesAt;
    /** The pack's release when the dashboard started: see {@link #releaseChanged}. */
    private volatile String releaseAtStart;

    public Dashboard(Config config) throws IOException {
        this.config = config;
        Files.createDirectories(config.data);
        this.properties = new ServerProperties(config.server);
        this.rcon = new Rcon(() -> Rcon.loginFrom(properties.get()));
        this.log = new LogBook(config.server, zone);
        this.notes = new ActionNotes(config.data, log);
        this.players = new Players(config.server, properties::world, rcon);
        this.quests = new Quests(config.server, properties::world);
        this.labels = new WorldLabels(config.data);
        this.backups = new Backups(config, zone, properties::worldName, labels);
        this.machine = new Machine(config.server);
        this.metrics = new Metrics(config.data);
        this.update = new UpdateLock(config.server);
        this.files = new ServerFiles(config.server, properties::world);
        this.control = new Control(config, rcon.console(), notes, update, this::gameUp, new Control.Warnings() {
            @Override
            public void set(ServerFiles.Warning warning) throws IOException {
                files.updateControl(c -> c.withWarning(warning));
            }

            @Override
            public boolean shownByMod() {
                return modCountsDown();
            }
        });
        this.pack = new Pack(config.server);
        this.auth = new Auth(config.data);
        this.crashes = new CrashReports(config.server);
        this.state = new ServerState(rcon, properties, machine, control, log, update);
        this.modLog = new ModLog(files.folder(), log, zone);
        this.attention = new Attention(config, log, players, crashes, machine, backups, pack, files);
        this.dismissed = new Dismissed(config.data);
        this.history = new HistoryStart(config.data);
        this.dimensions = new Dimensions(config.server);
        this.serverList = new ServerList(config, properties);
        this.settings = new GameSettings(config.server, properties);
        this.tls = new Tls(config.data);
        log.historyStart(history.get());
        metrics.historyStart(history.get());
        tls.onIssue(reason -> notes.note(null, "certificate", "Dashboard certificate issued (" + reason + ")",
            Map.of("reason", reason)));
        WorldJobs jobs = new WorldJobs(config.server, config.data, backups, labels, notes, new WorldJobs.Server() {
            @Override
            public boolean up() {
                return state.gameUp();
            }

            @Override
            public Integer online() {
                state.forget();
                Players.Online o = state.online();
                return o == null ? null : o.count();
            }

            @Override
            public boolean canStart() {
                return control.canStart();
            }

            @Override
            public void stop(String from) throws IOException, InterruptedException, RequestError {
                control.stopForWorld(from);
                state.forget();
            }

            @Override
            public void start(String from) throws IOException, RequestError {
                control.startForWorld(from);
                state.forget();
            }

            @Override
            public String run(String command) throws IOException {
                return rcon.run(command);
            }

            @Override
            public Long startedAt() {
                return log.startedAt();
            }
        }, properties::worldName);
        this.world = new World(config, properties, backups, labels, jobs, new Pregen(config.server), notes, update, files);
        this.requests = new Requests(config.server, config.data, new Commands(this));
        this.plan = new RestartPlan(files, notes, config.warnSeconds, new RestartPlan.Server() {
            @Override
            public boolean running() {
                return Dashboard.this.running();
            }

            @Override
            public boolean canRestart() {
                return control.canStart();
            }

            @Override
            public Long startedAt() {
                return log.startedAt();
            }

            @Override
            public void restart(Control.Notices notices) throws RequestError {
                world.jobs().refuseControl();
                synchronized (actions) {
                    refuseWhileBackingUp();
                    control.beginPlanned(Dashboard.this.running(), notices);
                }
            }

            @Override
            public boolean busy() {
                return control.busy();
            }

            @Override
            public boolean backingUp() {
                return backups.busy();
            }

            @Override
            public String outcome() {
                return control.outcome();
            }
        });
        this.packUpdate = new PackUpdate(config, pack, update, notes, new PackUpdate.Server() {
            @Override
            public void refuseBusy() throws RequestError {
                if (control.busy()) throw new RequestError("control.busy", "A start, stop or restart is already in progress.");
                if (backups.busy()) throw new RequestError("backup.busy", "A backup is already in progress.");
                world.jobs().refuseControl();
            }

            @Override
            public boolean running() {
                return Dashboard.this.running();
            }

            @Override
            public String serviceState() {
                return control.serviceState();
            }
        });
        attention.updatesHere(packUpdate::can);
        update.alsoWhile(packUpdate::busy);
    }

    private boolean gameUp() {
        return state.gameUp();
    }

    /**
     * Whether CosmioCraft server tools runs and counts down before a stop or restart itself (0.2.0 and later), so the
     * dashboard's own chat warning would only say the same thing twice, in one language.
     */
    private boolean modCountsDown() {
        Map<String, Object> mod = files.status(modLog.lastHeartbeat(), System.currentTimeMillis());
        Object status = mod.get("status");
        String version = Json.string(mod.get("mod"));
        return ("fresh".equals(status) || "paused".equals(status)) && version != null && !Pack.older(version, "0.2.0");
    }

    public void start() {
        log.addKnownNames(players.knownNames());
        log.loadHistory();
        notes.load();
        modLog.loadHistory();
        plan.load(System.currentTimeMillis());
        world.start(log);
        timers.scheduleWithFixedDelay(safely(log::poll), 0, 500, TimeUnit.MILLISECONDS);
        timers.scheduleWithFixedDelay(safely(modLog::poll), 1, 2, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(() -> plan.tick(System.currentTimeMillis())), 5, 5, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(this::runEnded), 30, 30, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(this::sample), 5, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(this::scheduledBackup), 90, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(() -> log.addKnownNames(players.knownNames())), 60, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(() -> pack.status(true)), 20, 3600, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(tls::check), 10, 10, TimeUnit.MINUTES);
        releaseAtStart = Json.string(pack.release().get("version"));
        timers.scheduleWithFixedDelay(safely(this::releaseChanged), 60, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(this::heartbeat), 0, 5, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(requests::poll), 2, 1, TimeUnit.SECONDS);
        Runtime.getRuntime().addShutdownHook(new Thread(requests::stopped));
        // A lag line is followed by a sample soon after, whose tick times cover the ticks it was about.
        log.listen(o -> {
            if (o instanceof LogBook.Event e && e.kind().equals(LogBook.LAG)) sampleSoon();
        });
    }

    /**
     * A release of the pack that went in while the dashboard ran (an update at the server's start) brings its own
     * dashboard: this one ends with {@link Main#NEW_RELEASE}, and dashboard.sh, dashboard.bat or the system service
     * starts the new release's. It waits until the update is done and nothing here is under way.
     */
    private void releaseChanged() {
        if (releaseAtStart == null || update.running() || packUpdate.busy() || control.busy() || backups.busy()
            || world.jobs().busy()) {
            return;
        }
        String now = Json.string(pack.release().get("version"));
        if (now == null || now.equals(releaseAtStart)) return;
        System.out.println("The pack's release changed from " + releaseAtStart + " to " + now + ": the dashboard restarts with it.");
        System.exit(Main.NEW_RELEASE);
    }

    /**
     * running.json for the server tools mod: the backups' names, for completing /cosmiocraft keep and restore. Listing
     * the backups sizes each update backup's folder, so the names are listed again only once a minute.
     */
    private void heartbeat() {
        long now = System.currentTimeMillis();
        if (now - backupNamesAt >= 60_000) {
            List<String> names = new ArrayList<>();
            for (Backups.Backup b : backups.list()) {
                names.add(b.name());
                if (names.size() == 50) break;
            }
            backupNames = List.copyOf(names);
            backupNamesAt = now;
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("backups", backupNames);
        m.put("warnSeconds", config.warnSeconds);
        requests.heartbeat(m);
    }

    /** A run of the server mod that went quiet without a stop, while the game is gone: it ended then. */
    private void runEnded() {
        if (modLog.runQuiet(System.currentTimeMillis()) && !state.gameUp()) modLog.endRun();
    }

    private void sampleSoon() {
        long now = System.currentTimeMillis();
        if (now - extraSampleAt < 30_000) return;
        extraSampleAt = now;
        timers.schedule(safely(this::sample), 2, TimeUnit.SECONDS);
    }

    /**
     * A timed task that never ends its own schedule: the timer drops a task for good once a run of it throws, and an
     * Error (a class missing after a half-replaced jar, memory used up for a moment) would do that as a
     * RuntimeException would.
     */
    private static Runnable safely(Runnable r) {
        return () -> {
            try {
                r.run();
            } catch (Throwable e) {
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
        m.put("name", serverName());
        Map<String, Object> st = serverJson();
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
    private Map<String, Object> eventJson(LogBook.Event e) {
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

    private synchronized Map<String, Players.Place> places(List<String> names) {
        // The server mod's state.json has every player's place from the last ten seconds: no console commands.
        ServerFiles.State s = files.state();
        if (s != null && s.fresh(System.currentTimeMillis())) return placesFrom(s);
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

    static Map<String, Players.Place> placesFrom(ServerFiles.State s) {
        Map<String, Players.Place> out = new HashMap<>();
        for (Object o : s.list("players")) {
            Map<String, Object> p = Json.object(o);
            String name = Json.string(p.get("name"));
            String dimension = Json.string(p.get("dimension"));
            if (name == null || dimension == null || !(p.get("x") instanceof Number x) || !(p.get("y") instanceof Number y)
                || !(p.get("z") instanceof Number z)) {
                continue;
            }
            out.put(name, new Players.Place(dimension, Math.round(x.doubleValue()), Math.round(y.doubleValue()),
                Math.round(z.doubleValue())));
        }
        return out;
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
        m.put("records", records(files));
        m.put("works", works(files));
        return m;
    }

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
     * Common works, the goals every player adds to: [{goal, score (from state.json, null when not known), thresholds,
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

    /**
     * The World page: the world and its facts, the backups, the job under way, the game rules and pregeneration; with
     * the server's state and the backup settings.
     */
    public Map<String, Object> worldPage() {
        boolean running = running();
        Map<String, Object> m = world.page(running);
        m.put("running", running);
        Players.Online o = state.online();
        m.put("online", o == null ? null : o.count());
        m.put("updating", update.running());
        m.put("busy", backups.busy());
        m.put("canStart", control.canStart());
        Map<String, Object> schedule = new LinkedHashMap<>();
        schedule.put("every", config.backupEveryHours);
        schedule.put("keep", config.keepWorldBackups);
        schedule.put("next", backups.nextDue(System.currentTimeMillis()));
        m.put("schedule", schedule);
        m.put("error", backups.lastError() == null ? null : backups.lastError().toJson());
        Map<String, Object> folders = new LinkedHashMap<>();
        folders.put("world", shown(config.worldBackups));
        folders.put("update", shown(config.updateBackups));
        m.put("folders", folders);
        return m;
    }

    /** A folder as the pages show it: from the server folder when it's inside it, else in full. */
    private String shown(Path folder) {
        Path a = folder.toAbsolutePath().normalize();
        Path s = config.server.toAbsolutePath().normalize();
        return a.startsWith(s) && !a.equals(s) ? s.relativize(a).toString() : a.toString();
    }

    /**
     * The Health page: the tick time overall and in each dimension now (read again when fresh, or when the last
     * reading is older than 15 seconds), each dimension's worst sample in the last hour, the last day of one series
     * (series: a dimension's key; null: overall), lag, the machine, tracking, crash reports and warnings.
     * Every history in it starts at the history start at the earliest, and "from" times say where each one begins.
     *
     * <p>With a fresh state.json from the server mod, the tick times come from it instead of the console, and each
     * dimension also has its chunks, entities, block entities, players and whether it lags ("source": "mod"; "rcon"
     * otherwise). "mod" says how the mod's files stand ({@link ServerFiles#status}).
     */
    public Map<String, Object> healthPage(boolean fresh, String series) {
        long now = System.currentTimeMillis();
        long start = history.get();
        Map<String, Object> m = new LinkedHashMap<>();
        boolean running = running();
        m.put("running", running);
        m.put("mod", files.status(modLog.lastHeartbeat(), now));
        ServerFiles.State modState = files.state();
        boolean fromMod = running && modState != null && modState.fresh(now);
        Map<String, Map<String, Object>> modDims = new HashMap<>();
        List<Metrics.Tick> current = List.of();
        if (fromMod) {
            current = ticksFrom(modState);
            m.put("at", modState.time());
            m.put("source", "mod");
            for (Object o : modState.list("dimensions")) {
                Map<String, Object> d = Json.object(o);
                if (d.get("id") instanceof String id) modDims.put(id, d);
            }
        } else if (running) {
            m.put("source", "rcon");
            if (fresh || now - ticksAt > 15_000) {
                try {
                    ticks = Metrics.parseTps(rcon.run("neoforge tps"));
                } catch (IOException e) {
                    ticks = List.of();
                }
                ticksAt = System.currentTimeMillis();
            }
            current = ticks;
            if (!current.isEmpty()) m.put("at", ticksAt);
        }
        Metrics.Tick all = Metrics.overall(current);
        if (all != null) {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("tps", all.tps());
            o.put("mspt", all.mspt());
            m.put("overall", o);
        }

        // One row per dimension: those in the reading now, then those only in the last hour's samples.
        long hourFrom = Math.max(now - HOUR, Math.max(start, metrics.recordedFrom(true)));
        Map<String, Double> worst = metrics.worst(now - HOUR);
        Map<String, Map<String, Object>> rows = new LinkedHashMap<>();
        for (Metrics.Tick t : current) {
            if (t == all) continue;
            String key = dimensions.key(t.where());
            if (rows.containsKey(key)) continue;
            Map<String, Object> r = row(key, t.where());
            r.put("mspt", t.mspt());
            r.put("tps", t.tps());
            Map<String, Object> d = modDims.get(t.where());
            if (d != null) {
                for (String f : List.of("worstMs", "chunks", "entities", "blockEntities", "players", "lagging")) {
                    if (d.get(f) != null) r.put(f, d.get(f));
                }
            }
            rows.put(key, r);
        }
        for (String key : worst.keySet()) rows.computeIfAbsent(key, k -> row(k, k));
        for (Map.Entry<String, Map<String, Object>> e : rows.entrySet()) {
            Double w = worst.get(e.getKey());
            if (w != null) e.getValue().put("worst", w);
        }
        List<Map<String, Object>> dims = new ArrayList<>(rows.values());
        dims.sort(Comparator.comparingDouble((Map<String, Object> r) -> -number(r.get("mspt")))
            .thenComparingDouble(r -> -number(r.get("worst"))));
        m.put("dimensions", dims);
        m.put("hourFrom", hourFrom);
        double worstAll = -1;
        for (Metrics.Sample s : metrics.since(now - HOUR)) worstAll = Math.max(worstAll, s.mspt());
        if (worstAll >= 0) m.put("worstOverall", worstAll);

        // The chart: the last day of the series, overall or one dimension's.
        String key = series == null || series.isBlank() ? null : series;
        m.put("series", key);
        m.put("chartFrom", Math.max(now - DAY, Math.max(start, metrics.recordedFrom(key != null))));
        List<Map<String, Object>> points = new ArrayList<>();
        for (Metrics.Sample s : metrics.since(now - DAY)) {
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("time", s.time());
            p.put("players", s.players());
            p.put("mspt", key == null ? s.mspt() : s.dim(key));
            points.add(p);
        }
        m.put("history", points);

        List<Map<String, Object>> lag = new ArrayList<>();
        List<Map<String, Object>> lagging = new ArrayList<>();
        for (LogBook.Event e : log.eventsSince(now - DAY)) {
            if (e.kind().equals(LogBook.LAG)) lag.add(eventJson(e));
            if (e.kind().equals(LogBook.LAGGING)) lagging.add(e.toJson());
        }
        m.put("lag", lag);
        // The server mod's lag by dimension: when each lag began, how long it lasted, its worst tick.
        m.put("lagging", lagging);
        // The joins the server mod timed: how long each one held the server.
        List<Map<String, Object>> joins = new ArrayList<>();
        for (ModLog.JoinTime j : modLog.joinTimes(Math.max(now - DAY, start))) joins.add(j.toJson());
        m.put("joins", joins);

        Map<String, Object> machineNow = machine.snapshot();
        Metrics.Sample last = metrics.latest();
        if (running && last != null && last.cpu() >= 0 && now - last.time() < 5 * 60_000) machineNow.put("serverCpu", last.cpu());
        m.put("machine", machineNow);
        m.put("tracking", tracking.toJson());
        List<Map<String, Object>> crashList = new ArrayList<>();
        for (Map<String, Object> c : crashes.list()) if (Json.number(c.get("time")) >= start) crashList.add(c);
        m.put("crashes", crashList);
        m.put("problems", problems());
        return m;
    }

    /** The tick times in a state.json, as "neoforge tps" would give them: each dimension by its id, then "Overall". */
    static List<Metrics.Tick> ticksFrom(ServerFiles.State s) {
        List<Metrics.Tick> out = new ArrayList<>();
        for (Object o : s.list("dimensions")) {
            Map<String, Object> d = Json.object(o);
            if (d.get("id") instanceof String id && d.get("meanMs") instanceof Number ms) {
                out.add(new Metrics.Tick(id, tps(ms.doubleValue()), ms.doubleValue()));
            }
        }
        if (s.object("tick").get("meanMs") instanceof Number ms) {
            out.add(new Metrics.Tick("Overall", tps(ms.doubleValue()), ms.doubleValue()));
        }
        return out;
    }

    /** Ticks per second at a mean tick time: twenty at most, as the game runs no faster. */
    private static double tps(double mspt) {
        return mspt <= 0 ? 20 : Math.min(20, 1000 / mspt);
    }

    private Map<String, Object> row(String key, String name) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("key", key);
        String id = dimensions.id(name);
        if (id == null && Dimensions.ID.matcher(key).matches()) id = key;
        if (id != null) r.put("id", id);
        r.put("name", name);
        return r;
    }

    private static double number(Object o) {
        return o instanceof Number n ? n.doubleValue() : -1;
    }

    /** Starts a short NeoForge tracking run of entities and block entities, and records it. */
    public void track(String from) throws RequestError {
        if (!running()) throw new RequestError("server.stopped", "The server is not running.");
        tracking.begin(rcon::run, null);
        notes.note(null, "tracking", "Entity tracking run of " + Tracking.SECONDS + " s", from(from));
    }

    /** Warnings and errors in the current log (from the history start on), by where they came from, most first. */
    List<Map<String, Object>> problems() {
        Map<String, Map<String, Object>> by = new LinkedHashMap<>();
        long start = history.get();
        for (LogBook.Line l : log.linesAfter(0, 4000)) {
            if (!l.level().equals("WARN") && !l.level().equals("ERROR")) continue;
            if (l.time() < start) continue;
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

    /** Keeps the reason given for a kick or a ban with its event; returns it as the event's text ends with it. */
    static String because(String reason, Map<String, Object> detail) {
        String why = reason == null ? "" : Rcon.cleanCommand(reason);
        if (why.isEmpty()) return "";
        detail.put("reason", why);
        return ": " + why;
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

    public void control(String action, Control.Notices notices, String from) throws RequestError {
        world.jobs().refuseControl();
        synchronized (actions) {
            refuseWhileBackingUp();
            boolean running = running();
            // Started moments ago, or up without its console yet: a second start would run beside it.
            if (action.equals("start") && !running && (control.justStarted() || state.gameUp())) {
                throw new RequestError("server.starting", "The server is starting or stopping.");
            }
            control.begin(action, running, notices, from);
        }
    }

    /**
     * A start, stop or restart and a world backup don't run together: a backup reads the world while the game saves
     * it, and a stop or a new start would change the region files under it, leaving a backup that looks complete but
     * isn't. {@link #actions} makes the check and the claim one step.
     */
    private void refuseWhileBackingUp() throws RequestError {
        if (backups.busy()) {
            throw new RequestError("control.backup", "A world backup is in progress: start, stop and restart wait until it ends.");
        }
    }

    private void refuseWhileControlling() throws RequestError {
        if (control.busy()) {
            throw new RequestError("backup.control", "A start, stop or restart is in progress: the backup waits until it ends.");
        }
    }

    public boolean cancel(String from) {
        return control.cancel(from);
    }

    /** Plans a restart for a time (ms); see {@link RestartPlan}. */
    public void planRestart(long at, Control.Notices notices, String from) throws RequestError {
        world.jobs().refuseControl();
        plan.plan(at, notices, from);
    }

    public boolean unplanRestart(String from) throws RequestError {
        return plan.cancel(from);
    }

    public void maintenance(boolean on, String from) throws RequestError {
        plan.maintenance(on, from);
    }

    /** Starts a world backup in the background. A second click while one runs is refused, not recorded as a failure. */
    public void backupNow(String from) throws RequestError {
        backupNow(from, (b, problem) -> {});
    }

    /** What a backup started by {@link #backupNow(String, BackupDone)} came to: the backup, or the problem. */
    public interface BackupDone {
        void done(Backups.Backup backup, Problem problem);
    }

    public void backupNow(String from, BackupDone then) throws RequestError {
        update.refuse();
        // Between stopped and running the game writes its files without taking commands.
        boolean running = running();
        if (!running && state.gameUp()) throw new RequestError("server.starting", "The server is starting or stopping.");
        synchronized (actions) {
            refuseWhileControlling();
            if (!backups.claim()) throw new RequestError("backup.busy", "A backup is already in progress.");
        }
        Thread.ofVirtual().name("backup").start(() -> {
            Map<String, Object> d = from(from);
            try {
                Backups.Backup b = backups.makeClaimed(rcon::run, running);
                d.put("file", b.name());
                notes.note(null, "backup", "World backup " + b.name(), d);
                backupNamesAt = 0; // the new backup completes in /cosmiocraft at the next heartbeat
                then.done(b, null);
            } catch (IOException | RuntimeException e) {
                Problem p = Problem.of(e instanceof IOException io ? io : new IOException(e.toString(), e));
                d.put("problem", p.toJson());
                notes.note(null, "backupFailed", "World backup failed: " + p.getMessage(), d);
                then.done(null, p);
            }
        });
    }

    /**
     * What the World page asks for: action keep (name, keep), delete (kind, name), schedule (every, keep), rule (name,
     * value), restore (kind, name, confirm, settings), new (seed, levelName, rules, keepSpawn), retry (seed), keepNew,
     * pregen (what, dimension, radius).
     */
    public Map<String, Object> worldAction(Map<String, Object> b, String from) throws RequestError {
        String action = Json.string(b.get("action"));
        WorldJobs.Job job;
        switch (action == null ? "" : action) {
            case "keep" -> {
                world.keep(Json.string(b.get("name")), Boolean.TRUE.equals(b.get("keep")), from);
                return Map.of("done", true);
            }
            case "delete" -> {
                world.delete(Json.string(b.get("kind")), Json.string(b.get("name")), from);
                backupNamesAt = 0;
                return Map.of("done", true);
            }
            case "schedule" -> {
                world.backupSettings(b.get("every") instanceof Number n ? n.longValue() : -1,
                    b.get("keep") instanceof Number n ? n.longValue() : -1, from);
                return Map.of("done", true);
            }
            case "rule" -> {
                Object value = b.get("value");
                world.setRule(Json.string(b.get("name")), value == null ? null : String.valueOf(value), rcon::run, running(), from);
                return Map.of("done", true);
            }
            case "restore" -> job = world.restore(Json.string(b.get("kind")), Json.string(b.get("name")),
                Json.string(b.get("confirm")), Boolean.TRUE.equals(b.get("settings")), from);
            case "new" -> {
                Map<String, String> rules = new LinkedHashMap<>();
                for (Map.Entry<String, Object> e : Json.object(b.get("rules")).entrySet()) {
                    rules.put(e.getKey(), e.getValue() == null ? null : String.valueOf(e.getValue()));
                }
                job = world.newWorld(Json.string(b.get("seed")), Json.string(b.get("levelName")), rules,
                    Boolean.TRUE.equals(b.get("keepSpawn")), from);
            }
            case "retry" -> job = world.retry(Json.string(b.get("seed")), from);
            case "keepNew" -> {
                world.keepNew(from);
                return Map.of("done", true);
            }
            case "pregen" -> {
                long radius = b.get("radius") instanceof Number n ? n.longValue() : 0;
                String answer = world.pregen(Json.string(b.get("what")), Json.string(b.get("dimension")),
                    (int) Math.max(0, Math.min(radius, Integer.MAX_VALUE)), rcon::run, running(), from);
                return Map.of("answer", answer);
            }
            default -> throw new RequestError("request.incomplete", "Unknown World page action.");
        }
        state.forget();
        return job.toJson();
    }

    private void scheduledBackup() {
        if (config.backupEveryHours == 0 || backups.busy() || update.running()) return;
        Long due = backups.nextDue(System.currentTimeMillis());
        if (due == null || due > System.currentTimeMillis()) return;
        // An unchanged world isn't backed up again: only while the server runs.
        if (!running()) return;
        // After a failure, wait a quarter of an hour before trying again.
        if (backups.lastError() != null && System.currentTimeMillis() - lastScheduledTry < 15 * 60_000) return;
        synchronized (actions) {
            // A stop or restart under way (or its warning) comes first; the backup runs at a later tick.
            if (control.busy() || !backups.claim()) return;
        }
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
        List<Metrics.Tick> read = List.of();
        ServerFiles.State modState = files.state();
        if (modState != null && modState.fresh(System.currentTimeMillis())) {
            read = ticksFrom(modState);
        } else {
            try {
                read = Metrics.parseTps(rcon.run("neoforge tps"));
                ticks = read;
                ticksAt = System.currentTimeMillis();
            } catch (IOException ignored) {
                // not known this minute
            }
        }
        long memory = -1;
        double cpu = -1;
        Optional<ProcessHandle> process = machine.serverProcess();
        if (process.isPresent()) {
            long rss = machine.serverMemory(process.get().pid());
            if (rss > 0) memory = rss;
            cpu = machine.serverCpu(process.get().pid());
        }
        metrics.add(Metrics.sample(System.currentTimeMillis(), o.count(), read, dimensions::key, memory, cpu));
    }

    // ---- the Server page ----------------------------------------------------------------------------------------

    /**
     * The Server page: the pack and its updates, the server-list line, the game's settings, the certificate, the history
     * start, the sessions, and the planned restart with the maintenance flag.
     */
    public Map<String, Object> serverPage(String token) {
        Map<String, Object> m = new LinkedHashMap<>();
        Map<String, Object> listing = serverList.toJson();
        Map<String, Object> release = pack.release();
        String name = Json.string(release.get("name"));
        listing.put("packName", name == null || name.isEmpty() ? "CosmioCraft" : name);
        String version = Json.string(release.get("version"));
        if (version != null && !version.isEmpty()) listing.put("version", version);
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
        return m;
    }

    /** Starts a check of the newest release against this server, or the update to it ({@link PackUpdate}). */
    public void packUpdate(String kind, String from) throws RequestError {
        packUpdate.start(kind, from);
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
