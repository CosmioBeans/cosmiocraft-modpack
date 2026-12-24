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
import java.util.Map;

/**
 * The installed release of the pack (from the updater's files) and the newest one on GitHub, asked at most once an
 * hour. GitHub is only asked for the repository's public release list.
 */
public final class Pack {
    private static final long CHECK_EVERY_MS = 3_600_000;

    private final Path server;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8))
        .followRedirects(HttpClient.Redirect.NORMAL).build();
    private Map<String, Object> latest;
    private long checkedAt;
    private Problem checkError;

    public Pack(Path server) {
        this.server = server;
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
        checkedAt = System.currentTimeMillis();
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
        String repo = Json.string(release.get("repository"));
        if (repo != null && repo.matches("[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+")) {
            m.put("repository", repo);
            if (ask && System.currentTimeMillis() - checkedAt > CHECK_EVERY_MS) check(repo);
        }
        if (latest != null) m.put("latest", latest);
        if (checkError != null) m.put("checkError", checkError.toJson());
        return m;
    }

    private void check(String repo) {
        checkedAt = System.currentTimeMillis();
        HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.github.com/repos/" + repo + "/releases/latest"))
            .timeout(Duration.ofSeconds(10)).header("Accept", "application/vnd.github+json")
            .header("User-Agent", "CosmioCraft-server-dashboard").GET().build();
        try {
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() != 200) {
                checkError = new Problem("github.status", "GitHub returned HTTP " + res.statusCode() + ".",
                    "status", res.statusCode());
                return;
            }
            Map<String, Object> r = Json.object(Json.parse(res.body()));
            String tag = Json.string(r.get("tag_name"));
            if (tag == null) return;
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("version", tag.startsWith("v") ? tag.substring(1) : tag);
            l.put("notes", Json.string(r.get("body")));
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
