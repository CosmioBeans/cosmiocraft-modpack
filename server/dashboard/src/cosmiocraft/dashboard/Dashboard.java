package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Properties;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Everything the pages show and do, put together from the parts. The web side ({@link Web}) only turns requests into
 * calls here and the answers into JSON.
 */
public final class Dashboard {
    private static final long DAY = 24L * 3_600_000;

    final Config config;
    final ZoneId zone = ZoneId.systemDefault();
    final Rcon rcon;
    final LogBook log;
    final Players players;
    final Quests quests;
    final Backups backups;
    final Machine machine;
    final Metrics metrics;
    final Control control;
    final Pack pack;
    final Auth auth;
    private final Path notesFile;
    private final ScheduledExecutorService timers = Executors.newScheduledThreadPool(3, Thread.ofPlatform().daemon().factory());

    private volatile Properties properties = new Properties();
    private volatile long propertiesRead;
    private volatile Players.Online online;
    private volatile long onlineAt;
    private volatile boolean reachable;
    private final Map<String, Players.Place> places = new HashMap<>();
    private volatile long placesAt;
    private volatile List<Metrics.Tick> ticks = List.of();
    private volatile long ticksAt;

    public Dashboard(Config config) throws IOException {
        this.config = config;
        Files.createDirectories(config.data);
        this.notesFile = config.data.resolve("actions.tsv");
        readProperties();
        this.rcon = new Rcon(() -> Rcon.loginFrom(properties()));
        this.log = new LogBook(config.server, zone);
        Path world = config.server.resolve(worldName());
        this.players = new Players(config.server, world, rcon);
        this.quests = new Quests(config.server, world);
        this.backups = new Backups(config, zone, worldName());
        this.machine = new Machine(config.server);
        this.metrics = new Metrics(config.data);
        this.control = new Control(config, rcon::run, log);
        this.pack = new Pack(config.server);
        this.auth = new Auth(config.data);
    }

    public void start() {
        log.addKnownNames(players.knownNames());
        log.loadHistory();
        loadNotes();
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

    // ---- the game's settings ------------------------------------------------------------------------------------

    Properties properties() {
        if (System.currentTimeMillis() - propertiesRead > 10_000) readProperties();
        return properties;
    }

    private void readProperties() {
        Properties p = new Properties();
        try (InputStream in = Files.newInputStream(config.server.resolve("server.properties"))) {
            p.load(new java.io.InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException ignored) {
            // empty
        }
        properties = p;
        propertiesRead = System.currentTimeMillis();
    }

    String worldName() {
        String name = properties().getProperty("level-name", "world").strip();
        return name.isEmpty() || name.contains("..") || name.contains("/") || name.contains("\\") ? "world" : name;
    }

    String serverName() {
        String motd = Rcon.strip(properties().getProperty("motd", "")).strip();
        int nl = motd.indexOf('\n');
        if (nl >= 0) motd = motd.substring(0, nl).strip();
        if (motd.isEmpty() || motd.equals("A Minecraft Server")) {
            String pack = Json.string(this.pack.release().get("name"));
            return pack == null ? "Minecraft server" : pack;
        }
        return motd;
    }

    // ---- is it running? -----------------------------------------------------------------------------------------

    /** Who is playing, asked of the game at most every few seconds; null when the game doesn't answer. */
    Players.Online online() {
        if (System.currentTimeMillis() - onlineAt < 3000) return online;
        Players.Online o;
        try {
            o = players.online();
            reachable = true;
        } catch (IOException e) {
            o = null;
            reachable = false;
        }
        online = o;
        onlineAt = System.currentTimeMillis();
        return o;
    }

    boolean running() {
        online();
        return reachable;
    }

    Map<String, Object> state() {
        Map<String, Object> m = new LinkedHashMap<>();
        Players.Online o = online();
        String service = control.serviceState();
        Optional<ProcessHandle> process = o == null ? machine.serverProcess() : Optional.empty();
        String state;
        if (o != null) state = "running";
        else if ("activating".equals(service) || (process.isPresent() && service == null)) state = "starting";
        else if ("deactivating".equals(service)) state = "stopping";
        else if (process.isPresent() && "active".equals(service)) state = "starting";
        else if ("failed".equals(service)) state = "failed";
        else state = "stopped";
        m.put("state", state);
        m.put("rcon", Rcon.loginFrom(properties()) != null);
        if (service != null) m.put("serviceState", service);
        Long started = log.startedAt();
        if (o != null && started != null) m.put("since", started);
        if (!state.equals("running")) {
            for (LogBook.Event e : log.eventsBefore(0, 200)) {
                if (e.kind().equals(LogBook.STOPPED)) {
                    m.put("stoppedAt", e.time());
                    m.put("unexpected", e.detail().containsKey("unexpected"));
                    break;
                }
                if (e.kind().equals(LogBook.STARTED)) break;
            }
        }
        m.put("control", control.status());
        return m;
    }

    // ---- what the pages ask for ---------------------------------------------------------------------------------

    /** What the frame around every page shows: the server's name and state, and how many things need looking at. */
    public Map<String, Object> sidebar() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", serverName());
        m.put("server", state());
        m.put("needs", needs().size());
        return m;
    }

    public Map<String, Object> overview() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", serverName());
        m.put("server", state());
        Players.Online o = online();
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
        m.put("needs", needs());
        List<Map<String, Object>> recent = new ArrayList<>();
        for (LogBook.Event e : log.eventsBefore(0, 400)) recent.add(e.toJson());
        m.put("events", recent);
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("newest", backups.newestWorldBackup());
        b.put("next", backups.nextDue(System.currentTimeMillis()));
        b.put("busy", backups.busy());
        m.put("backups", b);
        return m;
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

    /** Older events, a page at a time, for the logbook's "earlier" link. */
    public Map<String, Object> events(long before) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (LogBook.Event e : log.eventsBefore(before, 400)) out.add(e.toJson());
        return Map.of("events", out);
    }

