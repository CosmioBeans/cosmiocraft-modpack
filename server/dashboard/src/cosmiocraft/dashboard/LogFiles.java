package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/**
 * The game's log files in the server's {@code logs} folder, for the Console page: {@code latest.log}, which the game
 * writes now, and the dated archives it leaves at each start and at midnight ({@code 2026-12-26-1.log.gz}). Only these
 * are listed and served: no other file of the folder, such as {@code debug.log}, and nothing a link leads to.
 */
final class LogFiles {
    static final String LATEST = "latest.log";
    private static final Pattern ARCHIVE = Pattern.compile("(\\d{4}-\\d{2}-\\d{2})-(\\d{1,4})\\.log\\.gz");
    /** The most archives listed, the newest ones. */
    static final int MOST = 400;

    /** A log file. day: the archive's date as the game names it, null for latest.log; part: its number on that day. */
    record LogFile(String name, String day, int part, long size, long changed) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", name);
            if (day != null) {
                m.put("day", day);
                m.put("part", part);
            }
            m.put("size", size);
            m.put("changed", changed);
            return m;
        }
    }

    private final Path logs;

    LogFiles(Path server) {
        this.logs = server.resolve("logs");
    }

    /** latest.log first, then the archives from the newest day and part to the oldest. */
    List<LogFile> list() {
        List<LogFile> archives = new ArrayList<>();
        if (Files.isDirectory(logs)) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(logs, "*.log.gz")) {
                for (Path p : dir) {
                    LogFile file = read(p);
                    if (file != null) archives.add(file);
                }
            } catch (IOException ignored) {
                // a folder that can't be read lists no archives
            }
        }
        archives.sort(Comparator.comparing(LogFile::day).thenComparingInt(LogFile::part).reversed());
        List<LogFile> out = new ArrayList<>();
        LogFile latest = read(logs.resolve(LATEST));
        if (latest != null) out.add(latest);
        out.addAll(archives.subList(0, Math.min(archives.size(), MOST)));
        return out;
    }

    /** The file of this name when it is one of the game's logs, else null. */
    Path find(String name) {
        if (name == null || !(name.equals(LATEST) || ARCHIVE.matcher(name).matches())) return null;
        Path file = logs.resolve(name);
        return Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS) ? file : null;
    }

    private static LogFile read(Path file) {
        String name = file.getFileName().toString();
        Matcher m = ARCHIVE.matcher(name);
        boolean archive = m.matches();
        if (!archive && !name.equals(LATEST)) return null;
        try {
            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) return null;
            return new LogFile(name, archive ? m.group(1) : null, archive ? Integer.parseInt(m.group(2)) : 0,
                Files.size(file), Files.getLastModifiedTime(file).toMillis());
        } catch (IOException e) {
            return null;
        }
    }

    static boolean packed(Path file) {
        return file.getFileName().toString().endsWith(".gz");
    }

    /** Writes the log's text: an archive unpacked, latest.log as far as the game has written it. */
    static void text(Path file, OutputStream out) throws IOException {
        try (InputStream raw = Files.newInputStream(file);
             InputStream in = packed(file) ? new GZIPInputStream(raw) : raw) {
            in.transferTo(out);
        }
    }

    /** Writes the file as it is, to keep. */
    static void copy(Path file, OutputStream out) throws IOException {
        try (InputStream in = Files.newInputStream(file)) {
            in.transferTo(out);
        }
    }
}
