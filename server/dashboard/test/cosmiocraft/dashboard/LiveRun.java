package cosmiocraft.dashboard;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeSet;
import java.util.concurrent.Callable;

/**
 * The dashboard against a server that really runs, started by {@code tools/build-dashboard.py --live <server folder>}
 * while the local test server is up ({@code mods\scripts\testserver.ps1 -Dashboard}). The other tests answer for the
 * game themselves; here the game does: what the pages are sent, the console and its choices, a game rule, a backup, and
 * the {@code /cosmiocraft} commands that go from the game to the dashboard and back. It signs in without a password, by
 * opening a session itself, and leaves the server as it found it.
 */
public final class LiveRun {
    private static final int PATIENCE_S = 20;
    private static final int BACKUP_S = 180;

    private final Dashboard d;
    private final String base;
    private final String cookie;
    private final HttpClient client = HttpClient.newHttpClient();
    private final List<String> failures = new ArrayList<>();
    private int passed;

    private LiveRun(Dashboard dashboard) {
        this.d = dashboard;
        this.base = "http://127.0.0.1:" + dashboard.config.port + "/api/";
        this.cookie = "__Host-dashboard=" + dashboard.auth.open("127.0.0.1");
    }

    public static void main(String[] args) throws Exception {
        Path server = Path.of(args[0]).toAbsolutePath().normalize();
        // Turns RCON on where it is off and writes dashboard.conf where there is none.
        Main.setup(server, 8765, "");
        Dashboard dashboard = new Dashboard(new Config(server));
        dashboard.start();
        new Web(dashboard, null).start(null);
        LiveRun run = new LiveRun(dashboard);
        run.all();
        for (String failure : run.failures) System.out.println("FAILED: " + failure);
        System.out.println("The dashboard on a running server: " + run.passed + " checks passed, " + run.failures.size()
            + " failed.");
        System.exit(run.failures.isEmpty() ? 0 : 1);
    }

    private void all() {
        check("the game answers", () -> until(PATIENCE_S, () -> Boolean.TRUE.equals(get("world").get("running"))));
        for (String page : List.of("state", "overview", "events", "attempts", "players", "bans", "console", "logs", "world",
            "health", "server")) {
            check("the request " + page, () -> !get(page).isEmpty());
        }
        check("nobody gets in without a session", () -> send("GET", "state", null, "").statusCode() == 401);
        check("a request from another page is refused", () -> client.send(HttpRequest.newBuilder(URI.create(base + "console"))
            .header("Cookie", cookie).POST(HttpRequest.BodyPublishers.ofString("{\"command\":\"list\"}")).build(),
            HttpResponse.BodyHandlers.ofString()).statusCode() == 403);
        console();
        rules();
        commands();
        backup();
    }

    private void console() {
        check("the console's answer to list", () -> command("list").startsWith("There are 0 of a max of "));
        check("the choices at the start", () -> choices("").containsAll(List.of("cosmiocraft", "gamerule", "time")));
        check("the choices inside a command", () -> choices("time set ").containsAll(List.of("day", "midnight")));
        check("the choices of the mod's own command", () -> choices("cosmiocraft ").containsAll(
            List.of("status", "restart", "backup", "maintenance")));
        check("a player's command is not offered to the console", () -> !choices("cosmiocraft ").contains("week"));
        check("the fault in a mistyped command", () -> asked("tiem set day").get("fault") instanceof String);
        check("the log file being written", () -> !Json.array(get("logs").get("logs")).isEmpty());
    }

    private void rules() {
        check("a game rule from the World page", () -> {
            String before = rule();
            String other = before.equals("true") ? "false" : "true";
            try {
                post("world", Map.of("action", "rule", "name", "doInsomnia", "value", other));
                return rule().equals(other);
            } finally {
                post("world", Map.of("action", "rule", "name", "doInsomnia", "value", before));
            }
        });
    }

    private String rule() throws Exception {
        String answer = command("gamerule doInsomnia");
        return answer.substring(answer.lastIndexOf(' ') + 1).strip();
    }

    /** From the game to the dashboard and back: the answers to RCON's commands go to the server's log. */
    private void commands() {
        // The dashboard has only just started: its first sign of life may not be written yet.
        check("the mod sees the dashboard", () -> until(PATIENCE_S, () -> !command("cosmiocraft status").contains(
            "not running")));
        check("/cosmiocraft backups", () -> answered("cosmiocraft backups", "newest backups"));
        check("/cosmiocraft status", () -> answered("cosmiocraft status", "world backup"));
        check("/cosmiocraft update", () -> answered("cosmiocraft update", "installed"));
        check("/cosmiocraft logbook", () -> answered("cosmiocraft logbook 5", "console command: cosmiocraft logbook 5"));
        check("/cosmiocraft maintenance on, off", () -> {
            command("cosmiocraft maintenance on");
            boolean on = until(PATIENCE_S, () -> Boolean.TRUE.equals(d.plan.toJson().get("maintenance")));
            command("cosmiocraft maintenance off");
            return on && until(PATIENCE_S, () -> Boolean.FALSE.equals(d.plan.toJson().get("maintenance")));
        });
        check("/cosmiocraft restart in 2h, cancel", () -> {
            command("cosmiocraft restart in 2h");
            boolean planned = until(PATIENCE_S, () -> d.plan.toJson().containsKey("restartAt"));
            command("cosmiocraft restart cancel");
            return planned && until(PATIENCE_S, () -> !d.plan.toJson().containsKey("restartAt"));
        });
    }