    /** What the owner should look at, newest first. */
    List<Map<String, Object>> needs() {
        List<Map<String, Object>> out = new ArrayList<>();
        long now = System.currentTimeMillis();
        Map<String, Object> st = state();

        if (!(Boolean) st.get("rcon")) {
            out.add(Map.of("kind", "rcon"));
        }
        if (st.get("state").equals("failed") || (st.get("state").equals("stopped") && Boolean.TRUE.equals(st.get("unexpected")))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "down");
            if (st.get("stoppedAt") != null) m.put("time", st.get("stoppedAt"));
            out.add(m);
        }

        // Who couldn't get in, once per player and reason, unless they've got in since or been let in.
        List<LogBook.Event> recent = log.eventsSince(now - 3 * DAY);
        Map<String, Long> joinedAt = new HashMap<>();
        for (LogBook.Event e : recent) {
            if (e.kind().equals(LogBook.JOINED)) joinedAt.put(e.player().toLowerCase(Locale.ROOT), e.time());
        }
        Map<String, Map<String, Object>> refusals = new LinkedHashMap<>();
        for (LogBook.Event e : recent) {
            if (!e.kind().equals(LogBook.REFUSED)) continue;
            String who = e.player().toLowerCase(Locale.ROOT);
            String why = (String) e.detail().get("why");
            Long joined = joinedAt.get(who);
            if (joined != null && joined > e.time()) continue;
            Map<String, Object> r = refusals.computeIfAbsent(who + "/" + why, k -> {
                Map<String, Object> x = new LinkedHashMap<>();
                x.put("kind", "refused");
                x.put("player", e.player());
                x.put("why", why);
                x.put("count", 0);
                return x;
            });
            r.put("count", (int) r.get("count") + 1);
            r.put("time", e.time());
            r.put("message", e.detail().get("message"));
            if (e.detail().get("address") != null) r.put("address", e.detail().get("address"));
        }
        java.util.Set<String> onList = players.whitelistedNames();
        for (Map<String, Object> r : refusals.values()) {
            String who = ((String) r.get("player")).toLowerCase(Locale.ROOT);
            if (r.get("why").equals(LogBook.WHITELIST) && onList.contains(who)) continue;
            out.add(r);
        }

        for (Map<String, Object> c : crashes()) {
            if ((long) c.get("time") > now - 3 * DAY) {
                Map<String, Object> m = new LinkedHashMap<>(c);
                m.put("kind", "crash");
                out.add(m);
                break;
            }
        }

        int lag = 0;
        long worst = 0;
        for (LogBook.Event e : log.eventsSince(now - 3_600_000)) {
            if (e.kind().equals(LogBook.LAG)) {
                lag++;
                worst = Math.max(worst, (long) e.detail().get("ms"));
            }
        }
        if (lag >= 3) out.add(Map.of("kind", "lag", "count", lag, "worst", worst));

        Map<String, Object> mach = machine.snapshot();
        if (mach.get("diskFree") instanceof Long free && mach.get("diskTotal") instanceof Long total
            && (free < 2L << 30 || free < total / 20)) {
            out.add(Map.of("kind", "disk", "free", free, "total", total));
        }

