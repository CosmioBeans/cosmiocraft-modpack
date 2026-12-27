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
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * The installed release of the pack (from the updater's files) and the newest one on GitHub. GitHub is only asked
 * for the repository's latest public release: by the dashboard itself once an hour, when the Server page is read
 * and the answer is older than ten minutes, and when the owner asks from that page.
 */
public final class Pack {
    /** One request for a repository's latest release. */
    interface GitHub {
        Reply latest(String repo) throws IOException, InterruptedException;
    }

    /** GitHub's answer: the HTTP status and the text. */
    record Reply(int status, String body) {
    }

    /**
     * An answer older than this is asked for again when the Server page is read, so the page offers a release
     * within minutes of its publication. An open page then asks six times an hour, of the 60 GitHub answers an
     * address without an account.
     */
    static final long FRESH_MS = 600_000;
    /** The owner's own request asks whatever the answer's age, unless it is younger than this. */
    static final long AGAIN_MS = 30_000;

    private final Path server;
    private final GitHub github;
    private final LongSupplier clock;
    private Map<String, Object> latest;
    private long checkedAt;
    private Problem checkError;

    public Pack(Path server) {
        this(server, new Api(), System::currentTimeMillis);
    }

    /** With the tests' GitHub and clock. */
    Pack(Path server, GitHub github, LongSupplier clock) {
        this.server = server;
        this.github = github;
        this.clock = clock;
    }

    /** GitHub's own API, asked without an account. */
    private static final class Api implements GitHub {
        private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8))
            .followRedirects(HttpClient.Redirect.NORMAL).build();

        @Override
        public Reply latest(String repo) throws IOException, InterruptedException {
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.github.com/repos/" + repo + "/releases/latest"))
                .timeout(Duration.ofSeconds(10)).header("Accept", "application/vnd.github+json")
                .header("User-Agent", "CosmioCraft-server-dashboard").GET().build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            return new Reply(res.statusCode(), res.body());
        }
    }

    Map<String, Object> release() {
        Path file = server.resolve("cosmiocraft").resolve("release").resolve("pack").resolve("release.json");
        try {
            return Json.object(Json.parse(Files.readString(file, StandardCharsets.UTF_8)));
        } catch (IOException | RuntimeException e) {
            return Map.of();
        }
    }

    /** The release an update downloaded while the server ran, which goes in at the server's next start; or null. */
    String pending() {
        try {
            Path ready = server.resolve("cosmiocraft").resolve("pending").resolve("ready");
            for (String line : Files.readAllLines(ready, StandardCharsets.UTF_8)) {
                if (line.startsWith("version=")) return line.substring(8).strip();
            }
        } catch (IOException ignored) {
            // none waits
        }
        return null;
    }

    String installed() {
        try {
            for (String line : Files.readAllLines(server.resolve("cosmiocraft").resolve("state"), StandardCharsets.UTF_8)) {
                if (line.startsWith("version=")) return line.substring(8).strip();
            }
        } catch (IOException ignored) {
            // not installed by the updater
        }
        return Json.string(release().get("version"));
    }

    /** The newest release as a check found it: the tests name it, without asking GitHub. */
    synchronized void latest(String version) {
        Map<String, Object> l = new LinkedHashMap<>();
        l.put("version", version);
        latest = l;
        checkedAt = clock.getAsLong();
    }

    public synchronized Map<String, Object> status(boolean ask) {
        Map<String, Object> release = release();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", Json.string(release.getOrDefault("name", "CosmioCraft")));
        m.put("installed", installed());
        String pending = pending();
        if (pending != null) m.put("pending", pending);
        m.put("minecraft", Json.string(release.get("minecraft")));
        m.put("neoforge", Json.string(Json.object(release.get("neoforge")).get("version")));
        String repo = repository(release);
        if (repo != null) {
            m.put("repository", repo);
            if (ask && clock.getAsLong() - checkedAt > FRESH_MS) check(repo);
        }
        if (latest != null) m.put("latest", latest);
        if (checkedAt > 0) m.put("checked", checkedAt);
        if (checkError != null) m.put("checkError", checkError.toJson());
        return m;
    }

    /**
     * Asks GitHub now, on the owner's word from the Server page. An answer younger than half a minute stays, so
     * a button pressed over and over asks twice a minute at most.
     */
    public synchronized void checkNow() {
        String repo = repository(release());
        if (repo != null && clock.getAsLong() - checkedAt > AGAIN_MS) check(repo);
    }

    /** The repository the installed release names, as owner/name; null without one. */
    private static String repository(Map<String, Object> release) {
        String repo = Json.string(release.get("repository"));
        return repo != null && repo.matches("[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+") ? repo : null;
    }

    private void check(String repo) {
        checkedAt = clock.getAsLong();
        try {
            Reply res = github.latest(repo);
            if (res.status() != 200) {
                checkError = new Problem("github.status", "GitHub returned HTTP " + res.status() + ".",
                    "status", res.status());
                return;
            }
            Map<String, Object> r = Json.object(Json.parse(res.body()));
            String tag = Json.string(r.get("tag_name"));
            if (tag == null) return;
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("version", tag.startsWith("v") ? tag.substring(1) : tag);
            // Read into headings, paragraphs and lists; absent for a release without notes.
            List<Map<String, Object>> notes = ReleaseNotes.parse(Json.string(r.get("body")));
            if (notes != null) l.put("notes", notes);
            l.put("url", Json.string(r.get("html_url")));
            String published = Json.string(r.get("published_at"));
            if (published != null) l.put("published", Instant.parse(published).toEpochMilli());
            latest = l;
            checkError = null;
        } catch (IOException | RuntimeException e) {
            checkError = new Problem("github.unreachable", "GitHub is unreachable.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Whether version a is older than b (x.y.z). */
    public static boolean older(String a, String b) {
        if (a == null || b == null) return false;
        String[] x = a.split("[.-]");
        String[] y = b.split("[.-]");
        for (int i = 0; i < 3; i++) {
            int p = i < x.length ? number(x[i]) : 0;
            int q = i < y.length ? number(y[i]) : 0;
            if (p != q) return p < q;
        }
        return false;
    }

    private static int number(String s) {
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
