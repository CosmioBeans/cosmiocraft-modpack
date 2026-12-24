package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.Comparator;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Requests typed as /cosmiocraft commands in the server's console, over RCON or by operators in game. CosmioCraft
 * server tools writes each one to {@code cosmiocraft/server-mod/requests/<id>.json}; the dashboard takes it within a
 * second and runs it with the same code as its pages ({@link Commands}), so the one-at-a-time rules, the updater's
 * lock and the logbook apply alike. Requests run one after another in the order they were typed, so "maintenance on"
 * and "off", or a stop and its call-off, end the way they were meant to; each handler only begins long work. Answers
 * go to {@code cosmiocraft/dashboard/answers/<id>-<n>.json}, which the mod turns into text in the language of whoever
 * asked: a short job answers once, a long one (a backup) when it begins and again when it ends. running.json,
 * rewritten every five seconds, tells the mod whether anyone would take a request.
 *
 * <p>Each folder has one writer: the mod writes and deletes requests, the dashboard writes and deletes answers. A
 * request older than eight seconds is never run, since the mod has given up on it or soon will, and a request that
 * already has an answer is not run again after the dashboard restarts.
 */
public final class Requests {
    static final int VERSION = 1;
    /**
     * The server mod withdraws a request nobody answered within ten seconds and tells the asker it was not taken:
     * one older than this is never run, so a command reported as not taken never runs after all.
     */
    static final long MAX_AGE_MS = 8_000;
    static final long KEEP_ANSWERS_MS = 10 * 60_000;
    static final Pattern ID = Pattern.compile("[A-Za-z0-9-]{8,64}");
    private static final Pattern ANSWER = Pattern.compile("([A-Za-z0-9-]{8,64})-(\\d{1,4})\\.json");
    private static final Pattern FROM = Pattern.compile("(console|game|rcon):(.*)");

    /** Runs one request; throws when it is refused or fails, and the problem becomes the answer. */
    public interface Handler {
        void handle(Request request, Reply reply) throws RequestError;
    }

    /**
     * One request: the action, its values, and who asked: via "console" (the server's own console), "game" (an
     * operator in game, by name) or "rcon".
     */
    public record Request(String id, long time, String action, Map<String, Object> args, String via, String by) {
        /** Who asked, as the action notes record it: "console:", "game:<name>" or "rcon:" ({@link #who}). */
        public String from() {
            return via + ":" + (via.equals("game") && by != null ? by : "");
        }

        public String text(String name) {
            return Json.string(args.get(name));
        }

        public long number(String name) {
            return args.get(name) instanceof Number n ? n.longValue() : 0;
        }

        public boolean flag(String name) {
            return Boolean.TRUE.equals(args.get(name));
        }
    }

    /** A line of an answer: a text key of the mod's language files (cosmiocraft_server.answer.<key>) and its values. */
    public record Line(String key, List<String> values) {
        public static Line of(String key, Object... values) {
            List<String> v = new ArrayList<>();
            for (Object o : values) v.add(String.valueOf(o));
            return new Line(key, List.copyOf(v));
        }
    }

    /** Where a request's answers go. Each answer is a new file, so the mod sees each one exactly once. */
    public final class Reply {
        private final String id;
        private int n;
        private boolean ended;

        Reply(String id) {
            this.id = id;
        }

        /** Sends lines; last: nothing more follows. */
        public synchronized void send(boolean last, List<Line> lines) {
            Map<String, Object> m = head(last);
            m.put("ok", true);
            List<Object> out = new ArrayList<>();
            for (Line l : lines) {
                Map<String, Object> line = new LinkedHashMap<>();
                line.put("key", l.key());
                line.put("values", l.values());
                out.add(line);
            }
            m.put("lines", out);
            write(m);
        }

        public void send(boolean last, Line... lines) {
            send(last, List.of(lines));
        }

        /** Ends the request with a problem: its code (which the mod words when it knows it) and its English text. */
        public synchronized void fail(Problem problem) {
            Map<String, Object> m = head(true);
            m.put("ok", false);
            m.put("problem", problem.toJson());
            write(m);
        }

        public synchronized boolean ended() {
            return ended;
        }

        synchronized boolean unanswered() {
            return n == 0;
        }

        private Map<String, Object> head(boolean last) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("v", VERSION);
            m.put("id", id);
            m.put("n", ++n);
            m.put("time", System.currentTimeMillis());
            m.put("final", last);
            if (last) ended = true;
            return m;
        }