        if (backups.lastError() != null) {
            out.add(Map.of("kind", "backup-failed", "problem", backups.lastError().toJson()));
        }
        Long newest = backups.newestWorldBackup();
        if (config.backupEveryHours > 0 && running()
            && (newest == null || now - newest > 2L * config.backupEveryHours * 3_600_000 + 3_600_000)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "backup-old");
            if (newest != null) m.put("time", newest);
            out.add(m);
        }

        Map<String, Object> p = pack.status(false);
        Map<String, Object> latest = Json.object(p.get("latest"));
        if (Pack.older((String) p.get("installed"), Json.string(latest.get("version")))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", "update");
            m.put("installed", p.get("installed"));
            m.put("latest", latest.get("version"));
            m.put("command", updateCommand());
            out.add(m);
        }
        return out;
    }

    String updateCommand() {
        if (!config.service.isEmpty()) return config.service + "-update";
        boolean windows = System.getProperty("os.name").toLowerCase(Locale.ROOT).startsWith("windows");
        return windows ? "update.bat" : "./update.sh";
    }

    public Map<String, Object> playersPage() {
        Players.Online o = online();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("running", o != null);
        if (o != null) m.put("max", o.max());
        m.put("whitelist", "true".equalsIgnoreCase(properties().getProperty("white-list", "false").strip()));
        m.put("easyAuth", players.hasEasyAuth());
        List<Map<String, Object>> list = players.all(o, log.online(), log.lastSeen());
        if (o != null) {
            Map<String, Players.Place> where = places(o.names());
            for (Map<String, Object> p : list) {
                Players.Place place = where.get((String) p.get("name"));
                if (place != null) p.put("place", place.toJson());
            }
        }
        m.put("players", list);
        m.put("quests", quests.summary(players.namesByUuid()));
        return m;
    }

    public Map<String, Object> consolePage(long after) {
        Map<String, Object> m = new LinkedHashMap<>();
        List<Map<String, Object>> lines = new ArrayList<>();
        for (LogBook.Line l : log.linesAfter(after, 1500)) lines.add(l.toJson());
        m.put("lines", lines);
        m.put("running", running());
        m.put("rcon", Rcon.loginFrom(properties()) != null);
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
        m.put("error", backups.lastError() == null ? null : backups.lastError().toJson());
        m.put("worldFolder", shown(config.worldBackups));
        m.put("updateFolder", shown(config.updateBackups));
        m.put("worldName", worldName());
        m.put("service", config.service.isEmpty() ? null : config.service);
        m.put("windows", System.getProperty("os.name").toLowerCase(Locale.ROOT).startsWith("windows"));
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
        m.put("crashes", crashes());
        m.put("problems", problems());
        Map<String, Object> p = pack.status(true);
        p.put("command", updateCommand());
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

    /** The game's crash reports, newest first: when, what it says happened, and the mods it suspects. */
    List<Map<String, Object>> crashes() {
        Path dir = config.server.resolve("crash-reports");
        List<Map<String, Object>> out = new ArrayList<>();
        if (!Files.isDirectory(dir)) return out;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(dir, "crash-*.txt")) {
            for (Path f : files) {
                Map<String, Object> c = new LinkedHashMap<>();
                c.put("file", f.getFileName().toString());
                c.put("time", Files.getLastModifiedTime(f).toMillis());
                List<String> lines;
                try (var reader = Files.newBufferedReader(f, StandardCharsets.UTF_8)) {
                    lines = reader.lines().limit(400).toList();
                } catch (RuntimeException e) {
                    lines = List.of();
                }
                List<String> mods = new ArrayList<>();
                List<String> failures = new ArrayList<>();
                String exception = null;
                boolean afterDescription = false;
                for (String line : lines) {
                    String s = line.strip();
                    if (s.startsWith("Description: ")) {
                        c.put("description", s.substring(13));
                        afterDescription = true;
                    } else if (afterDescription && exception == null && !s.isEmpty()) {
                        exception = s;
                    }
                    if (s.startsWith("Suspected Mod") && s.contains(":")) {
                        String rest = s.substring(s.indexOf(':') + 1).strip();
                        if (!rest.isEmpty() && !rest.equalsIgnoreCase("NONE")) mods.add(rest);
                    }
                    if (s.startsWith("Failure message: ") && failures.size() < 5) failures.add(s.substring(17));
                    if (s.startsWith("Mod File: ") && mods.size() < 5) {
                        String file = s.substring(10);
                        mods.add(file.substring(file.lastIndexOf('/') + 1));
                    }
                }
                if (exception != null) c.put("exception", exception);
                if (!mods.isEmpty()) c.put("mods", mods);
                if (!failures.isEmpty()) c.put("failures", failures);
                out.add(c);
            }
        } catch (IOException ignored) {
            // none
        }
        out.sort(Comparator.comparingLong((Map<String, Object> c) -> (long) c.get("time")).reversed());
        return out.size() > 10 ? out.subList(0, 10) : out;
    }

    /** One crash report's text, by its file name from the list. */
    public String crashReport(String name) {
        for (Map<String, Object> c : crashes()) {
            if (c.get("file").equals(name)) {
                try {
                    return Files.readString(config.server.resolve("crash-reports").resolve(name), StandardCharsets.UTF_8);
                } catch (IOException e) {
                    return null;
                }
            }
        }
        return null;
    }

    // ---- doing things -------------------------------------------------------------------------------------------

    public Players.Done addPlayer(String name, boolean hasAccount) throws Players.ActionException {
        Players.Done done = players.add(name, hasAccount, running());
        note(name, hasAccount ? "added" : "addedOffline", "Added " + name + " to the whitelist"
            + (hasAccount ? "" : " as an offline player"), Map.of());
        log.addKnownNames(List.of(name));
        return done;
    }

    public Players.Done removePlayer(String name) throws Players.ActionException {
        Players.Done done = players.remove(name, running());
        note(name, "removed", "Removed " + name + " from the whitelist", Map.of());
        return done;
    }

    public Players.Done act(String name, String action, String reason) throws Players.ActionException {
        Players.Done done = players.act(name, action, reason, running());
        switch (action) {
            case "op" -> note(name, "op", "Made " + name + " an operator", Map.of());
            case "deop" -> note(name, "deop", "Removed operator status from " + name, Map.of());
            case "kick" -> note(name, "kick", "Kicked " + name, Map.of());
            case "ban" -> note(name, "ban", "Banned " + name, Map.of());
            case "pardon" -> note(name, "pardon", "Unbanned " + name, Map.of());
            case "reset-password" -> note(name, "passwordCleared", "Cleared the password of " + name, Map.of());
            default -> { }
        }
        onlineAt = 0;
        return done;
    }

    public String command(String command) throws IOException {
        String answer = rcon.run(command);
        onlineAt = 0;
        return answer;
    }

    public void backupNow() throws Players.ActionException {
        if (backups.busy()) throw new Players.ActionException("backup.busy", "A backup is already in progress.");
        boolean running = running();
        Thread.ofVirtual().name("backup").start(() -> {
            try {
                Backups.Backup b = backups.make(rcon::run, running);
                note(null, "backup", "World backup " + b.name(), Map.of("file", b.name()));
            } catch (IOException e) {
                note(null, "backupFailed", "World backup failed: " + e.getMessage(),
                    Map.of("problem", Problem.of(e).toJson()));
            }
        });
    }

    private void scheduledBackup() {
        if (config.backupEveryHours == 0 || backups.busy()) return;
        Long due = backups.nextDue(System.currentTimeMillis());
        if (due == null || due > System.currentTimeMillis()) return;
        // An unchanged world isn't backed up again: only while the server runs.
        if (!running()) return;
        // After a failure, wait a quarter of an hour before trying again.
        if (backups.lastError() != null && System.currentTimeMillis() - lastScheduledTry < 15 * 60_000) return;
        lastScheduledTry = System.currentTimeMillis();
        try {
            Backups.Backup b = backups.make(rcon::run, true);
            note(null, "backup", "World backup " + b.name(), Map.of("file", b.name()));
        } catch (IOException e) {
            note(null, "backupFailed", "Scheduled world backup failed: " + e.getMessage(),
                Map.of("problem", Problem.of(e).toJson(), "scheduled", true));
        }
    }

    private volatile long lastScheduledTry;

    private void sample() {
        Players.Online o = online();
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

    /**
     * Records an action taken from the dashboard in the logbook, and in actions.tsv so it survives a restart. what is
     * the code the page words it by; text is the English kept in the file.
     */
    void note(String player, String what, String text, Map<String, Object> detail) {
        Map<String, Object> d = new LinkedHashMap<>(detail);
        d.put("what", what);
        log.note(LogBook.DASHBOARD, player, text, d);
        String line = System.currentTimeMillis() + "\t" + (player == null ? "" : player) + "\t" + Json.write(d) + "\t"
            + text.replace('\t', ' ').replace('\n', ' ') + "\n";
        try {
            Files.writeString(notesFile, line, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException ignored) {
            // in the logbook until the dashboard restarts
        }
    }

    private void loadNotes() {
        if (!Files.isRegularFile(notesFile)) return;
        List<LogBook.Event> notes = new ArrayList<>();
        long oldest = System.currentTimeMillis() - 60 * DAY;
        try {
            for (String line : Files.readAllLines(notesFile, StandardCharsets.UTF_8)) {
                // time, player, detail as JSON (with "what", the page's code), the English text
                String[] f = line.split("\t", 4);
                if (f.length != 4) continue;
                long time = Long.parseLong(f[0]);
                if (time < oldest) continue;
                notes.add(new LogBook.Event(0, time, LogBook.DASHBOARD, f[1].isEmpty() ? null : f[1], f[3],
                    Json.object(Json.parse(f[2]))));
            }
        } catch (IOException | RuntimeException ignored) {
            // without them
        }
        log.addPast(notes);
    }
}
