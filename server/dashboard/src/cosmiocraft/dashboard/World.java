package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * The World page: the world the server plays (from its level.dat), its size, its backups told apart by the world
 * they hold (see {@link WorldLabels}), keep marks, restores and new worlds ({@link WorldJobs}), and pregeneration
 * ({@link Pregen}).
 */
public final class World {
    private static final long SIZES_FRESH_MS = 10 * 60_000L;

    private final ServerProperties properties;
    private final Backups backups;
    private final WorldLabels labels;
    private final WorldJobs jobs;
    private final Pregen pregen;
    private final ActionNotes notes;
    private final UpdateLock update;
    private final Path settingsFile;

    private record Facts(Path file, long modified, Level level, String problem) {}

    private record Sizes(Path world, long at, long total, Map<String, Long> dimensions) {}

    private volatile Facts facts;
    private volatile Sizes sizes;
    private final AtomicBoolean measuring = new AtomicBoolean();

    public World(Config config, ServerProperties properties, Backups backups, WorldLabels labels, WorldJobs jobs,
                 Pregen pregen, ActionNotes notes, UpdateLock update) {
        this.properties = properties;
        this.backups = backups;
        this.labels = labels;
        this.jobs = jobs;
        this.pregen = pregen;
        this.notes = notes;
        this.update = update;
        this.settingsFile = config.data.resolve("world.json");
    }

    /** Reads Chunky's lines the log already holds, then follows the new ones. */
    public void start(LogBook log) {
        pregen.catchUp(log.linesAfter(0, 4000));
        log.listen(o -> {
            if (o instanceof LogBook.Line l) pregen.feed(l.text(), l.time());
        });
    }

    public WorldJobs jobs() {
        return jobs;
    }

    // ---- the world ----------------------------------------------------------------------------------------------

    /** The current world's level.dat, read again when it changes; null when there is none. */
    Level level() {
        Facts f = facts(properties.world());
        return f.level();
    }

    private Facts facts(Path world) {
        Path file = world.resolve("level.dat");
        long modified;
        try {
            modified = Files.getLastModifiedTime(file).toMillis();
        } catch (IOException e) {
            return new Facts(file, 0, null, Files.isDirectory(world) ? "noLevel" : "noWorld");
        }
        Facts f = facts;
        if (f != null && f.file().equals(file) && f.modified() == modified) return f;
        try {
            f = new Facts(file, modified, Level.read(Files.readAllBytes(file)), null);
        } catch (IOException e) {
            f = new Facts(file, modified, null, e.getMessage());
        }
        facts = f;
        return f;
    }

    /** The world's facts, game rules and size for the page. */
    Map<String, Object> worldJson() {
        Path world = properties.world();
        Facts f = facts(world);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("folder", properties.worldName());
        m.put("exists", Files.isDirectory(world));
        if (f.level() == null) {
            m.put("problem", f.problem());
            return m;
        }
        m.putAll(f.level().toJson());
        WorldLabels.Id id = WorldLabels.readId(world);
        if (id != null) m.put("id", id.toJson());
        Sizes s = sizes(world);
        if (s != null) {
            m.put("bytes", s.total());
            List<Map<String, Object>> dims = new ArrayList<>();
            for (Map.Entry<String, Long> e : s.dimensions().entrySet()) {
                Map<String, Object> d = new LinkedHashMap<>();
                d.put("id", e.getKey());
                d.put("bytes", e.getValue());
                dims.add(d);
            }
            dims.sort((a, b) -> Long.compare((long) b.get("bytes"), (long) a.get("bytes")));
            m.put("dimensions", dims);
            m.put("measured", s.at());
        }
        m.put("measuring", measuring.get());
        return m;
    }

    /** The world's size, measured in the background at most every ten minutes; null until first measured. */
    private Sizes sizes(Path world) {
        Sizes s = sizes;
        boolean fresh = s != null && s.world().equals(world) && System.currentTimeMillis() - s.at() < SIZES_FRESH_MS;
        if (!fresh && measuring.compareAndSet(false, true)) {
            Thread.ofVirtual().name("world-size").start(() -> {
                try {
                    sizes = measure(world);
                } finally {
                    measuring.set(false);
                }
            });
        }
        return s != null && s.world().equals(world) ? s : null;
    }