        private void write(Map<String, Object> answer) {
            try {
                Files.createDirectories(answers);
                Path file = answers.resolve(id + "-" + answer.get("n") + ".json");
                Path temp = answers.resolve(id + "-" + answer.get("n") + ".json.tmp");
                Files.writeString(temp, Json.write(answer) + "\n", StandardCharsets.UTF_8);
                FileReplace.move(temp, file);
            } catch (IOException e) {
                System.err.println("dashboard: writing the answer to a /cosmiocraft request failed: " + e.getMessage());
            }
        }
    }

    private final Path inbox;
    private final Path answers;
    private final Path running;
    private final Handler handler;
    /** The ids already taken, while their request files are there. */
    private final Set<String> taken = ConcurrentHashMap.newKeySet();
    private final ExecutorService runner = Executors.newSingleThreadExecutor(Thread.ofVirtual().name("request").factory());

    /** server: the server folder; data: the dashboard's own folder (cosmiocraft/dashboard). */
    public Requests(Path server, Path data, Handler handler) {
        this.inbox = server.resolve("cosmiocraft").resolve("server-mod").resolve("requests");
        this.answers = data.resolve("answers");
        this.running = data.resolve("running.json");
        this.handler = handler;
    }

    /** Takes the requests that came in, answered one after another, and drops answers older than ten minutes. */
    public void poll() {
        long now = System.currentTimeMillis();
        pruneAnswers(now);
        if (!Files.isDirectory(inbox)) {
            taken.clear();
            return;
        }
        Set<String> present = new HashSet<>();
        List<Request> fresh = new ArrayList<>();
        try (DirectoryStream<Path> dir = Files.newDirectoryStream(inbox, "*.json")) {
            for (Path file : dir) {
                String name = file.getFileName().toString();
                String id = name.substring(0, name.length() - ".json".length());
                if (!ID.matcher(id).matches()) continue;
                present.add(id);
                if (taken.contains(id)) continue;
                Request r = read(file, id);
                if (r == null) continue; // unreadable or of another version; the mod drops it when nobody answers
                taken.add(id);
                if (Math.abs(now - r.time()) <= MAX_AGE_MS && !answered(id)) fresh.add(r);
            }
        } catch (IOException e) {
            return;
        }
        taken.retainAll(present);
        fresh.sort(Comparator.comparingLong(Request::time).thenComparing(Request::id));
        for (Request r : fresh) {
            Reply reply = new Reply(r.id());
            runner.execute(() -> run(r, reply));
        }
    }

    private void run(Request r, Reply reply) {
        try {
            handler.handle(r, reply);
        } catch (RequestError e) {
            reply.fail(e.problem());
        } catch (RuntimeException e) {
            reply.fail(new Problem("internal", "The dashboard failed: " + e));
        }
        // A handler that answered nothing still ends the request, so the mod never waits for it.
        if (reply.unanswered()) reply.send(true, List.of());
    }

    /** A request file in version 1, or null. */
    static Request read(Path file, String id) {
        try {
            Map<String, Object> m = Json.object(Json.parse(Files.readString(file, StandardCharsets.UTF_8)));
            if (Json.number(m.get("v")) != VERSION || !id.equals(m.get("id"))) return null;
            String action = Json.string(m.get("action"));
            Map<String, Object> source = Json.object(m.get("source"));
            String via = Json.string(source.get("via"));
            if (action == null || !action.matches("[a-z]{1,32}") || via == null || !FROM.matcher(via + ":").matches()) {
                return null;
            }
            String by = Json.string(source.get("name"));
            if (by != null && !by.matches("[A-Za-z0-9_.-]{1,32}")) by = null;
            return new Request(id, Json.number(m.get("time")), action, Json.object(m.get("args")), via, by);
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private boolean answered(String id) {
        if (!Files.isDirectory(answers)) return false;
        try (DirectoryStream<Path> dir = Files.newDirectoryStream(answers, id + "-*.json")) {
            return dir.iterator().hasNext();
        } catch (IOException e) {
            return false;
        }
    }

    private void pruneAnswers(long now) {
        if (!Files.isDirectory(answers)) return;
        try (DirectoryStream<Path> dir = Files.newDirectoryStream(answers)) {
            for (Path file : dir) {
                String name = file.getFileName().toString();
                if (!ANSWER.matcher(name).matches() && !name.endsWith(".json.tmp")) continue;
                try {
                    if (now - Files.getLastModifiedTime(file).toMillis() > KEEP_ANSWERS_MS) Files.deleteIfExists(file);
                } catch (IOException ignored) {
                    // the next poll tries again
                }
            }
        } catch (IOException ignored) {
            // the next poll tries again
        }
    }

    /** Rewrites running.json: the time, this process, and what the mod may show or suggest (extra). */
    public void heartbeat(Map<String, Object> extra) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("v", VERSION);
        m.put("time", System.currentTimeMillis());
        m.put("pid", ProcessHandle.current().pid());
        m.putAll(extra);
        try {
            Files.createDirectories(running.getParent());
            Path temp = running.resolveSibling("running.json.tmp");
            Files.writeString(temp, Json.write(m) + "\n", StandardCharsets.UTF_8);
            FileReplace.move(temp, running);
        } catch (IOException e) {
            System.err.println("dashboard: writing running.json failed: " + e.getMessage());
        }
    }

    /** At the dashboard's end: the mod stops sending requests at once instead of after 20 s. */
    public void stopped() {
        try {
            Files.deleteIfExists(running);
        } catch (IOException ignored) {
            // the mod goes by the file's time then
        }
    }

    /** Who asked, in the English of actions.tsv: "server console", "CosmioBeans in game", "RCON". */
    static String whoEnglish(String via, String by) {
        return switch (via) {
            case "console" -> "server console";
            case "game" -> (by == null ? "an operator" : by) + " in game";
            default -> "RCON";
        };
    }

    /**
     * Turns a request's "from" ({@link Request#from}) in an action's detail into who asked: "via" (console, game or
     * rcon) and "by" (the operator's name). Any other "from" is an address and stays as it is.
     */
    static void who(Map<String, Object> detail) {
        if (!(detail.get("from") instanceof String s)) return;
        Matcher m = FROM.matcher(s);
        if (!m.matches()) return;
        detail.remove("from");
        detail.put("via", m.group(1));
        if (!m.group(2).isEmpty()) detail.put("by", m.group(2));
    }
}