    private void backup() {
        check("a backup of the running world, and its deletion", () -> {
            TreeSet<String> before = backups();
            post("backups", Map.of());
            until(5, () -> Boolean.TRUE.equals(get("world").get("busy")));
            if (!until(BACKUP_S, () -> Boolean.FALSE.equals(get("world").get("busy")))) return false;
            TreeSet<String> made = backups();
            made.removeAll(before);
            if (made.size() != 1) throw new IOException("new backups: " + made);
            post("world", Map.of("action", "delete", "kind", "world", "name", made.first()));
            return !backups().contains(made.first());
        });
        check("the world saves by itself again", () -> !command("save-on").isEmpty());
    }

    private TreeSet<String> backups() throws IOException {
        TreeSet<String> names = new TreeSet<>();
        if (!Files.isDirectory(d.config.worldBackups)) return names;
        try (var files = Files.list(d.config.worldBackups)) {
            files.map(file -> file.getFileName().toString()).filter(name -> name.endsWith(".tar.gz")).forEach(names::add);
        }
        return names;
    }

    // ---- asking ----------------------------------------------------------------------------------------------------

    private boolean answered(String command, String expected) throws Exception {
        Path log = d.config.server.resolve("logs").resolve("latest.log");
        long at = Files.size(log);
        String direct = command(command);
        boolean seen = until(PATIENCE_S, () -> {
            byte[] all = Files.readAllBytes(log);
            String text = new String(all, (int) Math.min(at, all.length), (int) Math.max(0, all.length - at),
                StandardCharsets.UTF_8);
            return text.toLowerCase(Locale.ROOT).lines()
                .anyMatch(line -> line.contains("/cosmiocraft: ") && line.contains(expected));
        });
        if (!seen) throw new IOException("no line with \"" + expected + "\" in the log; answered at once: " + direct);
        return true;
    }

    private List<String> choices(String typed) throws Exception {
        List<String> texts = new ArrayList<>();
        for (Object choice : Json.array(asked(typed).get("choices"))) texts.add(Json.string(Json.array(choice).get(0)));
        return texts;
    }

    /** The answer about a typed text; the page asks again while another command runs, and so does this. */
    private Map<String, Object> asked(String typed) throws Exception {
        until(PATIENCE_S, () -> !"busy".equals(post("choices", Map.of("typed", typed)).get("state")));
        Map<String, Object> answer = post("choices", Map.of("typed", typed));
        if (!"ok".equals(answer.get("state"))) throw new IOException("choices for \"" + typed + "\": " + answer);
        return answer;
    }

    private String command(String command) throws Exception {
        return Json.string(post("console", Map.of("command", command)).get("answer"));
    }

    private Map<String, Object> get(String route) throws Exception {
        return read(route, send("GET", route, null, cookie));
    }

    private Map<String, Object> post(String route, Map<String, Object> body) throws Exception {
        return read(route, send("POST", route, Json.write(body), cookie));
    }

    private static Map<String, Object> read(String route, HttpResponse<String> answer) throws IOException {
        if (answer.statusCode() != 200) throw new IOException(route + ": " + answer.statusCode() + " " + answer.body());
        return Json.object(Json.parse(answer.body()));
    }

    private HttpResponse<String> send(String method, String route, String body, String cookies) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create(base + route)).timeout(Duration.ofSeconds(60))
            .header("X-Dashboard", "1").header("Cookie", cookies).header("Content-Type", "application/json")
            .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body))
            .build(), HttpResponse.BodyHandlers.ofString());
    }

    // ---- checking --------------------------------------------------------------------------------------------------

    private void check(String what, Callable<Boolean> check) {
        try {
            if (check.call()) {
                passed++;
                System.out.println("  " + what);
            } else {
                failures.add(what);
            }
        } catch (Exception e) {
            failures.add(what + ": " + e.getMessage());
        }
    }

    private static boolean until(int seconds, Callable<Boolean> done) throws Exception {
        long end = System.nanoTime() + seconds * 1_000_000_000L;
        while (true) {
            if (done.call()) return true;
            if (System.nanoTime() > end) return false;
            Thread.sleep(250);
        }
    }
}
