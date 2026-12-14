package io.github.cosmiobeans.cosmiocraft_server.control;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import io.github.cosmiobeans.cosmiocraft_server.files.AtomicFiles;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import io.github.cosmiobeans.cosmiocraft_server.files.ModPaths;
import io.github.cosmiobeans.cosmiocraft_server.files.Writer;
import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Consumer;
import org.slf4j.Logger;

/**
 * Passes the /cosmiocraft commands that change the server to the server dashboard, which runs beside the server and
 * does them with the same code as its pages. The dashboard can start the server again after a stop or a restore; the
 * game cannot, which is why these commands are its and not this mod's.
 *
 * <p>Each request is a file, {@code cosmiocraft/server-mod/requests/<id>.json}; the dashboard answers in
 * {@code cosmiocraft/dashboard/answers/<id>-<n>.json}, numbered from 1, the last one marked final, and rewrites
 * {@code cosmiocraft/dashboard/running.json} every five seconds while it runs. A request goes out only while that file
 * is fresh; one nobody takes within ten seconds is withdrawn, so a command never runs long after it was typed. File
 * work happens on the writer thread; answers reach the asker on the server thread.
 */
public final class DashboardLink {
    private static final Logger LOGGER = LogUtils.getLogger();
    public static final int FORMAT = 1;
    /** running.json is rewritten every 5 s: one older than this means the dashboard is not running. */
    static final long RUNNING_MS = 20_000;
    /** A request no answer has come for in this time is withdrawn. */
    static final long TAKE_MS = 10_000;
    /** The longest a begun job (a backup of a large world) is waited for. */
    static final long JOB_MS = 6 * 3_600_000L;

    /** Who typed the command: the server's console, an operator in game (by name), or a client over RCON. */
    public enum Via {
        CONSOLE("console"), GAME("game"), RCON("rcon");

        final String json;

        Via(String json) {
            this.json = json;
        }
    }

    /** A line of an answer: a text key (cosmiocraft_server.answer.<key>) and its values. */
    public record Line(String key, List<String> values) {
    }

    /** Why the dashboard refused or failed: its code, its English text, and its values by name. */
    public record Problem(String code, String english, Map<String, String> values) {
    }

    /** One answer: its number, whether it is the last, and its lines or its problem. */
    public record Answer(int n, boolean last, List<Line> lines, Problem problem) {
    }

    /** What running.json says: when it was written (ms), and the backups' names for completing commands. */
    public record Running(long time, List<String> backups) {
        static final Running NONE = new Running(0, List.of());
    }

    /** Where a request's answers go. Server thread. */
    public interface Asker {
        void answer(Answer answer);

        /** No answer came: never taken (taken false), or the dashboard stopped before the job's end. */
        void lost(boolean taken);

        /** The request could not be written. */
        void unsent(String problem);
    }

    private static final class Pending {
        final Asker asker;
        final long sent;
        final long order;
        int next = 1;
        long answered;

        Pending(Asker asker, long sent, long order) {
            this.asker = asker;
            this.sent = sent;
            this.order = order;
        }
    }

    private final Path requests;
    private final Path answers;
    private final Path running;
    private final Writer writer;
    private final Consumer<Runnable> onServer;
    private final Map<String, Pending> pending = new ConcurrentHashMap<>();
    private final AtomicLong sentCount = new AtomicLong();
    private volatile Running seen = Running.NONE;

    /** onServer: runs a task on the server thread (dropped when the server is gone). */
    public DashboardLink(ModPaths paths, Writer writer, Consumer<Runnable> onServer) {
        this.requests = paths.requests();
        this.answers = paths.dashboard().resolve("answers");
        this.running = paths.dashboard().resolve("running.json");
        this.writer = writer;
        this.onServer = onServer;
    }

    /** Whether the dashboard wrote running.json in the last 20 seconds. */
    public boolean running(long nowMillis) {
        return nowMillis - seen.time() <= RUNNING_MS;
    }

    /** The backups' names, newest first, as the dashboard last listed them. */
    public List<String> backups() {
        return seen.backups();
    }

    /** Sends a request. Server thread; the file is written on the writer thread. */
    public void send(String action, JsonObject args, Via via, String name, Asker asker) {
        String id = UUID.randomUUID().toString();
        long now = System.currentTimeMillis();
        String text = Json.COMPACT.toJson(request(id, now, action, args, via, name)) + "\n";
        Pending p = new Pending(asker, now, sentCount.incrementAndGet());
        boolean queued = writer.submit(() -> {
            try {
                AtomicFiles.write(requests.resolve(id + ".json"), text);
                pending.put(id, p);
            } catch (IOException e) {
                onServer.accept(() -> asker.unsent(e.toString()));
            }
        });
        if (!queued) {
            asker.unsent("the writer queue is full");
        }
    }

