package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Files;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Everything the pages show and do, put together from the parts. The web side ({@link Web}) only turns requests into
 * calls here and the answers into JSON. Each page has a part of its own (a {@link DashboardPart}: {@link LogbookPage},
 * {@link PlayersPage}, {@link ConsolePage}, {@link HealthPage}, {@link WorldPage}, {@link ServerPage}); a new page adds
 * one. This class makes the things the parts work on, runs the timed tasks, and keeps what the parts share: whether the
 * game runs, where its players are, and the turns of a start, stop or restart and a world backup.
 */
public final class Dashboard {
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
    final DiskHistory disk;
    final Control control;
    final Pack pack;
    final Auth auth;
    final UpdateLock update;
    final PackUpdate packUpdate;
    final CrashReports crashes;
    final ServerState state;
    final Attention attention;
    final Dismissed dismissed;
    final HistoryStart history;
    final JoinNote joinNote;
    final Dimensions dimensions;
    final Tracking tracking = new Tracking();
    final ServerList serverList;
    final GameSettings settings;
    final Tls tls;
    final ServerFiles files;
    final ModLog modLog;
    final RestartPlan plan;
    final Requests requests;

    final LogbookPage logbookPage;
    final PlayersPage playersPage;
    final ConsolePage consolePage;
    final HealthPage healthPage;
    final WorldPage worldPage;
    final ServerPage serverPage;

    private final ScheduledExecutorService timers = Executors.newScheduledThreadPool(3, Thread.ofPlatform().daemon().factory());

    private final Map<String, Players.Place> places = new HashMap<>();
    private volatile long placesAt;
    /** Held while a start, stop or restart or a world backup checks that the other isn't running and claims its turn. */
    final Object actions = new Object();
    /** How long after a join the note for players who join is sent. */
    private static final int JOIN_NOTE_SECONDS = 5;
    private volatile long extraSampleAt;
    private volatile List<String> backupNames = List.of();
    private volatile long backupNamesAt;
    /** The pack's release when the dashboard started: see {@link #releaseChanged}. */
    private volatile String releaseAtStart;

    /**
     * Makes every part of the dashboard for one server folder, in the order the parts need one another, and hands
     * each the parts it works with. The pages' parts come last. Nothing runs yet: {@link #start()} does that.
     */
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
        this.disk = new DiskHistory(config.data);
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
        this.joinNote = new JoinNote(config.data, rcon::run);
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
        // The pages' parts, once everything they work on is made.
        this.logbookPage = new LogbookPage(this);
        this.playersPage = new PlayersPage(this);
        this.consolePage = new ConsolePage(this);
        this.healthPage = new HealthPage(this);
        this.worldPage = new WorldPage(this);
        this.serverPage = new ServerPage(this);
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
        timers.scheduleWithFixedDelay(safely(healthPage::sample), 5, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(healthPage::noteDisk), 15, 3600, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(worldPage::scheduledBackup), 90, 60, TimeUnit.SECONDS);
        timers.scheduleWithFixedDelay(safely(this::noteNextBackup), 20, 30, TimeUnit.SECONDS);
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
        // The note for players who join, a few seconds after the join: the game then shows chat to the player.
        log.listen(o -> {
            if (o instanceof LogBook.Event e && e.kind().equals(LogBook.JOINED) && !joinNote.text().isEmpty()) {
                String name = e.player();
                timers.schedule(safely(() -> joinNote.joined(name)), JOIN_NOTE_SECONDS, TimeUnit.SECONDS);
            }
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

    /** A backup was made or deleted: the next heartbeat lists the names again. */
    void backupsChanged() {
        backupNamesAt = 0;
    }

    /** A run of the server mod that went quiet without a stop, while the game is gone: it ended then. */
    private void runEnded() {
        if (modLog.runQuiet(System.currentTimeMillis()) && !state.gameUp()) modLog.endRun();
    }

    private void sampleSoon() {
        long now = System.currentTimeMillis();
        if (now - extraSampleAt < 30_000) return;
        extraSampleAt = now;
        timers.schedule(safely(healthPage::sample), 2, TimeUnit.SECONDS);
    }

    /**
     * A timed task that never ends its own schedule: the timer drops a task for good once a run of it throws, and an
     * Error (a class missing after a half-replaced jar, memory used up for a moment) would do that as a
     * RuntimeException would.
     */
    /** Keeps the next scheduled backup's time in control.json, where the mod reads it for the players' pause menu. */
    private void noteNextBackup() {
        try {
            files.noteBackupAt(backups.nextAhead(System.currentTimeMillis()));
        } catch (IOException e) {
            System.err.println("dashboard: the next backup's time was not written: " + e);
        }
    }

    private static Runnable safely(Runnable r) {
        return () -> {
            try {
                r.run();
            } catch (Throwable e) {
                System.err.println("dashboard: " + e);
            }
        };
    }

    // ---- what the parts share -----------------------------------------------------------------------------------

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

    /** Where the players online are, by name. */
    synchronized Map<String, Players.Place> places(List<String> names) {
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

    // ---- starting and stopping ----------------------------------------------------------------------------------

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
}
