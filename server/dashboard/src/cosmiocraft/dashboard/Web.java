package cosmiocraft.dashboard;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpsConfigurator;
import com.sun.net.httpserver.HttpsParameters;
import com.sun.net.httpserver.HttpsServer;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLParameters;

/**
 * The dashboard's web side: the pages (from the jar, or from a folder while working on them) and a small JSON API.
 * Everything but the login needs a session. Requests that change something must come from the dashboard's own page
 * (a custom header, which another site's page can't send, and the browser's Sec-Fetch-Site and Origin headers).
 */
public final class Web {
    private static final String COOKIE = "__Host-dashboard";
    private static final int MAX_BODY = 16 * 1024;
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html; charset=utf-8", "css", "text/css; charset=utf-8", "js", "text/javascript; charset=utf-8",
        "woff2", "font/woff2", "svg", "image/svg+xml", "png", "image/png", "ico", "image/x-icon", "txt",
        "text/plain; charset=utf-8");
    private static final String CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
        + "font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

    private final Dashboard d;
    private final Path webFolder;
    private HttpServer server;

    public Web(Dashboard dashboard, Path webFolder) {
        this.d = dashboard;
        this.webFolder = webFolder;
    }

    /** Without tls, only on this machine: plain HTTP is for trying the dashboard out. */
    public void start(SSLContext tls) throws IOException {
        InetSocketAddress at = tls == null ? new InetSocketAddress("127.0.0.1", d.config.port)
            : d.config.address.isEmpty() ? new InetSocketAddress(d.config.port)
            : new InetSocketAddress(d.config.address, d.config.port);
        server = open(at, tls);
        server.createContext("/", this::handle);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
    }

    /** The longest a request may take to arrive, in seconds: every request here is at most a server icon. */
    static final String MAX_REQUEST_SECONDS = "30";

    /** The most connections open at once; a browser keeps a handful per page. */
    static final String MAX_CONNECTIONS = "200";

    /**
     * The limits the JDK's web server lacks unless they are set: without them, a device that opens connections and
     * sends a byte on each holds them open for good, and any number of them, before any sign-in. The JDK reads both
     * once, when its server is first used, so they are set here, before that; a value given on the start line
     * (-D) stays. No limit on an answer's time: a backup's download and the live log take as long as they take.
     */
    static void limits() {
        if (System.getProperty("sun.net.httpserver.maxReqTime") == null) {
            System.setProperty("sun.net.httpserver.maxReqTime", MAX_REQUEST_SECONDS);
        }
        if (System.getProperty("jdk.httpserver.maxConnections") == null) {
            System.setProperty("jdk.httpserver.maxConnections", MAX_CONNECTIONS);
        }
    }

    /** The web server at this address, not started yet: with these limits, and with TLS 1.2 and 1.3 when given. */
    static HttpServer open(InetSocketAddress at, SSLContext tls) throws IOException {
        limits();
        if (tls == null) return HttpServer.create(at, 64);
        HttpsServer https = HttpsServer.create(at, 64);
        https.setHttpsConfigurator(new HttpsConfigurator(tls) {
            @Override
            public void configure(HttpsParameters params) {
                SSLParameters p = tls.getDefaultSSLParameters();
                p.setProtocols(new String[] {"TLSv1.3", "TLSv1.2"});
                params.setSSLParameters(p);
            }
        });
        return https;
    }

    private void handle(HttpExchange x) throws IOException {
        try (x) {
            // Caught inside: the exchange is still open, so the page gets the error and not a broken answer.
            try {
                String path = x.getRequestURI().getRawPath();
                headers(x);
                if (path.startsWith("/api/")) {
                    api(x, path.substring(5));
                } else {
                    file(x, path);
                }
            } catch (RuntimeException | IOException e) {
                System.err.println("dashboard: " + e);
                try {
                    boolean signedIn;
                    try {
                        signedIn = loggedIn(x);
                    } catch (RuntimeException unknown) {
                        signedIn = false;
                    }
                    send(x, 500, internal(e, signedIn).toJson());
                } catch (IOException | RuntimeException ignored) {
                    // the answer had already started, or the page is gone
                }
            }
        }
    }

    /**
     * An internal error as the page gets it: with the exception's text for someone signed in, who can act on it, and
     * without it for anyone else (it may name files and folders of the server). The dashboard's log has it either way.
     */
    static Problem internal(Throwable e, boolean signedIn) {
        if (!signedIn) return new Problem("internal.hidden", "Internal error. The dashboard's log has the details.");
        return new Problem("internal", "Internal error: " + e, "detail", String.valueOf(e));
    }

    private static void headers(HttpExchange x) {
        var h = x.getResponseHeaders();
        h.set("Content-Security-Policy", CSP);
        h.set("X-Content-Type-Options", "nosniff");
        h.set("Referrer-Policy", "no-referrer");
        h.set("X-Frame-Options", "DENY");
        h.set("Cross-Origin-Opener-Policy", "same-origin");
        h.set("Cross-Origin-Resource-Policy", "same-origin");
        h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
        h.set("Strict-Transport-Security", "max-age=31536000");
    }

    // ---- files --------------------------------------------------------------------------------------------------

    private void file(HttpExchange x, String path) throws IOException {
        if (!x.getRequestMethod().equals("GET") && !x.getRequestMethod().equals("HEAD")) {
            sendText(x, 405, "Only GET here.");
            return;
        }
        String name = path.equals("/") ? "index.html" : path.substring(1);
        // Every page of the dashboard is index.html; the rest are its files, by name only.
        if (!name.matches("[a-z0-9-]+(/[a-z0-9-]+)*\\.[a-z0-9]+")) name = "index.html";
        byte[] body = read(name);
        if (body == null) {
            sendText(x, 404, "Not found.");
            return;
        }
        String ext = name.substring(name.lastIndexOf('.') + 1);
        x.getResponseHeaders().set("Content-Type", TYPES.getOrDefault(ext, "application/octet-stream"));
        x.getResponseHeaders().set("Cache-Control", ext.equals("woff2") ? "max-age=604800" : "no-cache");
        x.sendResponseHeaders(200, x.getRequestMethod().equals("HEAD") ? -1 : body.length);
        if (!x.getRequestMethod().equals("HEAD")) x.getResponseBody().write(body);
    }

    private byte[] read(String name) throws IOException {
        if (webFolder != null) {
            Path p = webFolder.resolve(name).normalize();
            if (!p.startsWith(webFolder) || !Files.isRegularFile(p)) return null;
            return Files.readAllBytes(p);
        }
        try (InputStream in = Web.class.getResourceAsStream("/web/" + name)) {
            return in == null ? null : in.readAllBytes();
        }
    }

    // ---- the API ------------------------------------------------------------------------------------------------

    /**
     * Answers a request under the API's path. A POST must come from the dashboard's own page. The session's state
     * and the login are open; every other route needs a session, and is named by its method and first path part.
     */
    private void api(HttpExchange x, String route) throws IOException {
        x.getResponseHeaders().set("Cache-Control", "no-store");
        String method = x.getRequestMethod();
        if (method.equals("POST") && !sameSite(x.getRequestHeaders())) {
            send(x, 403, new Problem("request.origin", "The request did not come from the dashboard's page.").toJson());
            return;
        }
        String address = x.getRemoteAddress().getAddress().getHostAddress();

        if (route.equals("session") && method.equals("GET")) {
            send(x, 200, d.logbookPage.session(loggedIn(x)));
            return;
        }
        if (route.equals("login") && method.equals("POST")) {
            login(x, address);
            return;
        }
        if (!loggedIn(x)) {
            send(x, 401, new Problem("login.required", "Not signed in.").toJson());
            return;
        }
        try {
            switch (method + " " + route.replaceAll("/.*", "")) {
                case "POST logout" -> {
                    d.auth.close(cookie(x));
                    x.getResponseHeaders().add("Set-Cookie", COOKIE + "=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0");
                    send(x, 200, Map.of());
                }
                case "GET state" -> send(x, 200, d.logbookPage.sidebar());
                case "GET overview" -> send(x, 200, d.logbookPage.overview());
                case "GET events" -> {
                    Map<String, String> q = query(x);
                    String kinds = blankless(q.get("kinds"));
                    String actions = blankless(q.get("actions"));
                    send(x, 200, d.logbookPage.events(number(q.get("before")), number(q.get("seq")),
                        blankless(q.get("view")), blankless(q.get("find")),
                        kinds == null ? List.of() : List.of(kinds.split(",")),
                        actions == null ? List.of() : List.of(actions.split(",")), !"no".equals(q.get("chat"))));
                }
                case "GET attempts" -> {
                    Map<String, String> q = query(x);
                    send(x, 200, d.playersPage.attempts(blankless(q.get("address")), blankless(q.get("name"))));
                }
                case "GET players" -> send(x, 200, d.playersPage.page(blankless(query(x).get("lang"))));
                case "GET bans" -> send(x, 200, d.playersPage.bans());
                case "GET console" -> {
                    Map<String, String> q = query(x);
                    send(x, 200, d.consolePage.page(number(q.get("after")), number(q.get("run"))));
                }
                case "GET logs" -> send(x, 200, d.consolePage.logFiles());
                case "GET log" -> logFile(x, route.startsWith("log/") ? route.substring("log/".length()) : "",
                    "1".equals(query(x).get("open")));
                case "GET world" -> send(x, 200, d.worldPage.page());
                case "GET health" -> {
                    Map<String, String> q = query(x);
                    send(x, 200, d.healthPage.page("1".equals(q.get("fresh")), blankless(q.get("series")),
                        "week".equals(q.get("range"))));
                }
                case "POST tracking" -> {
                    d.healthPage.track(address);
                    send(x, 200, Map.of("done", true));
                }
                case "GET server" -> send(x, 200, d.serverPage.page(cookie(x)));
                case "GET icon" -> icon(x);
                case "GET authority" -> authority(x);
                case "POST note" -> {
                    d.serverPage.setJoinNote(Json.string(body(x).get("text")), address);
                    send(x, 200, Map.of("done", true));
                }
                case "POST motd" -> {
                    d.serverPage.setMotd(Json.string(body(x).get("motd")), address);
                    send(x, 200, Map.of("done", true));
                }
                case "POST setting" -> {
                    Map<String, Object> b = body(x);
                    Object value = b.get("value");
                    String text = value == null ? null : String.valueOf(value);
                    send(x, 200, d.serverPage.setSetting(Json.string(b.get("key")), text, address));
                }
                case "POST icon" -> {
                    d.serverPage.setIcon(png(x), address);
                    send(x, 200, Map.of("done", true));
                }
                case "POST history" -> {
                    Object start = body(x).get("start");
                    long time = "now".equals(start) ? System.currentTimeMillis()
                        : start instanceof Number n ? n.longValue() : -1;
                    d.serverPage.setHistoryStart(time, address);
                    send(x, 200, Map.of("done", true));
                }
                case "POST sessions" -> {
                    Map<String, Object> b = body(x);
                    String action = Json.string(b.get("action"));
                    if ("endOthers".equals(action)) {
                        send(x, 200, Map.of("ended", d.serverPage.endOtherSessions(cookie(x), address)));
                    } else if ("end".equals(action)) {
                        d.serverPage.endSession(Json.string(b.get("id")), cookie(x), address);
                        send(x, 200, Map.of("ended", 1));
                    } else {
                        throw new RequestError("action.unknown", "Unknown action.");
                    }
                }
                case "POST password" -> {
                    Map<String, Object> b = body(x);
                    Auth.Change change = d.serverPage.changePassword(Json.string(b.get("current")),
                        Json.string(b.get("password")), cookie(x), address);
                    Auth.SignIn checked = change.signIn();
                    switch (checked.outcome()) {
                        case OK -> send(x, 200, Map.of("ended", change.ended()));
                        case WAIT -> send(x, 429, waitProblem(checked).toJson());
                        case BUSY -> send(x, 429, busyProblem().toJson());
                        case NO_PASSWORD -> send(x, 403,
                            new Problem("login.noPassword", "No dashboard password is set.").toJson());
                        case WRONG, LOCKED -> send(x, 403,
                            new Problem("password.wrong", "The current password is incorrect.").toJson());
                    }
                }
                case "GET stream" -> stream(x);
                case "GET backup" -> download(x, route.startsWith("backup/") ? route.substring("backup/".length()) : "");
                case "GET crash" -> {
                    String text = route.startsWith("crash/")
                        ? d.healthPage.crashReport(decode(route.substring(6))) : null;
                    if (text == null) send(x, 404, new Problem("crash.missing", "No such crash report.").toJson());
                    else sendText(x, 200, text);
                }
                case "POST dismiss" -> {
                    d.logbookPage.dismiss(Json.string(body(x).get("key")));
                    send(x, 200, Map.of("done", true));
                }
                case "POST whitelist" -> {
                    d.playersPage.setWhitelist(Boolean.TRUE.equals(body(x).get("on")), address);
                    send(x, 200, Map.of("done", true));
                }
                case "POST players" -> {
                    Map<String, Object> b = body(x);
                    String name = Json.string(b.get("name"));
                    String action = Json.string(b.get("action"));
                    if (name == null || action == null) {
                        throw new RequestError("request.incomplete", "The request needs a name and an action.");
                    }
                    boolean hasAccount = !"none".equals(Json.string(b.get("account")));
                    Players.Done done = switch (action) {
                        case "add" -> d.playersPage.addPlayer(name.strip(), hasAccount, address);
                        case "remove" -> d.playersPage.removePlayer(name.strip(), address);
                        default -> d.playersPage.act(name.strip(), action, Json.string(b.get("reason")),
                            Json.string(b.get("address")), address);
                    };
                    send(x, 200, done.toJson());
                }
                case "POST addresses" -> {
                    Map<String, Object> b = body(x);
                    String target = Json.string(b.get("address"));
                    String action = Json.string(b.get("action"));
                    if (target == null || action == null) {
                        throw new RequestError("request.incomplete", "The request needs an address and an action.");
                    }
                    String reason = Json.string(b.get("reason"));
                    send(x, 200, d.playersPage.address(target.strip(), action, reason, address).toJson());
                }
                case "POST choices" -> {
                    String typed = Json.string(body(x).get("typed"));
                    send(x, 200, d.consolePage.choices(typed == null ? "" : typed));
                }
                case "POST console" -> {
                    String command = Json.string(body(x).get("command"));
                    if (command == null || Rcon.cleanCommand(command).isEmpty()) {
                        throw new RequestError("command.empty", "Empty command.");
                    }
                    try {
                        send(x, 200, Map.of("answer", d.consolePage.command(command, address)));
                    } catch (IOException e) {
                        throw RequestError.of(e);
                    }
                }
                case "POST server" -> {
                    Map<String, Object> b = body(x);
                    String action = Json.string(b.get("action"));
                    Control.Notices notices = Control.Notices.of(Json.string(b.get("soon")), Json.string(b.get("cancelled")));
                    if ("cancel".equals(action)) {
                        send(x, 200, Map.of("done", d.cancel(address)));
                    } else if ("plan".equals(action)) {
                        d.planRestart(b.get("at") instanceof Number n ? n.longValue() : 0, notices, address);
                        send(x, 200, Map.of("done", true));
                    } else if ("unplan".equals(action)) {
                        send(x, 200, Map.of("done", d.unplanRestart(address)));
                    } else if ("update".equals(action) || "update-check".equals(action)) {
                        d.serverPage.packUpdate(action.equals("update") ? "update" : "check", address);
                        send(x, 200, Map.of("done", true));
                    } else if ("release-check".equals(action)) {
                        d.serverPage.checkRelease();
                        send(x, 200, Map.of("done", true));
                    } else if ("maintenance".equals(action)) {
                        d.maintenance(Boolean.TRUE.equals(b.get("on")), address);
                        send(x, 200, Map.of("done", true));
                    } else {
                        d.control(action == null ? "" : action, notices, address);
                        send(x, 200, Map.of("done", true));
                    }
                }
                case "POST backups" -> {
                    d.worldPage.backupNow(address);
                    send(x, 200, Map.of("done", true));
                }
                case "POST world" -> send(x, 200, d.worldPage.action(body(x), address));
                default -> send(x, 404, new Problem("request.route", "Unknown request: " + route, "route", route).toJson());
            }
        } catch (RequestError e) {
            send(x, 400, e.problem().toJson());
        }
    }

    /** Signing in; every attempt that gets as far as the password check is recorded, with its address. */
    private void login(HttpExchange x, String address) throws IOException {
        if (!d.auth.hasPassword()) {
            send(x, 403, new Problem("login.noPassword", "No dashboard password is set.").toJson());
            return;
        }
        String password;
        try {
            password = Json.string(body(x).get("password"));
        } catch (RequestError e) {
            send(x, 400, e.problem().toJson());
            return;
        }
        Auth.SignIn result = d.auth.signIn(address, password == null ? null : password.toCharArray());
        Map<String, Object> from = new LinkedHashMap<>();
        from.put("from", address);
        switch (result.outcome()) {
            case OK -> {
                d.notes.note(null, "signIn", "Signed in from " + address, from);
                String token = d.auth.open(address);
                x.getResponseHeaders().add("Set-Cookie",
                    COOKIE + "=" + token + "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000");
                send(x, 200, Map.of("loggedIn", true));
            }
            case WAIT -> send(x, 429, waitProblem(result).toJson());
            case BUSY -> send(x, 429, busyProblem().toJson());
            case NO_PASSWORD -> send(x, 403, new Problem("login.noPassword", "No dashboard password is set.").toJson());
            case WRONG, LOCKED -> {
                if (result.outcome() == Auth.Outcome.LOCKED) {
                    d.notes.note(null, "lockout", "Sign-in locked for " + address + " after repeated wrong passwords", from);
                } else {
                    d.notes.note(null, "signInFailed", "Wrong password from " + address, from);
                }
                send(x, 403, new Problem("login.wrong", "Incorrect password.").toJson());
            }
        }
    }

    /** The answer to a password sent while its address must wait, at the sign-in and in the password form. */
    private static Problem waitProblem(Auth.SignIn result) {
        long seconds = Math.max(1, result.waitMs() / 1000);
        return new Problem("login.wait", "Too many failed attempts. Retry in " + seconds + " s.", "seconds", seconds);
    }

    private static Problem busyProblem() {
        return new Problem("login.busy", "Another sign-in attempt is still being checked. Retry in a moment.");
    }

    private boolean loggedIn(HttpExchange x) {
        return d.auth.valid(cookie(x), x.getRemoteAddress().getAddress().getHostAddress());
    }

    private static String cookie(HttpExchange x) {
        for (String header : x.getRequestHeaders().getOrDefault("Cookie", List.of())) {
            for (String part : header.split(";")) {
                String p = part.strip();
                if (p.startsWith(COOKIE + "=")) return p.substring(COOKIE.length() + 1);
            }
        }
        return null;
    }

    /**
     * A change must come from the dashboard's own page: its script sends this header, and the browser says where it
     * came from.
     */
    static boolean sameSite(Headers h) {
        if (!"1".equals(h.getFirst("X-Dashboard"))) return false;
        String site = h.getFirst("Sec-Fetch-Site");
        if (site != null && !site.equals("same-origin")) return false;
        String origin = h.getFirst("Origin");
        String host = h.getFirst("Host");
        return origin == null || host == null || origin.equals("https://" + host) || origin.equals("http://" + host);
    }

    // ---- live updates -------------------------------------------------------------------------------------------

    /** Server-sent events: new log lines and logbook entries as they happen, and a heartbeat. */
    private void stream(HttpExchange x) throws IOException {
        x.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
        x.getResponseHeaders().set("Cache-Control", "no-store");
        x.sendResponseHeaders(200, 0);
        BlockingQueue<Object> queue = new ArrayBlockingQueue<>(2000);
        Consumer<Object> listener = o -> {
            if (!queue.offer(o)) queue.clear();
        };
        d.log.listen(listener);
        OutputStream out = x.getResponseBody();
        try {
            // Which run of the dashboard this is: a page that saw another run reads its lines again.
            out.write(("event: hello\ndata: " + Json.write(Map.of("run", d.log.run())) + "\n\n").getBytes(StandardCharsets.UTF_8));
            out.flush();
            long until = System.currentTimeMillis() + 30 * 60_000;
            while (System.currentTimeMillis() < until) {
                Object o = queue.poll(15, TimeUnit.SECONDS);
                String data;
                if (o == null) {
                    out.write(": still here\n\n".getBytes(StandardCharsets.UTF_8));
                } else if (o instanceof LogBook.Line l) {
                    data = "event: line\ndata: " + Json.write(l.toJson()) + "\n\n";
                    out.write(data.getBytes(StandardCharsets.UTF_8));
                } else if (o instanceof LogBook.Event e) {
                    data = "event: logbook\ndata: " + Json.write(e.toJson()) + "\n\n";
                    out.write(data.getBytes(StandardCharsets.UTF_8));
                }
                out.flush();
                if (!loggedIn(x)) break;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException ignored) {
            // the page was closed
        } finally {
            d.log.unlisten(listener);
        }
    }

    private void download(HttpExchange x, String name) throws IOException {
        String wanted = decode(name);
        Backups.Backup b = d.backups.find(Commands.kindOf(wanted), wanted);
        if (b == null || b.world() == null) {
            send(x, 404, new Problem("backup.missing", "No such backup.").toJson());
            return;
        }
        // Of an update's backup, the copy of the world: cosmiocraft-<stamp>-world.tar.gz (or .zip).
        Path file = b.world();
        String as = b.kind().equals("world") ? b.name() : b.name() + "-" + file.getFileName();
        x.getResponseHeaders().set("Content-Type", as.endsWith(".zip") ? "application/zip" : "application/gzip");
        x.getResponseHeaders().set("Content-Disposition", "attachment; filename=\"" + as + "\"");
        long size = Files.size(file);
        x.sendResponseHeaders(200, size);
        try (InputStream in = Files.newInputStream(file)) {
            in.transferTo(x.getResponseBody());
        }
    }

    /**
     * One of the game's log files. open: its text for the browser to show, an archive unpacked; else the file itself
     * to keep. The length is not announced: the game may be writing the file.
     */
    private void logFile(HttpExchange x, String name, boolean open) throws IOException {
        Path file = d.consolePage.logs().find(decode(name));
        if (file == null) {
            send(x, 404, new Problem("log.missing", "No such log file.").toJson());
            return;
        }
        boolean packed = LogFiles.packed(file);
        x.getResponseHeaders().set("Content-Type", open || !packed ? "text/plain; charset=utf-8" : "application/gzip");
        if (!open) {
            x.getResponseHeaders().set("Content-Disposition", "attachment; filename=\"" + file.getFileName() + "\"");
        }
        x.sendResponseHeaders(200, 0);
        if (open) LogFiles.text(file, x.getResponseBody());
        else LogFiles.copy(file, x.getResponseBody());
    }

    /** The server's icon, for the Server page's preview. */
    private void icon(HttpExchange x) throws IOException {
        Path icon = d.serverList.icon();
        if (!Files.isRegularFile(icon)) {
            send(x, 404, new Problem("icon.missing", "No server icon.").toJson());
            return;
        }
        byte[] bytes = Files.readAllBytes(icon);
        x.getResponseHeaders().set("Content-Type", "image/png");
        x.sendResponseHeaders(200, bytes.length);
        x.getResponseBody().write(bytes);
    }

    /** The certificate authority's certificate, for devices to trust. */
    private void authority(HttpExchange x) throws IOException {
        String pem;
        try {
            pem = d.tls.authorityPem();
        } catch (GeneralSecurityException e) {
            pem = null;
        }
        if (pem == null) {
            send(x, 404, new Problem("certificate.own", "The dashboard uses its own certificate (tls.p12).").toJson());
            return;
        }
        byte[] bytes = pem.getBytes(StandardCharsets.US_ASCII);
        x.getResponseHeaders().set("Content-Type", "application/x-x509-ca-cert");
        x.getResponseHeaders().set("Content-Disposition", "attachment; filename=\"cosmiocraft-dashboard-authority.crt\"");
        x.sendResponseHeaders(200, bytes.length);
        x.getResponseBody().write(bytes);
    }

    /** A PNG sent as the request body, as it is. */
    private static byte[] png(HttpExchange x) throws IOException, RequestError {
        String type = x.getRequestHeaders().getFirst("Content-Type");
        if (type == null || !type.toLowerCase(Locale.ROOT).startsWith("image/png")) {
            throw new RequestError("icon.notPng", "The file is not a PNG image.");
        }
        byte[] bytes = x.getRequestBody().readNBytes(ServerList.ICON_MAX_BYTES + 1);
        if (bytes.length > ServerList.ICON_MAX_BYTES) {
            throw new RequestError("icon.large", "The file is too large.", "max", ServerList.ICON_MAX_BYTES / 1024);
        }
        return bytes;
    }

    // ---- plumbing -----------------------------------------------------------------------------------------------

    private static Map<String, Object> body(HttpExchange x) throws IOException, RequestError {
        String type = x.getRequestHeaders().getFirst("Content-Type");
        if (type == null || !type.toLowerCase(Locale.ROOT).startsWith("application/json")) {
            throw new RequestError("request.json", "The request must be JSON.");
        }
        byte[] bytes = x.getRequestBody().readNBytes(MAX_BODY + 1);
        if (bytes.length > MAX_BODY) throw new RequestError("request.large", "The request is too large.");
        try {
            return Json.object(Json.parse(new String(bytes, StandardCharsets.UTF_8)));
        } catch (Json.JsonException e) {
            throw new RequestError("request.json", "The request must be JSON.");
        }
    }

    private static String blankless(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static Map<String, String> query(HttpExchange x) {
        Map<String, String> out = new HashMap<>();
        String q = x.getRequestURI().getRawQuery();
        if (q == null) return out;
        for (String part : q.split("&")) {
            int eq = part.indexOf('=');
            if (eq > 0) out.put(decode(part.substring(0, eq)), decode(part.substring(eq + 1)));
        }
        return out;
    }

    private static String decode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return "";
        }
    }

    private static long number(String s) {
        if (s == null) return 0;
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static void send(HttpExchange x, int status, Object body) throws IOException {
        byte[] bytes = Json.write(body).getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        x.sendResponseHeaders(status, bytes.length);
        x.getResponseBody().write(bytes);
    }

    private static void sendText(HttpExchange x, int status, String text) throws IOException {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
        x.sendResponseHeaders(status, bytes.length);
        x.getResponseBody().write(bytes);
    }
}