    static JsonObject request(String id, long time, String action, JsonObject args, Via via, String name) {
        JsonObject m = new JsonObject();
        m.addProperty("v", FORMAT);
        m.addProperty("id", id);
        m.addProperty("time", time);
        m.addProperty("action", action);
        m.add("args", args == null ? new JsonObject() : args);
        JsonObject source = new JsonObject();
        source.addProperty("via", via.json);
        if (name != null) {
            source.addProperty("name", name);
        }
        m.add("source", source);
        return m;
    }

    /** Every second on the writer thread: hands new answers to their askers and withdraws what nobody took. */
    public void poll() {
        if (pending.isEmpty()) {
            return;
        }
        long now = System.currentTimeMillis();
        // Answers that came in together go out in the order the commands were typed.
        List<Map.Entry<String, Pending>> waiting = new ArrayList<>(pending.entrySet());
        waiting.sort(Comparator.comparingLong(e -> e.getValue().order));
        for (Map.Entry<String, Pending> entry : waiting) {
            String id = entry.getKey();
            Pending p = entry.getValue();
            boolean ended = false;
            while (!ended) {
                String text;
                try {
                    text = AtomicFiles.read(answers.resolve(id + "-" + p.next + ".json"));
                } catch (IOException e) {
                    break;
                }
                if (text == null) {
                    break;
                }
                Answer answer = answer(text, id, p.next);
                p.next++;
                if (answer == null) {
                    continue; // damaged or of another version: the next one may still be read
                }
                p.answered = now;
                ended = answer.last();
                onServer.accept(() -> p.asker.answer(answer));
            }
            if (!ended) {
                boolean taken = p.answered > 0;
                boolean lost = taken ? !running(now) || now - p.sent > JOB_MS : now - p.sent > TAKE_MS;
                if (lost) {
                    onServer.accept(() -> p.asker.lost(taken));
                    ended = true;
                }
            }
            if (ended) {
                pending.remove(id);
                delete(requests.resolve(id + ".json"));
            }
        }
    }

    /** An answer file's contents, or null when it is not one (another version, another request, damaged). */
    static Answer answer(String text, String id, int n) {
        JsonObject m = Json.parseObject(text);
        if (m == null || Json.integer(m, "v", -1) != FORMAT || !id.equals(Json.string(m, "id"))
                || Json.integer(m, "n", -1) != n) {
            return null;
        }
        boolean last = m.has("final") && m.get("final").isJsonPrimitive() && m.get("final").getAsBoolean();
        List<Line> lines = new ArrayList<>();
        for (JsonElement e : Json.array(m, "lines")) {
            if (!e.isJsonObject()) {
                continue;
            }
            String key = Json.string(e.getAsJsonObject(), "key");
            if (key == null) {
                continue;
            }
            List<String> values = new ArrayList<>();
            for (JsonElement v : Json.array(e.getAsJsonObject(), "values")) {
                values.add(v.isJsonPrimitive() ? v.getAsString() : "");
            }
            lines.add(new Line(key, List.copyOf(values)));
        }
        Problem problem = null;
        JsonObject p = Json.object(m, "problem");
        String code = Json.string(p, "code");
        if (code != null) {
            Map<String, String> values = new LinkedHashMap<>();
            for (Map.Entry<String, JsonElement> v : Json.object(p, "args").entrySet()) {
                values.put(v.getKey(), v.getValue().isJsonPrimitive() ? v.getValue().getAsString() : "");
            }
            String english = Json.string(p, "error");
            problem = new Problem(code, english == null ? code : english, values);
        }
        return new Answer(n, last, List.copyOf(lines), problem);
    }

    /** Every five seconds on the writer thread, with control.json. */
    public void readRunning() {
        try {
            seen = parseRunning(AtomicFiles.read(running));
        } catch (IOException e) {
            seen = Running.NONE;
        }
    }

    static Running parseRunning(String text) {
        JsonObject m = text == null ? null : Json.parseObject(text);
        if (m == null || Json.integer(m, "v", -1) != FORMAT || !m.has("time") || !m.get("time").isJsonPrimitive()) {
            return Running.NONE;
        }
        List<String> backups = new ArrayList<>();
        JsonArray list = Json.array(m, "backups");
        for (JsonElement e : list) {
            if (e.isJsonPrimitive()) {
                backups.add(e.getAsString());
            }
        }
        try {
            return new Running(m.get("time").getAsLong(), List.copyOf(backups));
        } catch (RuntimeException e) {
            return Running.NONE;
        }
    }

    /**
     * At the server's start, on the writer thread: requests left from the last run (the server stopped or restarted
     * before they ended) are deleted. The dashboard ignores them anyway, by their age.
     */
    public void clearOld() {
        pending.clear();
        if (!Files.isDirectory(requests)) {
            return;
        }
        try (DirectoryStream<Path> dir = Files.newDirectoryStream(requests)) {
            for (Path file : dir) {
                delete(file);
            }
        } catch (IOException e) {
            LOGGER.debug("CosmioCraft server tools: cannot list {}: {}", requests, e.toString());
        }
    }

    private static void delete(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            LOGGER.debug("CosmioCraft server tools: cannot delete {}: {}", file, e.toString());
        }
    }
}
