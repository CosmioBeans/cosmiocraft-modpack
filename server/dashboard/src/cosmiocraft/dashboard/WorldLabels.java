package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Which world each backup holds. A backup's world is read from the level.dat inside it, with the world's id file, and
 * kept: in a label file beside each backup the dashboard makes (NAME.label.json), and for any other backup in
 * cosmiocraft/dashboard/labels.json, by its file's size and time. An archive without a label file is read in the
 * background, one at a time, as far as level.dat and the id file; never unpacked.
 */
public final class WorldLabels {
    /**
     * A world's identity: a random id the dashboard writes into the world folder (cosmiocraft-world.json) the first
     * time it sees the world, with when that was and the world's age in game ticks then. Backups and restores carry it
     * along; a new world gets a new one. Two worlds made from the same seed are told apart by it.
     */
    public record Id(String id, long since, long time) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", id);
            m.put("since", since);
            m.put("time", time);
            return m;
        }

        /** An id file's content, or null when it isn't one. */
        static Id parse(byte[] bytes) {
            if (bytes == null) return null;
            try {
                Map<String, Object> m = Json.object(Json.parse(new String(bytes, StandardCharsets.UTF_8)));
                String id = Json.string(m.get("id"));
                if (id == null || !id.matches("[0-9a-f-]{8,64}")) return null;
                return new Id(id, Json.number(m.get("since")), Json.number(m.get("time")));
            } catch (RuntimeException e) {
                return null;
            }
        }
    }

    /**
     * What a backup holds: the world folder's name in it, the world's facts from its level.dat, the world's id (null
     * for a backup made before the dashboard gave ids), the SHA-256 of that level.dat, and whether the backup also holds
     * the server's settings and player lists.
     */
    public record Label(String folder, Level level, String id, String levelDat, boolean settings) {
        static Label of(String folder, byte[] levelDat, byte[] idFile, boolean settings) throws IOException {
            Id id = Id.parse(idFile);
            return new Label(folder, Level.read(levelDat), id == null ? null : id.id(), sha256(levelDat), settings);
        }

        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("folder", folder);
            m.put("world", level.toJson());
            m.put("id", id);
            m.put("levelDat", levelDat);
            m.put("settings", settings);
            return m;
        }

        static Label fromJson(Map<String, Object> m) {
            Map<String, Object> w = Json.object(m.get("world"));
            Map<String, Object> spawn = Json.object(w.get("spawn"));
            String folder = Json.string(m.get("folder"));
            String seed = Json.string(w.get("seed"));
            if (folder == null || seed == null) return null;
            int difficulty = switch (String.valueOf(w.get("difficulty"))) {
                case "peaceful" -> 0;
                case "easy" -> 1;
                case "hard" -> 3;
                default -> 2;
            };
            Level level = new Level(String.valueOf(w.getOrDefault("name", "")), seed, (int) Json.number(spawn.get("x")),
                (int) Json.number(spawn.get("y")), (int) Json.number(spawn.get("z")), Map.of(), difficulty,
                Boolean.TRUE.equals(w.get("difficultyLocked")), Boolean.TRUE.equals(w.get("hardcore")),
                String.valueOf(w.getOrDefault("version", "")), (int) Json.number(w.get("dataVersion")),
                Json.number(w.get("lastPlayed")), Json.number(w.get("time")));
            return new Label(folder, level, Json.string(m.get("id")), Json.string(m.get("levelDat")),
                Boolean.TRUE.equals(m.get("settings")));
        }
    }

    /** A backup's label as the page gets it: the label; or why there is none; or that it is still being read. */
    public record Result(Label label, String problem, boolean reading) {}

    private record Cached(long size, long modified, Label label, String problem) {}

    private final Path cacheFile;
    private final Map<String, Cached> cache = new ConcurrentHashMap<>();
    private final Set<String> queued = ConcurrentHashMap.newKeySet();
    private final ExecutorService reader = Executors.newSingleThreadExecutor(
        Thread.ofPlatform().daemon().name("world-labels").priority(Thread.MIN_PRIORITY).factory());
    /** When the dashboard first gave a world an id; 0 when it never has. Archives older than that hold none. */
    private volatile long idsSince;

    public WorldLabels(Path data) {
        this.cacheFile = data.resolve("labels.json");
        load();
    }

    /** The label file beside a backup the dashboard made. */
    static Path labelFile(Path archive) {
        return archive.resolveSibling(archive.getFileName() + ".label.json");
    }

    /**
     * The label of a backup's world archive. key: what the cache knows it by. labelFile: the label beside it, or null
     * for a backup that never has one (the updater's). An archive without one is queued for reading: reading true.
     */
    public Result label(String key, Path archive, Path labelFile) {
        if (labelFile != null && Files.isRegularFile(labelFile)) {
            try {
                Label l = Label.fromJson(Json.object(Json.parse(Files.readString(labelFile, StandardCharsets.UTF_8))));
                if (l != null) return new Result(l, null, false);
            } catch (IOException | RuntimeException ignored) {
                // read the archive instead
            }
        }
        long size;
        long modified;
        try {
            size = Files.size(archive);
            modified = Files.getLastModifiedTime(archive).toMillis();
        } catch (IOException e) {
            return new Result(null, Problem.of(e).getMessage(), false);
        }
        Cached c = cache.get(key);
        if (c != null && c.size() == size && c.modified() == modified) return new Result(c.label(), c.problem(), false);
        if (queued.add(key)) reader.execute(() -> readNow(key, archive, size, modified));
        return new Result(null, null, true);
    }

    private void readNow(String key, Path archive, long size, long modified) {
        try {
            Cached c;
            try {
                long since = idsSince;
                WorldArchive.Scan s = WorldArchive.scan(archive, since > 0 && modified >= since - 60_000);
                if (s.levelDat() == null) {
                    c = new Cached(size, modified, null, "noWorld");
                } else {
                    c = new Cached(size, modified, Label.of(s.folder(), s.levelDat(), s.id(), s.settings()), null);
                }
            } catch (IOException | RuntimeException e) {
                c = new Cached(size, modified, null, e.getMessage() == null ? e.toString() : e.getMessage());
            }
            cache.put(key, c);
            save();
        } finally {
            queued.remove(key);
        }
    }

    /** Forgets the archives that are gone. */
    public void retain(Set<String> keys) {
        if (cache.keySet().retainAll(keys)) save();
    }

    /** Whether archives are still being read. */
    public boolean reading() {
        return !queued.isEmpty();
    }

    // ---- a world's id -------------------------------------------------------------------------------------------

    /** A world folder's id, or null when it has none. */
    public static Id readId(Path world) {
        try {
            return Id.parse(Files.readAllBytes(world.resolve(WorldArchive.ID_FILE)));
        } catch (IOException e) {
            return null;
        }
    }

    /** A world's id, given now (and written into its folder) when it has none. */
    public synchronized Id ensureId(Path world, Level level) throws IOException {
        Id id = readId(world);
        if (id != null) return id;
        long now = System.currentTimeMillis();
        id = new Id(UUID.randomUUID().toString(), now, level.time());
        writeId(world, id);
        if (idsSince == 0) {
            idsSince = now;
            save();
        }
        return id;
    }

    /** Writes a world's id file. */
    static void writeId(Path world, Id id) throws IOException {
        Path file = world.resolve(WorldArchive.ID_FILE);
        Path part = world.resolve(WorldArchive.ID_FILE + ".part");
        Files.writeString(part, Json.pretty(id.toJson()), StandardCharsets.UTF_8);
        Files.move(part, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** Writes a backup's label file. */
    static void write(Path labelFile, Label label) throws IOException {
        Path part = labelFile.resolveSibling(labelFile.getFileName() + ".part");
        Files.writeString(part, Json.pretty(label.toJson()), StandardCharsets.UTF_8);
        Files.move(part, labelFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    // ---- the cache file -----------------------------------------------------------------------------------------

    private void load() {
        try {
            Map<String, Object> m = Json.object(Json.parse(Files.readString(cacheFile, StandardCharsets.UTF_8)));
            idsSince = Json.number(m.get("idsSince"));
            for (Map.Entry<String, Object> e : Json.object(m.get("archives")).entrySet()) {
                Map<String, Object> c = Json.object(e.getValue());
                Map<String, Object> l = Json.object(c.get("label"));
                cache.put(e.getKey(), new Cached(Json.number(c.get("size")), Json.number(c.get("modified")),
                    l.isEmpty() ? null : Label.fromJson(l), Json.string(c.get("problem"))));
            }
        } catch (IOException | RuntimeException ignored) {
            // nothing read yet
        }
    }

    private synchronized void save() {
        Map<String, Object> archives = new LinkedHashMap<>();
        for (Map.Entry<String, Cached> e : cache.entrySet()) {
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("size", e.getValue().size());
            c.put("modified", e.getValue().modified());
            if (e.getValue().label() != null) c.put("label", e.getValue().label().toJson());
            if (e.getValue().problem() != null) c.put("problem", e.getValue().problem());
            archives.put(e.getKey(), c);
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("idsSince", idsSince);
        m.put("archives", archives);
        try {
            Files.createDirectories(cacheFile.getParent());
            Path part = cacheFile.resolveSibling("labels.json.part");
            Files.writeString(part, Json.pretty(m), StandardCharsets.UTF_8);
            Files.move(part, cacheFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException ignored) {
            // read again next time
        }
    }
}
