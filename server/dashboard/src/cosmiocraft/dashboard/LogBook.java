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
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/**
 * The server's log, read as a logbook: who joined and left, who couldn't get in and why, deaths, advancements, chat,
 * lag, starts, stops and crashes. It reads the dated .log.gz files the game keeps in logs/ for the history, then
 * follows logs/latest.log as the game writes it. The newest lines are also kept as they are, for the console.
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

    /** Why a join was refused, from the game's message. */
    public static final String WHITELIST = "whitelist", NO_NEOFORGE = "neoforge", MODS = "mods",
        VERSION = "version", BANNED = "banned", VERIFY = "verify", OTHER = "other";

    private static final int KEEP_LINES = 4000;
    private static final int KEEP_EVENTS = 30_000;
    private static final int HISTORY_DAYS = 60;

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
    private static final Pattern LOGGED_IN =
        Pattern.compile("^(\\S+)\\[/?([^\\]]*)\\] logged in with entity id \\d+ at \\(([-\\d.E]+), ([-\\d.E]+), ([-\\d.E]+)\\)");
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

    private final Path logs;
    private final ZoneId zone;
    private final Set<String> knownNames = ConcurrentHashMap.newKeySet();
    private final ArrayDeque<Line> lines = new ArrayDeque<>();
    private final ArrayDeque<Event> events = new ArrayDeque<>();
    private final Map<String, Long> onlineSince = new LinkedHashMap<>();
    private final Map<String, String[]> pendingLogin = new HashMap<>();
    private final List<Consumer<Object>> listeners = new CopyOnWriteArrayList<>();
    /** Lines and events read while following the log, handed to the listeners once the lock is let go. */
    private final List<Object> outbox = new ArrayList<>();
    private long seq;
    private boolean live;
    private Long startedAt;
    private Line last;

    // Following latest.log
    private Object fileKey;
    private long position;
    private final StringBuilder partial = new StringBuilder();

    public LogBook(Path serverFolder, ZoneId zone) {
        this.logs = serverFolder.resolve("logs");
        this.zone = zone;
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
            try (InputStream in = new GZIPInputStream(Files.newInputStream(p));
                 BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String raw;
                while ((raw = r.readLine()) != null) take(raw, false);
            } catch (IOException ignored) {
                // a damaged archive: skip it
            }
            // Each archive is one run of the server; a run that ended without "Stopping server" crashed or was killed.
            closeSessions(last == null ? 0 : last.time());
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
                    // The game started again and began a new latest.log.
                    if (fileKey != null) closeSessions(last == null ? System.currentTimeMillis() : last.time());
                    fileKey = key;
                    position = 0;
                    partial.setLength(0);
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

    private void add(Event e) {
        events.addLast(e);
        while (events.size() > KEEP_EVENTS) events.pollFirst();
        if (live) outbox.add(e);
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
        if ((m = LOST.matcher(text)).find() && !logger.contains("ServerGamePacketListener")) {
            return refused(time, m.group(1), m.group(2));
        }
        if (!logger.contains("MinecraftServer") && !logger.contains("PlayerList")) return null;

        if ((m = CHAT_LINE.matcher(text)).matches()) {
            return event(time, CHAT, m.group(1), m.group(2), Map.of());
        }
        if ((m = JOIN.matcher(text)).matches()) {
            String name = m.group(1);
            knownNames.add(name);
            onlineSince.put(name, time);
            Map<String, Object> detail = new LinkedHashMap<>();
            String[] login = pendingLogin.remove(name);
            if (login != null) {
                String address = login[0];
                int colon = address.lastIndexOf(':');
                if (colon > 0 && address.indexOf(':') == colon) address = address.substring(0, colon);
                detail.put("address", address);
            }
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
        if (address != null) {
            int colon = address.lastIndexOf(':');
            if (colon > 0 && address.indexOf(':') == colon) address = address.substring(0, colon);
        }
        String why = why(reason);
        // A player who closes the game while it's still connecting, or a time-out, isn't news.
        if (why.equals(OTHER) && (reason.equals("Disconnected") || reason.startsWith("Timed out")) && name != null) {
            return null;
        }
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("why", why);
        detail.put("message", reason);
        if (address != null) detail.put("address", address);
        if (name == null || name.isEmpty() || name.equals("null")) {
            return event(time, SCANNER, null, reason, detail);
        }
        return event(time, REFUSED, name, reason, detail);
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

    /** The server stopped (a new log, or the end of an archive): nobody is playing any more. */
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
        all.sort((a, b) -> Long.compare(a.time(), b.time()));
        events.clear();
        events.addAll(all.size() > KEEP_EVENTS ? all.subList(all.size() - KEEP_EVENTS, all.size()) : all);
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

    /** Events from newest to oldest, older than {@code before} (0: the newest), at most {@code max}. */
    public synchronized List<Event> eventsBefore(long beforeTime, int max) {
        List<Event> out = new ArrayList<>();
        var it = events.descendingIterator();
        while (it.hasNext() && out.size() < max) {
            Event e = it.next();
            if (beforeTime <= 0 || e.time() < beforeTime) out.add(e);
        }
        return out;
    }

    public synchronized List<Event> eventsSince(long time) {
        List<Event> out = new ArrayList<>();
        for (Event e : events) if (e.time() >= time) out.add(e);
        return out;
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
