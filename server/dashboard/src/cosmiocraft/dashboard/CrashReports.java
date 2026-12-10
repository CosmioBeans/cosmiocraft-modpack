package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The game's crash reports in crash-reports/: when, what the report says happened, and the mods it names. */
public final class CrashReports {
    private static final int NEWEST = 10;

    private final Path folder;

    public CrashReports(Path server) {
        this.folder = server.resolve("crash-reports");
    }

    /** The newest reports, newest first: file, time, description, exception, mods, failures. */
    public List<Map<String, Object>> list() {
        List<Map<String, Object>> out = new ArrayList<>();
        if (!Files.isDirectory(folder)) return out;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(folder, "crash-*.txt")) {
            for (Path f : files) {
                try {
                    out.add(read(f));
                } catch (IOException ignored) {
                    // removed while it was listed
                }
            }
        } catch (IOException ignored) {
            // none
        }
        out.sort(Comparator.comparingLong((Map<String, Object> c) -> (long) c.get("time")).reversed());
        return out.size() > NEWEST ? out.subList(0, NEWEST) : out;
    }

    static Map<String, Object> read(Path f) throws IOException {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("file", f.getFileName().toString());
        c.put("time", Files.getLastModifiedTime(f).toMillis());
        List<String> lines;
        try (var reader = Files.newBufferedReader(f, StandardCharsets.UTF_8)) {
            lines = reader.lines().limit(400).toList();
        } catch (RuntimeException e) {
            lines = List.of();
        }
        List<String> mods = new ArrayList<>();
        List<String> failures = new ArrayList<>();
        String exception = null;
        boolean afterDescription = false;
        for (String line : lines) {
            String s = line.strip();
            if (s.startsWith("Description: ")) {
                c.put("description", s.substring(13));
                afterDescription = true;
            } else if (afterDescription && exception == null && !s.isEmpty()) {
                exception = s;
            }
            if (s.startsWith("Suspected Mod") && s.contains(":")) {
                String rest = s.substring(s.indexOf(':') + 1).strip();
                if (!rest.isEmpty() && !rest.equalsIgnoreCase("NONE")) mods.add(rest);
            }
            if (s.startsWith("Failure message: ") && failures.size() < 5) failures.add(s.substring(17));
            if (s.startsWith("Mod File: ") && mods.size() < 5) {
                String file = s.substring(10);
                mods.add(file.substring(file.lastIndexOf('/') + 1));
            }
        }
        if (exception != null) c.put("exception", exception);
        if (!mods.isEmpty()) c.put("mods", mods);
        if (!failures.isEmpty()) c.put("failures", failures);
        return c;
    }

    /** One report's text, by its file name from the list (only those: no other file can be reached), or null. */
    public String text(String name) {
        for (Map<String, Object> c : list()) {
            if (c.get("file").equals(name)) {
                try {
                    return Files.readString(folder.resolve(name), StandardCharsets.UTF_8);
                } catch (IOException e) {
                    return null;
                }
            }
        }
        return null;
    }
}
