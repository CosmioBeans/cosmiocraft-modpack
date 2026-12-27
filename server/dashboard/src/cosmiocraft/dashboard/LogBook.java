package cosmiocraft.dashboard;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Consumer;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/**
 * The server's log, read as a logbook: who joined and left, who couldn't get in and why, deaths, advancements, chat,
 * lag, starts, stops and crashes. It reads the dated .log.gz files the game keeps in logs/ for the history, then
 * follows logs/latest.log as the game writes it. The newest lines are also kept as they are, for the console.
 *
 * <p>The game starts a new latest.log (and archives the old one) when it starts, and also when the date changes while
 * it runs. A file whose first line comes from the launcher's main thread is a new run of the server; any other file
 * carries on the run before it, with its players and its start time.
 *
 * <p>With CosmioCraft server tools on the server, its event files add to the logbook ({@link ModLog}, {@link #addMod}).
 * What both tell (a start, a stop, a refusal, an advancement) stays one entry: the log's, with the mod's fields added
 * to its detail, and "mod" (the mod's event type) among them. Entries only the mod tells have "mod" too.
 */
public final class LogBook {
    /** One line of the log as the console shows it. */
    public record Line(long seq, long time, String level, String source, String text) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("seq", seq);
            m.put("time", time);
            m.put("level", level);
            m.put("source", source);
            m.put("text", text);
            return m;
        }
    }

    /** Something that happened. {@code kind} is one of the KIND_ names; {@code detail} depends on it. */
    public record Event(long seq, long time, String kind, String player, String text, Map<String, Object> detail) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("seq", seq);
            m.put("time", time);
            m.put("kind", kind);
            m.put("player", player);
            m.put("text", text);
            if (!detail.isEmpty()) m.put("detail", detail);
            return m;
        }
    }

    public static final String STARTED = "started", STOPPED = "stopped", JOINED = "joined", LEFT = "left",
        CHAT = "chat", ADVANCEMENT = "advancement", DEATH = "death", HAPPENING = "happening", COMMAND = "command",
        REFUSED = "refused", SCANNER = "scanner", LAG = "lag", CRASH = "crash", DASHBOARD = "dashboard";

    /** Entries only CosmioCraft server tools tells of (see {@link ModLog}). */
    public static final String THROTTLE = "throttle", ADDRESS_ALERT = "address-alert", APPROVED = "approved",
        FIRST = "first", CHAPTER = "chapter", WORLD = "world", WORKS = "works", COUNTDOWN = "countdown",
        LAGGING = "lagging", PREGEN = "pregen";

    /**
     * An entry from the mod's event files. With a {@code twin} kind, an entry of that kind from {@code before} ms before
     * to {@code after} ms after this one that {@code matches} tells the same thing. When {@code newer} is false the twin
     * is the log's or the dashboard's own entry: it keeps its words and gains the mod's fields. When it is true the twin
     * is the mod's own earlier entry (a lag under way, pregeneration progress), which the newer fields bring up to date.
     */
    public record ModEvent(Event event, String twin, long before, long after, Predicate<Event> matches, boolean newer) {
        static ModEvent of(Event e) {
            return new ModEvent(e, null, 0, 0, x -> false, false);
        }

        boolean fits(Event x) {
            return x.kind().equals(twin) && x.time() >= event.time() - before && x.time() <= event.time() + after
                && (newer ? x.detail().containsKey("mod") : !x.detail().containsKey("mod")) && matches.test(x);
        }
    }

    /** A mod entry the log's own may still follow (the log and the event files are read at their own pace). */
    private record Waiting(ModEvent from, Event entry) {}

    /** Why a join was refused, from the game's message. */
    public static final String WHITELIST = "whitelist", NO_NEOFORGE = "neoforge", MODS = "mods",
        VERSION = "version", BANNED = "banned", VERIFY = "verify", OTHER = "other";

    private static final int KEEP_LINES = 4000;
    private static final int KEEP_EVENTS = 30_000;
    private static final int HISTORY_DAYS = 60;
    /**
     * How far apart a refusal and the line with its address may be. A client refused after the login (a game without
     * NeoForge) is logged by its profile, without an address; the address is on a "Name (/address) lost connection"
     * line of its own.
     */
    static final long LINK_MS = 60_000;

    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("ddMMMyyyy HH:mm:ss.SSS", Locale.ENGLISH);
    private static final Pattern PREFIX =
        Pattern.compile("^\\[(\\d{2}[A-Za-z]{3}\\d{4} \\d{2}:\\d{2}:\\d{2}\\.\\d{3})\\] \\[(.*?)/([A-Z]+)\\] \\[(.*?)\\]: ?(.*)$");
    private static final Pattern ARCHIVE = Pattern.compile("(\\d{4}-\\d{2}-\\d{2})-(\\d+)\\.log\\.gz");

    private static final Pattern CHAT_LINE = Pattern.compile("^(?:\\[Not Secure\\] )?<([^>\\s]+)> (.*)$");
    private static final Pattern JOIN = Pattern.compile("^(\\S+)(?: \\(formerly known as \\S+\\))? joined the game$");
    private static final Pattern LEAVE = Pattern.compile("^(\\S+) left the game$");
    private static final Pattern ADVANCE =
        Pattern.compile("^(\\S+) has (made the advancement|completed the challenge|reached the goal) \\[(.+)\\]$");
    private static final Pattern DONE = Pattern.compile("^Done \\(([\\d.,]+)s\\)! For help");
    // The address may be IPv6 in brackets: Name[/[2001:db8:0:0:0:0:0:1]:51234] logged in ...
    private static final Pattern LOGGED_IN =
        Pattern.compile("^([^\\[\\s]+)\\[(.*?)\\] logged in with entity id \\d+ at \\(([-\\d.E]+), ([-\\d.E]+), ([-\\d.E]+)\\)");
    private static final Pattern LOST = Pattern.compile("^(.+?) lost connection: (.*)$");
    private static final Pattern PROFILE = Pattern.compile("^com\\.mojang\\.authlib\\.GameProfile@\\w+\\[id=([^,]*),name=([^,\\]]*)");
    private static final Pattern NAME_ADDRESS = Pattern.compile("^(\\S+) \\(/([^)]*)\\)$");
    private static final Pattern ADDRESS_ONLY = Pattern.compile("^/(\\S+)$");
    private static final Pattern LAG_LINE =
        Pattern.compile("^Can't keep up! Is the server overloaded\\? Running (\\d+)ms or (\\d+) ticks behind");
    private static final Pattern CRASH_SAVED = Pattern.compile("^This crash report has been saved to: (.+)$");
    private static final Pattern OP_COMMAND = Pattern.compile("^\\[(\\S+): (.+)\\]$");

    /** How vanilla death messages go on after the player's name. */
    private static final String[] DEATHS = {
        "blew up", "burned to death", "didn't want to live", "died", "discovered the floor was lava", "drowned",
        "experienced kinetic energy", "fell ", "froze to death", "hit the ground too hard", "left the confines of this world",
        "starved to death", "suffocated in a wall", "tried to swim in lava", "walked into ", "was blown up",
        "was burned to a crisp", "was doomed to fall", "was fireballed", "was frozen to death", "was impaled",
        "was killed", "was obliterated", "was poked to death", "was pricked to death", "was pummeled", "was roasted",
        "was shot", "was skewered", "was slain", "was squashed", "was squished", "was struck by lightning",
        "was stung to death", "went off with a bang", "went up in flames", "withered away",
    };

    /** An address seen on a login that ended without a refusal, kept a minute for a refusal of the same name. */
    private record Seen(long time, String name, String address) {}

    private final Path logs;
    private final ZoneId zone;
    /** This run of the dashboard: line numbers start again with each run, and pages tell runs apart by this. */
    private final long run = System.currentTimeMillis();
    private final Attempts attempts = new Attempts();
    private final Set<String> knownNames = ConcurrentHashMap.newKeySet();
    private final ArrayDeque<Line> lines = new ArrayDeque<>();
    private final ArrayDeque<Event> events = new ArrayDeque<>();
    private final Map<String, Long> onlineSince = new LinkedHashMap<>();
    private final Map<String, String[]> pendingLogin = new HashMap<>();
    /** By name in lower case: addresses waiting for a refusal, and refusals waiting for an address. */
    private final Map<String, Seen> recentAddress = new HashMap<>();
    private final Map<String, Event> waitingRefusal = new HashMap<>();
    private final List<Waiting> waitingForLog = new ArrayList<>();
    private final List<Consumer<Object>> listeners = new CopyOnWriteArrayList<>();
    /** Lines and events read while following the log, handed to the listeners once the lock is let go. */
    private final List<Object> outbox = new ArrayList<>();
    private long seq;
    private volatile long historyStart;
    private boolean live;
    private Long startedAt;
    private Line last;
    /** The next line read is the first of a file: it says whether the file starts a new run. */
    private boolean fileStart = true;

    // Following latest.log
    private Object fileKey;
    private long position;
    private final StringBuilder partial = new StringBuilder();

    public LogBook(Path serverFolder, ZoneId zone) {
        this.logs = serverFolder.resolve("logs");
        this.zone = zone;
    }

    public long run() {
        return run;
    }

    /** The connection attempts the log has shown, by address and by name. */
    public Attempts attempts() {
        return attempts;
    }

    /** The player names seen in the log or on the server's lists, for highlighting in the console. */
    public List<String> knownNames() {
        List<String> names = new ArrayList<>(knownNames);
        Collections.sort(names);
        return names;
    }

    public void addKnownNames(Collection<String> names) {
        for (String n : names) if (n != null && !n.isBlank()) knownNames.add(n);
    }

    public void listen(Consumer<Object> listener) {
        listeners.add(listener);
    }

    public void unlisten(Consumer<Object> listener) {
        listeners.remove(listener);
    }

    // ---- reading ------------------------------------------------------------------------------------------------

    /** Reads the dated archives (the last two months) and latest.log as history, before following it. */
    public synchronized void loadHistory() {
        List<Path> archives = new ArrayList<>();
        LocalDate oldest = LocalDate.now(zone).minusDays(HISTORY_DAYS);
        if (Files.isDirectory(logs)) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(logs, "*.log.gz")) {
                for (Path p : dir) {
                    Matcher m = ARCHIVE.matcher(p.getFileName().toString());
                    if (!m.matches()) continue;
                    try {
                        if (!LocalDate.parse(m.group(1)).isBefore(oldest)) archives.add(p);
                    } catch (DateTimeParseException ignored) {
                        // not one of the game's
                    }
                }
            } catch (IOException ignored) {
                // no history, then
            }
        }
        archives.sort((a, b) -> {
            Matcher x = ARCHIVE.matcher(a.getFileName().toString());
            Matcher y = ARCHIVE.matcher(b.getFileName().toString());
            x.matches();
            y.matches();
            int c = x.group(1).compareTo(y.group(1));
            return c != 0 ? c : Integer.compare(Integer.parseInt(x.group(2)), Integer.parseInt(y.group(2)));
        });
        for (Path p : archives) {
            fileStart = true;
            try (InputStream in = new GZIPInputStream(Files.newInputStream(p));
                 BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String raw;
                while ((raw = r.readLine()) != null) take(raw, false);
            } catch (IOException ignored) {
                // a damaged archive: skip it
            }
        }
        lines.clear();
        poll();
        live = true;
    }

    /** Reads what the game has added to latest.log since the last call. Called about twice a second. */
    public void poll() {
        List<Object> news;
        synchronized (this) {
            Path file = logs.resolve("latest.log");
            try {
                if (!Files.isRegularFile(file)) return;
                BasicFileAttributes attrs = Files.readAttributes(file, BasicFileAttributes.class);
                Object key = attrs.fileKey() != null ? attrs.fileKey() : attrs.creationTime();
                if (!Objects.equals(key, fileKey) || attrs.size() < position) {
                    // A new latest.log: the game started again, or the date changed. Its first line tells which.
                    fileKey = key;
                    position = 0;
                    partial.setLength(0);
                    fileStart = true;
                }
                if (attrs.size() > position) {
                try (RandomAccessFile f = new RandomAccessFile(file.toFile(), "r")) {
                    f.seek(position);
                    byte[] buf = new byte[(int) Math.min(attrs.size() - position, 8 << 20)];
                    f.readFully(buf);
                    position += buf.length;
                    partial.append(new String(buf, StandardCharsets.UTF_8));
                }
                }
            } catch (IOException e) {
                return;
            }
            int start = 0;
            for (int i = 0; i < partial.length(); i++) {
                if (partial.charAt(i) == '\n') {
                    String raw = partial.substring(start, i);
                    if (raw.endsWith("\r")) raw = raw.substring(0, raw.length() - 1);
                    take(raw, true);
                    start = i + 1;
                }
            }
            partial.delete(0, start);
            news = new ArrayList<>(outbox);
            outbox.clear();
        }
        for (Object o : news) for (Consumer<Object> l : listeners) l.accept(o);
    }

    /** Takes one line of the log. Lines that only continue the one before (stack traces) are added to it. */
    private void take(String raw, boolean keepLine) {
        Matcher m = PREFIX.matcher(raw);
        if (!m.matches()) {
            // A stack trace or a message on several lines: it belongs to the line before.
            if (keepLine && last != null && !lines.isEmpty() && lines.peekLast() == last) {
                Line joined = new Line(last.seq(), last.time(), last.level(), last.source(), last.text() + "\n" + raw);
                lines.pollLast();
                lines.addLast(joined);
                last = joined;
            }
            return;
        }
        long time;
        try {
            time = LocalDateTime.parse(m.group(1), STAMP).atZone(zone).toInstant().toEpochMilli();
        } catch (DateTimeParseException e) {
            return;
        }
        String level = m.group(3);
        String logger = m.group(4);
        String text = Rcon.strip(m.group(5));
        if (fileStart) {
            fileStart = false;
            // A run that ended without "Stopping server" crashed or was killed.
            if (startsRun(m.group(2), text)) closeSessions(last == null ? time : last.time());
        }
        expire(time);
        Line line = new Line(++seq, time, level, shortSource(logger), text);
        last = line;
        if (keepLine) {
            lines.addLast(line);
            while (lines.size() > KEEP_LINES) lines.pollFirst();
            if (live) outbox.add(line);
        }
        Event e = read(time, logger, text);
        if (e != null) add(e);
    }

    /**
     * Whether a file's first line starts a run of the server: the launcher logs from the main thread before anything
     * else. A file the game began because the date changed starts with whatever it logged next.
     */
    static boolean startsRun(String thread, String text) {
        return thread.equals("main") || text.startsWith("ModLauncher running")
            || text.startsWith("Starting minecraft server version");
    }

    /** Adds an entry of the log's or the dashboard's own; one the mod told of first takes its words instead. */
    private void add(Event e) {
        for (int i = waitingForLog.size() - 1; i >= 0; i--) {
            Waiting w = waitingForLog.get(i);
            if (!w.from().fits(e)) continue;
            waitingForLog.remove(i);
            Event merged = new Event(w.entry().seq(), e.time(), e.kind(), e.player(), e.text(),
                withMod(e.detail(), w.entry().detail(), false));
            if (replace(w.entry(), merged)) {
                relink(e, merged);
                refusalJoined(merged);
                return;
            }
        }
        append(e);
    }

    private void append(Event e) {
        events.addLast(e);
        while (events.size() > KEEP_EVENTS) events.pollFirst();
        if (live) outbox.add(e);
    }

    /**
     * Puts a changed copy of an event in its place; whether it was there. A page that has the event already gets the
     * copy, with the same seq, to put in its place.
     */
    private boolean replace(Event old, Event updated) {
        ArrayDeque<Event> after = new ArrayDeque<>();
        while (!events.isEmpty() && events.peekLast() != old) after.push(events.pollLast());
        boolean found = events.peekLast() == old;
        if (found) {
            events.pollLast();
            events.addLast(updated);
            if (live) outbox.add(updated);
        }
        while (!after.isEmpty()) events.addLast(after.pop());
        return found;
    }

    /** A refusal waiting for its address is now this copy; one that has its address waits no more. */
    private void relink(Event old, Event updated) {
        for (var it = waitingRefusal.entrySet().iterator(); it.hasNext(); ) {
            var entry = it.next();
            if (entry.getValue() != old) continue;
            if (updated.detail().get("address") != null) it.remove();
            else entry.setValue(updated);
        }
    }

    /** A detail with the mod's fields: under the entry's own (newer false), or over them (newer true). */
    private static Map<String, Object> withMod(Map<String, Object> own, Map<String, Object> mod, boolean newer) {
        Map<String, Object> d = new LinkedHashMap<>(own);
        if (newer) d.putAll(mod);
        else for (Map.Entry<String, Object> x : mod.entrySet()) d.putIfAbsent(x.getKey(), x.getValue());
        return d;
    }

    /** Addresses and refusals that waited longer than a minute for each other: they belong to nothing else. */
    private void expire(long now) {
        if (!recentAddress.isEmpty()) {
            for (var it = recentAddress.values().iterator(); it.hasNext(); ) {
                Seen s = it.next();
                if (now - s.time() > LINK_MS) {
                    attempts.add(s.time(), s.name(), s.address(), Attempts.DISCONNECTED, null, null);
                    it.remove();
                }
            }
        }
        if (!waitingRefusal.isEmpty()) waitingRefusal.values().removeIf(e -> now - e.time() > LINK_MS);
    }

    private static String shortSource(String logger) {
        String s = logger.endsWith("/") ? logger.substring(0, logger.length() - 1) : logger;
        int slash = s.indexOf('/');
        if (slash >= 0) s = s.substring(0, slash);
        int dot = s.lastIndexOf('.');
        return dot >= 0 ? s.substring(dot + 1) : s;
    }

    private Event read(long time, String logger, String text) {
        Matcher m;
        if ((m = DONE.matcher(text)).find()) {
            startedAt = time;
            return event(time, STARTED, null, "Started", Map.of("seconds", parseNumber(m.group(1))));
        }
        if (text.equals("Stopping server")) {
            onlineSince.clear();
            pendingLogin.clear();
            startedAt = null;
            return event(time, STOPPED, null, "Stopped", Map.of());
        }
        if ((m = LOGGED_IN.matcher(text)).find()) {
            pendingLogin.put(m.group(1), new String[] {m.group(2), m.group(3), m.group(4), m.group(5)});
            return null;
        }
        if ((m = LAG_LINE.matcher(text)).find()) {
            return event(time, LAG, null, text,
                Map.of("ms", Long.parseLong(m.group(1)), "ticks", Long.parseLong(m.group(2))));
        }
        if ((m = CRASH_SAVED.matcher(text)).find()) {
            return event(time, CRASH, null, "Crashed", Map.of("file", Path.of(m.group(1).strip()).getFileName().toString()));
        }
        boolean server = logger.contains("MinecraftServer") || logger.contains("PlayerList");
        // Chat before the rest: a player can type what another line says, such as "lost connection".
        if (server && (m = CHAT_LINE.matcher(text)).matches()) {
            return event(time, CHAT, m.group(1), m.group(2), Map.of());
        }
        if ((m = LOST.matcher(text)).find() && !logger.contains("ServerGamePacketListener")) {
            return refused(time, m.group(1), m.group(2));
        }
        if (!server) return null;

        if ((m = JOIN.matcher(text)).matches()) {
            String name = m.group(1);
            knownNames.add(name);
            onlineSince.put(name, time);
            Map<String, Object> detail = new LinkedHashMap<>();
            String[] login = pendingLogin.remove(name);
            String address = login == null ? null : Net.withoutPort(login[0]);
            if (address != null) detail.put("address", address);
            attempts.add(time, name, address, Attempts.JOINED, null, null);
            return event(time, JOINED, name, text, detail);
        }
        if ((m = LEAVE.matcher(text)).matches()) {
            String name = m.group(1);
            Long since = onlineSince.remove(name);
            Map<String, Object> detail = since == null ? Map.of() : Map.of("since", since);
            return event(time, LEFT, name, text, detail);
        }
        if ((m = ADVANCE.matcher(text)).matches()) {
            return event(time, ADVANCEMENT, m.group(1), m.group(3), Map.of("how", m.group(2)));
        }
        if ((m = OP_COMMAND.matcher(text)).matches() && knownNames.contains(m.group(1))) {
            return event(time, COMMAND, m.group(1), m.group(2), Map.of());
        }
        int space = text.indexOf(' ');
        if (space > 0) {
            String name = text.substring(0, space);
            if (knownNames.contains(name) || onlineSince.containsKey(name)) {
                String rest = text.substring(space + 1);
                for (String d : DEATHS) {
                    if (rest.startsWith(d)) return event(time, DEATH, name, text, Map.of());
                }
                return event(time, HAPPENING, name, text, Map.of());
            }
        }
        return null;
    }

    private Event refused(long time, String who, String reason) {
        String name = null;
        String address = null;
        Matcher m;
        if ((m = PROFILE.matcher(who)).find()) {
            name = m.group(2);
        } else if ((m = NAME_ADDRESS.matcher(who)).matches()) {
            name = m.group(1);
            address = m.group(2);
        } else if ((m = ADDRESS_ONLY.matcher(who)).matches()) {
            address = m.group(1);
        } else if (!who.contains(" ")) {
            name = who;
        }
        address = Net.withoutPort(address);
        if (name != null && (name.isEmpty() || name.equals("null"))) name = null;
        String why = why(reason);
        // A player who closes the game while it's still connecting, or a time-out, isn't news. Its address may be
        // the one a refusal of the same name, logged by profile only, lacks.
        if (why.equals(OTHER) && (reason.equals("Disconnected") || reason.startsWith("Timed out")) && name != null) {
            if (address != null) {
                String key = name.toLowerCase(Locale.ROOT);
                Event waiting = waitingRefusal.remove(key);
                if (waiting != null && time - waiting.time() <= LINK_MS) {
                    Map<String, Object> d = new LinkedHashMap<>(waiting.detail());
                    d.put("address", address);
                    replace(waiting, new Event(waiting.seq(), waiting.time(), waiting.kind(), waiting.player(), waiting.text(), d));
                    attempts.addressFound(waiting.time(), waiting.player(), address);
                } else {
                    Seen before = recentAddress.put(key, new Seen(time, name, address));
                    if (before != null) attempts.add(before.time(), before.name(), before.address(), Attempts.DISCONNECTED, null, null);
                }
            }
            return null;
        }
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("why", why);
        detail.put("message", reason);
        if (name == null) {
            if (address != null) detail.put("address", address);
            attempts.add(time, null, address, Attempts.SCANNED, why, reason);
            return event(time, SCANNER, null, reason, detail);
        }
        String key = name.toLowerCase(Locale.ROOT);
        if (address == null) {
            Seen seen = recentAddress.remove(key);
            if (seen != null && time - seen.time() <= LINK_MS) address = seen.address();
            else if (seen != null) attempts.add(seen.time(), seen.name(), seen.address(), Attempts.DISCONNECTED, null, null);
        }
        if (address != null) detail.put("address", address);
        Event e = event(time, REFUSED, name, reason, detail);
        attempts.add(time, name, address, Attempts.REFUSED, why, reason);
        if (address == null) waitingRefusal.put(key, e);
        return e;
    }

    static String why(String reason) {
        String r = reason.toLowerCase(Locale.ROOT);
        if (r.contains("white-listed") || r.contains("whitelisted")) return WHITELIST;
        if (r.contains("running neoforge, but you are not") || r.contains("require neoforge to be installed")) {
            return NO_NEOFORGE;
        }
        if (r.contains("outdated client") || r.contains("outdated server") || r.contains("incompatible client")) {
            return VERSION;
        }
        if (r.contains("banned")) return BANNED;
        if (r.contains("failed to verify username") || r.contains("invalid session")) return VERIFY;
        if (r.contains("mod") || r.contains("channel") || r.contains("registry")) return MODS;
        return OTHER;
    }

    /** The server started again: nobody from the run before is playing any more. */
    private void closeSessions(long time) {
        onlineSince.clear();
        pendingLogin.clear();
        if (startedAt != null) add(event(time, STOPPED, null, "Stopped without saying so", Map.of("unexpected", true)));
        startedAt = null;
    }

    private Event event(long time, String kind, String player, String text, Map<String, Object> detail) {
        return new Event(++seq, time, kind, player, text, detail);
    }

    /** Adds something the dashboard did, so it shows in the logbook too. */
    public void note(String kind, String player, String text, Map<String, Object> detail) {
        List<Object> news;
        synchronized (this) {
            add(event(System.currentTimeMillis(), kind, player, text, detail));
            news = new ArrayList<>(outbox);
            outbox.clear();
        }
        for (Object o : news) for (Consumer<Object> l : listeners) l.accept(o);
    }

    /** Puts earlier events (the dashboard's own, kept in a file) in their place in time. */
    public synchronized void addPast(Collection<Event> past) {
        List<Event> all = new ArrayList<>(events);
        for (Event e : past) all.add(new Event(++seq, e.time(), e.kind(), e.player(), e.text(), e.detail()));
        // Stable: of events at the same moment, the log's come first.
        all.sort((a, b) -> Long.compare(a.time(), b.time()));
        events.clear();
        events.addAll(all.size() > KEEP_EVENTS ? all.subList(all.size() - KEEP_EVENTS, all.size()) : all);
    }

    /**
     * Adds the mod's entries (see {@link ModEvent}). With {@code history}, the event files' past is put in its place in
     * time among the log's; after that, the newest entries as they come.
     */
    public void addMod(List<ModEvent> mod, boolean history) {
        List<Object> news;
        synchronized (this) {
            if (history) addModHistory(mod);
            else for (ModEvent m : mod) addModLive(m);
            news = new ArrayList<>(outbox);
            outbox.clear();
        }
        for (Object o : news) for (Consumer<Object> l : listeners) l.accept(o);
    }

    private void addModLive(ModEvent m) {
        Event twin = null;
        if (m.twin() != null) {
            int looked = 0;
            for (var it = events.descendingIterator(); it.hasNext() && looked++ < 5000; ) {
                Event x = it.next();
                if (m.fits(x) && (twin == null || closer(m.event(), x, twin))) twin = x;
                if (m.newer() && twin != null) break;
            }
        }
        if (twin != null) {
            Event merged = merge(twin, m);
            relink(twin, merged);
            replace(twin, merged);
            refusalJoined(merged);
            return;
        }
        Event e = numbered(m.event());
        append(e);
        if (m.twin() != null && !m.newer()) waitFor(m, e);
    }

    private void addModHistory(List<ModEvent> mod) {
        List<Event> all = new ArrayList<>(events);
        all.sort((a, b) -> Long.compare(a.time(), b.time()));
        Map<Event, Event> merged = new java.util.IdentityHashMap<>();
        List<Event> own = new ArrayList<>();
        for (ModEvent m : mod) {
            if (m.twin() != null && m.newer()) {
                // The mod's own earlier entry, among the newest of its own.
                int found = -1;
                for (int i = own.size() - 1, looked = 0; i >= 0 && looked < 5000; i--, looked++) {
                    if (m.fits(own.get(i))) {
                        found = i;
                        break;
                    }
                }
                if (found >= 0) {
                    own.set(found, merge(own.get(found), m));
                    continue;
                }
            } else if (m.twin() != null) {
                Event twin = null;
                int i = firstAt(all, m.event().time() - m.before());
                for (; i < all.size() && all.get(i).time() <= m.event().time() + m.after(); i++) {
                    Event x = all.get(i);
                    if (!merged.containsKey(x) && m.fits(x) && (twin == null || closer(m.event(), x, twin))) twin = x;
                }
                if (twin != null) {
                    Event result = merge(twin, m);
                    merged.put(twin, result);
                    relink(twin, result);
                    refusalJoined(result);
                    continue;
                }
            }
            Event e = numbered(m.event());
            own.add(e);
            if (m.twin() != null && !m.newer()) {
                waitFor(m, e);
                if (m.event().kind().equals(REFUSED) || m.event().kind().equals(SCANNER)) refusalAlone(e);
            }
        }
        List<Event> out = new ArrayList<>(all.size() + own.size());
        for (Event e : all) out.add(merged.getOrDefault(e, e));
        out.addAll(own);
        out.sort((a, b) -> Long.compare(a.time(), b.time()));
        events.clear();
        events.addAll(out.size() > KEEP_EVENTS ? out.subList(out.size() - KEEP_EVENTS, out.size()) : out);
    }

    private static int firstAt(List<Event> sorted, long time) {
        int lo = 0, hi = sorted.size();
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (sorted.get(mid).time() < time) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    private static boolean closer(Event to, Event a, Event b) {
        return Math.abs(a.time() - to.time()) < Math.abs(b.time() - to.time());
    }

    private Event numbered(Event e) {
        return new Event(++seq, e.time(), e.kind(), e.player(), e.text(), e.detail());
    }

    private Event merge(Event twin, ModEvent m) {
        return new Event(twin.seq(), twin.time(), twin.kind(), twin.player(), twin.text(),
            withMod(twin.detail(), m.event().detail(), m.newer()));
    }

    private void waitFor(ModEvent m, Event e) {
        waitingForLog.add(new Waiting(m, e));
        while (waitingForLog.size() > 500) waitingForLog.remove(0);
    }

    /** A refusal both the log and the mod tell of: the connection attempts take the mod's reason (and the address). */
    private void refusalJoined(Event e) {
        if (!e.kind().equals(REFUSED) && !e.kind().equals(SCANNER)) return;
        Object reason = e.detail().get("reason");
        if (!(reason instanceof String r)) return;
        attempts.refine(e.time(), e.player(), Json.string(e.detail().get("address")), r, mods(e.detail()));
    }

    /** A refusal only the mod tells of (from the past, so the log has none to add): counted as the log's would be. */
    private void refusalAlone(Event e) {
        String address = Json.string(e.detail().get("address"));
        String why = Objects.toString(e.detail().get("why"), OTHER);
        String message = Json.string(e.detail().get("message"));
        attempts.add(e.time(), e.player(), address, e.player() == null ? Attempts.SCANNED : Attempts.REFUSED, why, message);
        refusalJoined(e);
    }

    private static List<String> mods(Map<String, Object> detail) {
        List<String> out = new ArrayList<>();
        for (Object o : Json.array(detail.get("mods"))) if (o instanceof String s) out.add(s);
        return out;
    }

    private static double parseNumber(String s) {
        try {
            return Double.parseDouble(s.replace(',', '.'));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    // ---- what the pages ask for --------------------------------------------------------------------------------

    public synchronized List<Line> linesAfter(long after, int max) {
        List<Line> out = new ArrayList<>();
        for (Line l : lines) if (l.seq() > after) out.add(l);
        return out.size() > max ? out.subList(out.size() - max, out.size()) : out;
    }

    /** The newest events, newest first, at most {@code max}. */
    public List<Event> newest(int max) {
        return eventsBefore(0, 0, max, null);
    }

    public List<Event> eventsBefore(long beforeTime, long beforeSeq, int max) {
        return eventsBefore(beforeTime, beforeSeq, max, null);
    }

    /**
     * Events from newest to oldest that come before the event {@code beforeSeq} (the oldest one a page shows), at most
     * {@code max}: a page of the logbook, which events at the same moment can't split. When that event is no longer
     * kept, those older than {@code beforeTime}. Both 0: the newest. With {@code keep}, only the events it keeps: a
     * search reads through everything the logbook holds.
     */
    public synchronized List<Event> eventsBefore(long beforeTime, long beforeSeq, int max, Predicate<Event> keep) {
        long start = historyStart;
        boolean byPlace = false;
        if (beforeSeq > 0) {
            for (Event e : events) {
                if (e.seq() == beforeSeq) {
                    byPlace = true;
                    break;
                }
            }
        }
        List<Event> out = new ArrayList<>();
        boolean past = !byPlace;
        var it = events.descendingIterator();
        while (it.hasNext() && out.size() < max) {
            Event e = it.next();
            if (e.time() < start) continue;
            boolean kept = keep == null || keep.test(e);
            if (byPlace) {
                if (past) {
                    if (kept) out.add(e);
                } else if (e.seq() == beforeSeq) {
                    past = true;
                }
            } else if (kept && (beforeTime <= 0 || e.time() < beforeTime)) {
                out.add(e);
            }
        }
        return out;
    }

    public synchronized List<Event> eventsSince(long time) {
        long from = Math.max(time, historyStart);
        List<Event> out = new ArrayList<>();
        for (Event e : events) if (e.time() >= from) out.add(e);
        return out;
    }

    /**
     * Leaves events from before this time out of what the pages get ({@link HistoryStart}); 0: none. They stay in
     * memory, so a start moved back shows them again.
     */
    public void historyStart(long time) {
        historyStart = time;
    }

    public long historyStart() {
        return historyStart;
    }

    /** Who the log says is playing, and since when. */
    public synchronized Map<String, Long> online() {
        return new LinkedHashMap<>(onlineSince);
    }

    /** When the server last finished starting, if the log says it's running. */
    public synchronized Long startedAt() {
        return startedAt;
    }

    /** The last time each player joined or left, from the history. */
    public synchronized Map<String, Long> lastSeen() {
        Map<String, Long> out = new HashMap<>();
        for (Event e : events) {
            if ((e.kind().equals(JOINED) || e.kind().equals(LEFT)) && e.player() != null) out.put(e.player(), e.time());
        }
        for (String name : onlineSince.keySet()) out.put(name, System.currentTimeMillis());
        return out;
    }
}
