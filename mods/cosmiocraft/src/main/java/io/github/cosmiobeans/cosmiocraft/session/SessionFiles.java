package io.github.cosmiobeans.cosmiocraft.session;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft.pack.PackRelease;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AccessDeniedException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * The files in {@code <game folder>/cosmiocraft/sessions/} (docs/session-files.md): one JSON file per session, the
 * newest {@value #KEEP} kept; {@code breadcrumb.json} with the game's phase; and {@code live.jsonl}, a line every 2 s
 * while the app's {@code live.request} file exists. Every whole file is written to a temporary file and moved into
 * place, so a reader never sees half of one.
 */
public final class SessionFiles {
    public static final String FOLDER = "cosmiocraft/sessions";
    public static final int KEEP = 30;
    public static final String BREADCRUMB = "breadcrumb.json";
    public static final String LIVE_REQUEST = "live.request";
    public static final String LIVE = "live.jsonl";
    public static final String TEST_REQUEST = "test.request";
    /** live.jsonl starts again once it is this long, so a forgotten request can't fill the disk. */
    public static final long LIVE_MAX_BYTES = 1024 * 1024;
    private static final Pattern SESSION_FILE = Pattern.compile("session-\\d{8}-\\d{6}(-\\d+)?\\.json");
    private static final DateTimeFormatter ID_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().serializeNulls().create();

    private final Path folder;

    public SessionFiles(Path folder) {
        this.folder = folder;
    }

    public Path folder() {
        return folder;
    }

    /** A new session's id, "session-20261210-140305", made unique within the folder. */
    public String newSessionId(ZonedDateTime started) {
        String base = "session-" + started.format(ID_TIME);
        String id = base;
        for (int n = 2; Files.exists(sessionFile(id)); n++) {
            id = base + "-" + n;
        }
        return id;
    }

    public Path sessionFile(String id) {
        return folder.resolve(id + ".json");
    }

    /** Writes a whole file: to a temporary file first, then moved over the old one. */
    public void write(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Path temporary = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(temporary, text, StandardCharsets.UTF_8);
        for (int attempt = 1; ; attempt++) {
            try {
                try {
                    Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                } catch (AtomicMoveNotSupportedException e) {
                    Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
                }
                return;
            } catch (AccessDeniedException e) {
                // Windows refuses to replace a file another program holds open (the app reading it, a virus
                // scanner); that reader is done soon. The last write of a session marks a clean exit, so it waits.
                if (attempt >= 5) {
                    Files.deleteIfExists(temporary);
                    throw e;
                }
                try {
                    Thread.sleep(50L * attempt);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw e;
                }
            }
        }
    }

    /** The session files, oldest first. */
    public List<Path> sessionFiles() throws IOException {
        List<Path> files = new ArrayList<>();
        if (!Files.isDirectory(folder)) {
            return files;
        }
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(folder)) {
            for (Path file : stream) {
                if (SESSION_FILE.matcher(file.getFileName().toString()).matches()) {
                    files.add(file);
                }
            }
        }
        files.sort((a, b) -> sortKey(a).compareTo(sortKey(b)));
        return files;
    }

    /** "session-20261210-140305-2.json" sorts after "session-20261210-140305.json". */
    private static String sortKey(Path file) {
        String name = file.getFileName().toString();
        String stem = name.substring(0, name.length() - ".json".length());
        String[] parts = stem.split("-");
        String n = parts.length > 3 ? parts[3] : "1";
        return parts[1] + parts[2] + "-" + "0".repeat(Math.max(0, 6 - n.length())) + n;
    }

    /** Deletes the oldest session files until {@code keep} are left. */
    public void prune(int keep) throws IOException {
        List<Path> files = sessionFiles();
        for (int i = 0; i < files.size() - keep; i++) {
            Files.deleteIfExists(files.get(i));
        }
    }

    public boolean liveRequested() {
        return Files.exists(folder.resolve(LIVE_REQUEST));
    }

    /** Whether the app asks for a fixed test. The request is taken: one file starts one test. */
    public boolean takeTestRequest() throws IOException {
        return Files.deleteIfExists(folder.resolve(TEST_REQUEST));
    }

    /** Empties live.jsonl, as a new request starts. */
    public void startLive() throws IOException {
        write(folder.resolve(LIVE), "");
    }

    /** Adds one line to live.jsonl; past {@link #LIVE_MAX_BYTES} the file starts again with this line. */
    public void appendLive(String line) throws IOException {
        Path file = folder.resolve(LIVE);
        Files.createDirectories(folder);
        if (Files.exists(file) && Files.size(file) > LIVE_MAX_BYTES) {
            write(file, line);
            return;
        }
        Files.writeString(file, line, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    public Optional<JsonObject> readBreadcrumb() {
        return PackRelease.readObject(folder.resolve(BREADCRUMB));
    }

    public void writeBreadcrumb(JsonObject breadcrumb) throws IOException {
        write(folder.resolve(BREADCRUMB), GSON.toJson(breadcrumb) + "\n");
    }

    /**
     * The breadcrumb: where the game is, so the app can tell where a game that closed without a clean exit stopped.
     *
     * @param phase "loading", "title screen", "joining", "in world" or "clean exit"
     * @param where while joining or in a world, the server's name in the server list or "singleplayer"; else null
     */
    public static JsonObject breadcrumb(String session, String phase, String where, ZonedDateTime since, long pid) {
        JsonObject crumb = new JsonObject();
        crumb.addProperty("format", SessionReport.FORMAT);
        crumb.addProperty("session", session);
        crumb.addProperty("phase", phase);
        crumb.addProperty("where", where);
        crumb.addProperty("since", SessionReport.time(since));
        crumb.addProperty("pid", pid);
        return crumb;
    }
}