    /**
     * The size of a world folder and of each dimension in it: the overworld's region, entities and poi folders at
     * the top, the Nether in DIM-1, the End in DIM1, and every other dimension in dimensions/NAMESPACE/PATH.
     */
    static Sizes measure(Path world) {
        Map<String, Long> dims = new TreeMap<>();
        long overworld = folderSize(world.resolve("region")) + folderSize(world.resolve("entities"))
            + folderSize(world.resolve("poi"));
        if (overworld > 0) dims.put("minecraft:overworld", overworld);
        if (Files.isDirectory(world.resolve("DIM-1"))) dims.put("minecraft:the_nether", folderSize(world.resolve("DIM-1")));
        if (Files.isDirectory(world.resolve("DIM1"))) dims.put("minecraft:the_end", folderSize(world.resolve("DIM1")));
        Path modded = world.resolve("dimensions");
        if (Files.isDirectory(modded)) {
            try {
                Files.walkFileTree(modded, new SimpleFileVisitor<>() {
                    @Override
                    public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attrs) {
                        if (!dir.equals(modded) && Files.isDirectory(dir.resolve("region"))) {
                            Path rel = modded.relativize(dir);
                            if (rel.getNameCount() >= 2) {
                                String id = rel.getName(0) + ":" + rel.subpath(1, rel.getNameCount()).toString().replace('\\', '/');
                                dims.put(id, folderSize(dir));
                                return FileVisitResult.SKIP_SUBTREE;
                            }
                        }
                        return FileVisitResult.CONTINUE;
                    }
                });
            } catch (IOException ignored) {
                // what was measured
            }
        }
        return new Sizes(world, System.currentTimeMillis(), folderSize(world), dims);
    }

    static long folderSize(Path p) {
        if (!Files.exists(p)) return 0;
        long[] total = {0};
        try {
            Files.walkFileTree(p, new SimpleFileVisitor<>() {
                @Override
                public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) {
                    if (attrs.isRegularFile()) total[0] += attrs.size();
                    return FileVisitResult.CONTINUE;
                }

                @Override
                public FileVisitResult visitFileFailed(Path file, IOException e) {
                    return FileVisitResult.CONTINUE;
                }
            });
        } catch (IOException ignored) {
            // what was counted
        }
        return total[0];
    }

    // ---- backups by world ---------------------------------------------------------------------------------------

    /**
     * Whether a backup holds the current world: "this", or why not: "id" (another world's id), "seed" (another
     * seed), "later" (the same seed, but further played than this world was when it got its id, or than it is now,
     * so from an earlier world made from the same seed), "noWorld" (there is no current world).
     */
    static String sameWorld(WorldLabels.Label b, Level current, WorldLabels.Id currentId) {
        if (current == null) return "noWorld";
        if (b.id() != null && currentId != null) return b.id().equals(currentId.id()) ? "this" : "id";
        if (!b.level().seed().equals(current.seed())) return "seed";
        long limit = currentId != null ? currentId.time() : current.time();
        return b.level().time() <= limit ? "this" : "later";
    }

    /** The backups for the page, by the world they hold. */
    Map<String, Object> backupsJson() {
        Level current = level();
        WorldLabels.Id currentId = WorldLabels.readId(properties.world());
        Set<String> kept = backups.kept();
        List<Map<String, Object>> mine = new ArrayList<>();
        List<Map<String, Object>> other = new ArrayList<>();
        Set<String> keys = new HashSet<>();
        int reading = 0;
        for (Backups.Backup b : backups.list()) {
            Map<String, Object> m = b.toJson();
            if (b.kind().equals("world")) m.put("kept", kept.contains(b.name()));
            m.put("file", (b.world() == null ? b.path() : b.world()).toAbsolutePath().toString());
            if (b.world() == null) {
                m.put("problem", "noArchive");
                other.add(m);
                continue;
            }
            keys.add(b.key());
            WorldLabels.Result r = labels.label(b.key(), b.world(),
                b.kind().equals("world") ? WorldLabels.labelFile(b.world()) : null);
            if (r.reading()) {
                m.put("reading", true);
                reading++;
                other.add(m);
            } else if (r.label() == null) {
                m.put("problem", r.problem() == null ? "noWorld" : r.problem());
                other.add(m);
            } else {
                m.put("label", labelJson(r.label()));
                String same = sameWorld(r.label(), current, currentId);
                if (same.equals("this")) {
                    mine.add(m);
                } else {
                    m.put("reason", same);
                    other.add(m);
                }
            }
        }
        if (reading == 0) labels.retain(keys);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("this", mine);
        out.put("other", other);
        out.put("reading", reading);
        return out;
    }

    private static Map<String, Object> labelJson(WorldLabels.Label l) {
        Map<String, Object> m = new LinkedHashMap<>(l.level().toJson());
        m.put("folder", l.folder());
        m.put("settings", l.settings());
        if (l.id() != null) m.put("id", l.id());
        return m;
    }

    // ---- the page -----------------------------------------------------------------------------------------------

    /** What the page shows, besides the server's state, which the dashboard adds. */
    public Map<String, Object> page(boolean running) {
        Map<String, Object> m = new LinkedHashMap<>();
        Map<String, Object> world = worldJson();
        m.put("world", world);
        Level level = level();
        m.put("rules", level == null ? List.of() : level.rules());
        List<Map<String, Object>> common = new ArrayList<>();
        for (String name : Level.COMMON_RULES) {
            String def = Level.DEFAULT_RULES.get(name);
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("name", name);
            String value = level == null ? null : level.gameRules().get(name);
            r.put("value", value == null ? def : value);
            r.put("default", def);
            r.put("kind", def.equals("true") || def.equals("false") ? "bool" : "number");
            common.add(r);
        }
        m.put("common", common);
        m.put("unwanted", unwanted());
        m.put("backups", backupsJson());
        WorldLabels.Id idNow = WorldLabels.readId(properties.world());
        m.put("hasId", idNow != null);
        WorldJobs.Job j = jobs.job();
        m.put("job", j == null ? null : j.toJson());
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("installed", pregen.installed());
        p.put("tasks", pregen.toJson(running));
        Set<String> dims = new java.util.TreeSet<>();
        dims.add("minecraft:overworld");
        dims.add("minecraft:the_nether");
        dims.add("minecraft:the_end");
        Object measured = world.get("dimensions");
        if (measured instanceof List<?> list) {
            for (Object o : list) if (o instanceof Map<?, ?> d && d.get("id") instanceof String id) dims.add(id);
        }
        for (Map<String, Object> t : pregen.toJson(running)) dims.add((String) t.get("dimension"));
        List<String> ordered = new ArrayList<>(List.of("minecraft:overworld", "minecraft:the_nether", "minecraft:the_end"));
        for (String d : dims) if (!ordered.contains(d)) ordered.add(d);
        p.put("dimensions", ordered);
        if (level != null) p.put("spawn", Map.of("x", level.spawnX(), "z", level.spawnZ()));
        m.put("pregen", p);
        return m;
    }

    // ---- what the page does -------------------------------------------------------------------------------------

    public void keep(String name, boolean keep, String from) throws RequestError {
        if (backups.find(name) == null) throw new RequestError("backup.missing", "No such backup.");
        try {
            backups.keep(name, keep);
        } catch (IOException e) {
            throw RequestError.of(e);
        }
        Map<String, Object> d = new LinkedHashMap<>();
        if (from != null) d.put("from", from);
        d.put("file", name);
        notes.note(null, keep ? "backupKept" : "backupUnkept", (keep ? "Backup kept: " : "Backup no longer kept: ") + name, d);
    }

    /** Restores a backup, confirmed by its name typed in full. */
    public WorldJobs.Job restore(String kind, String name, String confirm, boolean withSettings, String from)
        throws RequestError {
        update.refuse();
        Backups.Backup b = name == null ? null : backups.find(kind == null ? "world" : kind, name);
        if (b == null) throw new RequestError("backup.missing", "No such backup.");
        if (confirm == null || !confirm.strip().equals(b.name())) {
            throw new RequestError("world.confirm", "The name typed is not the backup's name.");
        }
        if (b.world() == null) throw new RequestError("world.unreadable", "No world was found in this backup.");
        WorldLabels.Result r = labels.label(b.key(), b.world(),
            b.kind().equals("world") ? WorldLabels.labelFile(b.world()) : null);
        if (r.reading()) throw new RequestError("world.reading", "The backup is still being read.");
        if (r.label() == null) throw new RequestError("world.unreadable", "No world was found in this backup.");
        Level current = level();
        WorldLabels.Id currentId = WorldLabels.readId(properties.world());
        boolean mine = r.label().id() == null && currentId != null && "this".equals(sameWorld(r.label(), current, currentId));
        return jobs.restore(b, r.label(), withSettings, mine ? currentId : null, from);
    }

    public WorldJobs.Job newWorld(String seed, String levelName, Map<String, String> rules, boolean keepSpawn,
                                  List<String> unwanted, String from) throws RequestError {
        update.refuse();
        List<String> u = WorldJobs.checkUnwanted(unwanted);
        WorldJobs.Job j = jobs.newWorld(seed, levelName, rules, keepSpawn, u, from);
        saveUnwanted(u);
        return j;
    }

    public WorldJobs.Job retry(String seed, String from) throws RequestError {
        update.refuse();
        return jobs.retry(seed, from);
    }

    public void keepNew(String from) throws RequestError {
        jobs.keepNew(from);
    }

    public WorldJobs.Job check(List<String> unwanted, String from) throws RequestError {
        List<String> u = WorldJobs.checkUnwanted(unwanted);
        WorldJobs.Job j = jobs.check(u, from);
        saveUnwanted(u);
        return j;
    }

    /** Starts, pauses, continues or cancels pregeneration in one dimension. */
    public String pregen(String what, String dimension, int radius, Rcon.Console console, boolean running, String from)
        throws RequestError {
        if (!running) throw new RequestError("world.notRunning", "The server is not running.");
        if (jobs.busy()) throw new RequestError("world.busy", "A restore or a new world is in progress on the World page.");
        if (!pregen.installed()) throw new RequestError("pregen.missing", "Chunky is not in the server's mods folder.");
        String answer;
        Map<String, Object> d = new LinkedHashMap<>();
        if (from != null) d.put("from", from);
        d.put("dimension", dimension);
        try {
            switch (what == null ? "" : what) {
                case "start" -> {
                    int x = 0;
                    int z = 0;
                    Level level = level();
                    if ("minecraft:overworld".equals(dimension) && level != null) {
                        x = level.spawnX();
                        z = level.spawnZ();
                    }
                    answer = pregen.start(console, dimension, x, z, radius);
                    d.put("radius", radius);
                    notes.note(null, "pregenStart", "Pregeneration started in " + dimension + ", radius " + radius, d);
                }
                case "pause" -> {
                    answer = pregen.pause(console, dimension);
                    notes.note(null, "pregenPause", "Pregeneration paused in " + dimension, d);
                }
                case "continue" -> {
                    answer = pregen.resume(console, dimension);
                    notes.note(null, "pregenContinue", "Pregeneration continued in " + dimension, d);
                }
                case "cancel" -> {
                    answer = pregen.cancel(console, dimension);
                    notes.note(null, "pregenCancel", "Pregeneration cancelled in " + dimension, d);
                }
                default -> throw new RequestError("request.incomplete", "Unknown pregeneration action.");
            }
        } catch (IOException e) {
            throw RequestError.of(e);
        }
        return answer;
    }

    // ---- settings -----------------------------------------------------------------------------------------------

    /** The biomes and tags unwanted around the spawn, as last used; the defaults until then. */
    List<String> unwanted() {
        try {
            List<String> out = new ArrayList<>();
            Map<String, Object> m = Json.object(Json.parse(Files.readString(settingsFile, StandardCharsets.UTF_8)));
            for (Object o : Json.array(m.get("unwanted"))) if (o instanceof String s) out.add(s);
            return WorldJobs.checkUnwanted(out);
        } catch (IOException | RuntimeException | RequestError e) {
            return WorldJobs.DEFAULT_UNWANTED;
        }
    }

    private void saveUnwanted(List<String> u) {
        try {
            Files.createDirectories(settingsFile.getParent());
            Path part = settingsFile.resolveSibling("world.json.part");
            Files.writeString(part, Json.pretty(Map.of("unwanted", u)), StandardCharsets.UTF_8);
            Files.move(part, settingsFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException ignored) {
            // the defaults next time
        }
    }
}
