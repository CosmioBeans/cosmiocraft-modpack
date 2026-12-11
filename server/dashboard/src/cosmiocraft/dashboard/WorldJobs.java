package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * The World page's long jobs, one at a time, each a list of steps the page shows as they happen: restoring a backup,
 * making a new world, and checking the biomes around the spawn point.
 *
 * <p>A restore and a new world run only while no one is online and the updater isn't at work. Both stop the server
 * first and back the current world up (marked to keep) before anything is replaced. A restore unpacks the backup
 * into cosmiocraft/dashboard/restore/ first, so a damaged archive changes nothing; then the world folder is swapped,
 * and put back when anything goes wrong before the swap is complete. A new world moves the old world folder aside
 * (NAME-before-STAMP), writes the seed and level name into server.properties, starts the server, waits for the game
 * to say Done, sets the spawn point and game rules over RCON and checks the biomes around the spawn. The page then
 * keeps the world or tries another seed, which deletes the trial world (only a folder this job made, by its id).
 */
public final class WorldJobs {
    /** What the jobs need of the running server; the dashboard's own parts, or a stand-in in the tests. */
    public interface Server {
        /** Whether the game is there at all (its process, or its console). */
        boolean up();

        /** How many players are online; null when the game's console doesn't answer. */
        Integer online();

        boolean canStart();

        /** Stops the server and returns once the game has exited. */
        void stop(String from) throws IOException, InterruptedException, RequestError;

        void start(String from) throws IOException, RequestError;

        /** A command over RCON, and its answer. */
        String run(String command) throws IOException;

        /** When the log last said the game was Done starting; null while it isn't running. */
        Long startedAt();
    }

    /** Biome tags that make a poor spawn point: snow and ice, savanna, beach. */
    static final List<String> DEFAULT_UNWANTED = List.of("#c:is_snowy", "#c:is_aquatic_icy", "#minecraft:is_savanna",
        "#minecraft:is_beach");
    static final Pattern BIOME = Pattern.compile("#?[a-z0-9_.-]+:[a-z0-9_./-]+");
    static final Pattern LEVEL_NAME = Pattern.compile("[A-Za-z0-9_-]([A-Za-z0-9 _.-]{0,62}[A-Za-z0-9_-])?");
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmm");
    /** How far from the spawn point the four corners checked are, in blocks. */
    static final int CORNER = 12;
    static long upWaitMs = 15 * 60_000L;
    static long downWaitMs = 90_000L;
    static long pollMs = 2000;
    static long unloadedWaitMs = 20_000L;

    /** A job and its steps, as the page sees them. */
    public static final class Job {
        final String kind;
        final String from;
        final long started = System.currentTimeMillis();
        private final List<Map<String, Object>> steps = new ArrayList<>();
        private volatile String state = "running";
        private volatile Problem error;
        private volatile Map<String, Object> check;
        private volatile String backup;
        // A new world:
        volatile String seed;
        volatile String levelName;
        volatile Map<String, String> rules = Map.of();
        volatile int[] spawn;
        volatile List<String> unwanted = DEFAULT_UNWANTED;
        volatile String createdId;
        volatile int attempts;
        volatile boolean wasUp;

        Job(String kind, String from) {
            this.kind = kind;
            this.from = from;
        }

        public String state() {
            return state;
        }

        public Problem error() {
            return error;
        }

        synchronized List<Map<String, Object>> steps() {
            List<Map<String, Object>> out = new ArrayList<>();
            for (Map<String, Object> s : steps) out.add(new LinkedHashMap<>(s));
            return out;
        }

        synchronized void begin(String step) {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("step", step);
            s.put("state", "doing");
            s.put("time", System.currentTimeMillis());
            steps.add(s);
        }

        synchronized void end(Map<String, Object> detail) {
            Map<String, Object> s = steps.get(steps.size() - 1);
            s.put("state", "done");
            if (detail != null && !detail.isEmpty()) s.put("detail", detail);
        }

        synchronized void skip(String step, String why) {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("step", step);
            s.put("state", "skipped");
            s.put("time", System.currentTimeMillis());
            s.put("detail", Map.of("why", why));
            steps.add(s);
        }

        synchronized void fail(Problem p) {
            for (Map<String, Object> s : steps) if ("doing".equals(s.get("state"))) s.put("state", "failed");
            error = p;
            state = "failed";
        }

        synchronized void restart() {
            steps.clear();
            error = null;
            check = null;
            state = "running";
        }

        synchronized Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", kind);
            m.put("state", state);
            m.put("started", started);
            m.put("steps", steps());
            if (error != null) m.put("error", error.toJson());
            if (check != null) m.put("check", check);
            if (backup != null) m.put("backup", backup);
            if (seed != null) m.put("seed", seed);
            if (levelName != null) m.put("levelName", levelName);
            if (attempts > 0) m.put("attempts", attempts);
            return m;
        }
    }

    private final Path server;
    private final Path stage;
    private final Backups backups;
    private final WorldLabels labels;
    private final ActionNotes notes;
    private final Server game;
    /** The world's folder name, by server.properties as it is now. */
    private final Supplier<String> worldName;
    private volatile Job job;

    public WorldJobs(Path server, Path data, Backups backups, WorldLabels labels, ActionNotes notes, Server game,
                     Supplier<String> worldName) {
        this.server = server;
        this.stage = data.resolve("restore");
        this.backups = backups;
        this.labels = labels;
        this.notes = notes;
        this.game = game;
        this.worldName = worldName;
    }

    /** The current or last job; null when there was none since the dashboard started. */
    public Job job() {
        return job;
    }

    /** Whether a job is at work (not waiting for an answer, not over). */
    public boolean busy() {
        Job j = job;
        return j != null && j.state().equals("running");
    }

    /** A start, stop or restart from the Server page is refused while a job has the server. */
    public void refuseControl() throws RequestError {
        Job j = job;
        if (j != null && (j.state().equals("running") || j.state().equals("waiting"))) {
            throw new RequestError("world.busy", "A restore or a new world is in progress on the World page.");
        }
    }

    private static Map<String, Object> from(String address) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (address != null) m.put("from", address);
        return m;
    }

    // ---- checks before a job ------------------------------------------------------------------------------------

    /** Refuses while another job runs, someone is online or who is online is unknown. Returns whether the game is up. */
    private boolean readyToStop(boolean mustStart) throws RequestError {
        Job j = job;
        if (j != null && (j.state().equals("running") || j.state().equals("waiting"))) {
            throw new RequestError("world.busy", "A restore or a new world is in progress on the World page.");
        }
        boolean up = game.up();
        if (up) {
            Integer online = game.online();
            if (online == null) {
                throw new RequestError("world.noConsole",
                    "The server is running but its console does not answer, so who is online is not known.");
            }
            if (online > 0) {
                throw new RequestError("world.online", "Players are online: " + online + ".", "count", online);
            }
        }
        if ((up || mustStart) && !game.canStart()) {
            throw new RequestError("control.noStart", "No way to start this server is configured: "
                + "no system service, and START_COMMAND in cosmiocraft/settings.conf is empty.");
        }
        return up;
    }

    // ---- restoring ----------------------------------------------------------------------------------------------

    /**
     * Restores a backup's world (and, with settings, the server's settings and player lists it holds). Takes the
     * backups' claim, which the job lets go when done. Runs in the background; the page follows the job.
     */
    public Job restore(Backups.Backup b, WorldLabels.Label label, boolean settings, WorldLabels.Id keepId, String from)
        throws RequestError {
        boolean up = readyToStop(false);
        if (b.world() == null || label == null || label.folder() == null) {
            throw new RequestError("world.unreadable", "No world was found in this backup.");
        }
        if (settings && !label.settings()) {
            throw new RequestError("world.noSettings", "This backup holds no server settings.");
        }
        if (!backups.claim()) throw new RequestError("backup.busy", "A backup is already in progress.");
        Job j = new Job("restore", from);
        j.wasUp = up;
        j.levelName = b.name();
        job = j;
        Map<String, Object> d = from(from);
        d.put("file", b.name());
        d.put("settings", settings);
        notes.note(null, "worldRestore", "Restore of " + b.name() + " started" + (settings ? ", with the settings" : ""), d);
        Thread.ofVirtual().name("world-restore").start(() -> runRestore(j, b, label, settings, keepId));
        return j;
    }

    /**
     * The restore itself; package-private for the tests, which run it on scratch folders. keepId: the current world's id,
     * given to a backup of this world made before it had one, so that it stays this world once restored.
     */
    void runRestore(Job j, Backups.Backup b, WorldLabels.Label label, boolean settings, WorldLabels.Id keepId) {
        String current = worldName.get();
        Path before = stage.resolve("before");
        List<Path[]> moved = new ArrayList<>();
        boolean swapped = false;
        boolean stopped = false;
        try {
            if (j.wasUp) {
                j.begin("stop");
                game.stop(j.from);
                waitDown();
                stopped = true;
                j.end(null);
            }
            Path world = server.resolve(current);
            if (Files.isDirectory(world)) {
                j.begin("backup");
                Backups.Backup safety = backups.makeHeld(true);
                j.backup = safety.name();
                j.end(Map.of("file", safety.name()));
                Map<String, Object> d = from(j.from);
                d.put("file", safety.name());
                notes.note(null, "backup", "World backup " + safety.name() + " before the restore", d);
            } else {
                j.skip("backup", "noWorld");
            }
            j.begin("verify");
            long entries = WorldArchive.verify(b.world());
            j.end(Map.of("entries", entries));

            j.begin("unpack");
            deleteTree(stage);
            Files.createDirectories(stage);
            List<String> found = WorldArchive.extract(b.world(), label.folder(), stage.resolve("world"),
                settings ? stage.resolve("settings") : null);
            if (keepId != null && WorldLabels.readId(stage.resolve("world")) == null) {
                WorldLabels.writeId(stage.resolve("world"), keepId);
            }
            j.end(settings ? Map.of("settings", found) : null);

            String target = current;
            if (settings && found.contains("server.properties")) {
                target = levelName(ServerProperties.read(stage.resolve("settings").resolve("server.properties")));
            }
            j.begin("swap");
            Map<String, Object> swapDetail = new LinkedHashMap<>();
            swapDetail.put("folder", target);
            Path targetPath = server.resolve(target);
            if (Files.exists(targetPath)) {
                if (target.equals(current)) {
                    // In the backup just made: removed once the restore is in place.
                    Files.createDirectories(before);
                    move(targetPath, before.resolve("world"), moved);
                } else {
                    // Another world folder, not in that backup: kept beside, under a new name.
                    String aside = free(target + "-before-" + STAMP.format(LocalDateTime.now()));
                    move(targetPath, server.resolve(aside), moved);
                    swapDetail.put("aside", aside);
                }
            }
            move(stage.resolve("world"), targetPath, moved);
            j.end(swapDetail);

            if (settings && !found.isEmpty()) {
                j.begin("settings");
                for (String s : found) {
                    Path dest = server.resolve(s);
                    if (Files.exists(dest)) {
                        Path keep = before.resolve("settings").resolve(s);
                        Files.createDirectories(keep.getParent());
                        move(dest, keep, moved);
                    }
                    Files.createDirectories(dest.getParent());
                    move(stage.resolve("settings").resolve(s), dest, moved);
                }
                j.end(Map.of("settings", found));
            }
            swapped = true;
            Map<String, Object> d = from(j.from);
            d.put("file", b.name());
            d.put("folder", target);
            notes.note(null, settings ? "worldSettingsRestored" : "worldRestored", "Restored " + b.name()
                + (settings ? " with the settings" : "") + " into " + target, d);
            deleteTree(stage);

            if (j.wasUp) {
                long t0 = System.currentTimeMillis();
                j.begin("start");
                game.start(j.from);
                j.end(null);
                j.begin("up");
                awaitUp(t0);
                j.end(null);
            }
            j.state = "done";
        } catch (IOException | RequestError | InterruptedException | RuntimeException e) {
            Problem p = problem(e);
            j.fail(p);
            if (!swapped) {
                undo(moved);
                try {
                    deleteTree(stage);
                } catch (IOException ignored) {
                    // left for the next restore, which clears it first
                }
                if (stopped) {
                    try {
                        game.start(j.from);
                    } catch (IOException | RequestError ignored) {
                        // the page says the restore failed; the Server page starts it
                    }
                }
            }
            Map<String, Object> d = from(j.from);
            d.put("file", b.name());
            d.put("problem", p.toJson());
            notes.note(null, swapped ? "worldStartFailed" : "worldRestoreFailed", (swapped
                ? "Server did not start after the restore: " : "Restore failed: ") + p.getMessage(), d);
        } finally {
            backups.release();
        }
    }

    /** The world folder a server.properties names, as {@link ServerProperties#worldName()} reads it. */
    static String levelName(Properties p) {
        String name = p.getProperty("level-name", "world").strip();
        return name.isEmpty() || name.contains("..") || name.contains("/") || name.contains("\\") ? "world" : name;
    }

    private String free(String name) {
        String n = name;
        for (int i = 2; Files.exists(server.resolve(n)); i++) n = name + "-" + i;
        return n;
    }

    private static void move(Path from, Path to, List<Path[]> moved) throws IOException {
        Files.move(from, to, StandardCopyOption.ATOMIC_MOVE);
        moved.add(new Path[] {from, to});
    }

    /** Moves everything back, newest move first. */
    private static void undo(List<Path[]> moved) {
        for (int i = moved.size() - 1; i >= 0; i--) {
            Path[] m = moved.get(i);
            try {
                Files.move(m[1], m[0], StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException ignored) {
                // the rest still goes back
            }
        }
    }

    // ---- a new world --------------------------------------------------------------------------------------------

    /**
     * Makes a new world: seed (empty for a random one), the level name (its folder), game rules to set (only the
     * common ones), whether to keep the current spawn point, and the biomes (tags) unwanted around the spawn.
     */
    public Job newWorld(String seed, String levelName, Map<String, String> rules, boolean keepSpawn, List<String> unwanted,
                        String from) throws RequestError {
        readyToStop(true);
        String current = worldName.get();
        String name = levelName == null || levelName.isBlank() ? current : levelName.strip();
        if (!LEVEL_NAME.matcher(name).matches()) {
            throw new RequestError("world.levelName", "A level name is 1 to 64 letters, digits, spaces, dots, dashes "
                + "or underscores, and doesn't start or end with a space or dot.");
        }
        if (!name.equals(current) && Files.exists(server.resolve(name))) {
            throw new RequestError("world.exists", "A folder named " + name + " already exists.", "name", name);
        }
        String s = checkSeed(seed);
        Map<String, String> r = checkRules(rules);
        List<String> u = checkUnwanted(unwanted);
        int[] spawn = null;
        if (keepSpawn) {
            Level old = readLevel(server.resolve(current));
            if (old == null) throw new RequestError("world.noSpawn", "The current world's spawn point can't be read.");
            spawn = new int[] {old.spawnX(), old.spawnY(), old.spawnZ()};
        }
        if (!backups.claim()) throw new RequestError("backup.busy", "A backup is already in progress.");
        Job j = new Job("newWorld", from);
        j.wasUp = game.up();
        j.seed = s;
        j.levelName = name;
        j.rules = r;
        j.spawn = spawn;
        j.unwanted = u;
        j.attempts = 1;
        job = j;
        Map<String, Object> d = from(from);
        d.put("seed", s);
        d.put("levelName", name);
        notes.note(null, "newWorld", "New world " + name + " with seed " + s + " started", d);
        Thread.ofVirtual().name("world-new").start(() -> runNewWorld(j, current));
        return j;
    }

    void runNewWorld(Job j, String current) {
        List<Path[]> moved = new ArrayList<>();
        boolean written = false;
        boolean stopped = false;
        try {
            if (j.wasUp) {
                j.begin("stop");
                game.stop(j.from);
                waitDown();
                stopped = true;
                j.end(null);
            }
            Path old = server.resolve(current);
            if (Files.isDirectory(old)) {
                j.begin("backup");
                Backups.Backup safety = backups.makeHeld(true);
                j.backup = safety.name();
                j.end(Map.of("file", safety.name()));
                Map<String, Object> d = from(j.from);
                d.put("file", safety.name());
                notes.note(null, "backup", "World backup " + safety.name() + " before the new world", d);
            } else {
                j.skip("backup", "noWorld");
            }
            Path target = server.resolve(j.levelName);
            if (Files.exists(target)) {
                j.begin("aside");
                String aside = free(j.levelName + "-before-" + STAMP.format(LocalDateTime.now()));
                move(target, server.resolve(aside), moved);
                j.end(Map.of("folder", aside));
            }
            j.begin("properties");
            Map<String, String> values = new LinkedHashMap<>();
            values.put("level-seed", j.seed);
            values.put("level-name", j.levelName);
            setProperties(server.resolve("server.properties"), values);
            written = true;
            j.end(Map.of("seed", j.seed, "levelName", j.levelName));
            startAndCheck(j);
            j.state = "waiting";
            Map<String, Object> d = from(j.from);
            d.put("seed", j.seed);
            d.put("levelName", j.levelName);
            notes.note(null, "newWorldReady", "New world " + j.levelName + " is up with seed " + j.seed, d);
        } catch (IOException | RequestError | InterruptedException | RuntimeException e) {
            Problem p = problem(e);
            j.fail(p);
            if (!written) {
                undo(moved);
                if (stopped) {
                    try {
                        game.start(j.from);
                    } catch (IOException | RequestError ignored) {
                        // the page says the new world failed; the Server page starts it
                    }
                }
            }
            Map<String, Object> d = from(j.from);
            d.put("problem", p.toJson());
            notes.note(null, "newWorldFailed", "New world failed: " + p.getMessage(), d);
        } finally {
            backups.release();
        }
    }

    /** After a new world is up: tries another seed. The trial world (this job's folder, by its id) is deleted. */
    public Job retry(String seed, String from) throws RequestError {
        Job j = job;
        if (j == null || !j.kind.equals("newWorld") || !j.state().equals("waiting")) {
            throw new RequestError("world.noTrial", "No new world is waiting for an answer.");
        }
        String s = checkSeed(seed);
        if (game.up()) {
            Integer online = game.online();
            if (online == null) {
                throw new RequestError("world.noConsole",
                    "The server is running but its console does not answer, so who is online is not known.");
            }
            if (online > 0) throw new RequestError("world.online", "Players are online: " + online + ".", "count", online);
        }
        if (!backups.claim()) throw new RequestError("backup.busy", "A backup is already in progress.");
        String previous = j.seed;
        j.restart();
        j.seed = s;
        j.attempts++;
        Map<String, Object> d = from(from);
        d.put("seed", s);
        d.put("previous", previous);
        notes.note(null, "newWorldRetry", "New world: seed " + previous + " replaced by " + s, d);
        Thread.ofVirtual().name("world-retry").start(() -> runRetry(j, from));
        return j;
    }

    void runRetry(Job j, String from) {
        try {
            if (game.up()) {
                j.begin("stop");
                game.stop(from);
                waitDown();
                j.end(null);
            }
            j.begin("remove");
            Path world = server.resolve(j.levelName);
            WorldLabels.Id id = WorldLabels.readId(world);
            if (Files.exists(world)) {
                if (id == null || !id.id().equals(j.createdId)) {
                    throw new Problem("world.notTrial", "The folder " + j.levelName + " is not the trial world: kept.",
                        "name", j.levelName);
                }
                deleteTree(world);
            }
            j.end(Map.of("folder", j.levelName));
            j.begin("properties");
            setProperties(server.resolve("server.properties"), Map.of("level-seed", j.seed));
            j.end(Map.of("seed", j.seed));
            startAndCheck(j);
            j.state = "waiting";
        } catch (IOException | RequestError | InterruptedException | RuntimeException e) {
            Problem p = problem(e);
            j.fail(p);
            Map<String, Object> d = from(from);
            d.put("problem", p.toJson());
            notes.note(null, "newWorldFailed", "New world failed: " + p.getMessage(), d);
        } finally {
            backups.release();
        }
    }

    /** Keeps the new world as it is: the job is over. */
    public void keepNew(String from) throws RequestError {
        Job j = job;
        if (j == null || !j.kind.equals("newWorld") || !j.state().equals("waiting")) {
            throw new RequestError("world.noTrial", "No new world is waiting for an answer.");
        }
        j.state = "done";
        Map<String, Object> d = from(from);
        d.put("seed", j.seed);
        d.put("levelName", j.levelName);
        notes.note(null, "newWorldKept", "New world " + j.levelName + " with seed " + j.seed + " kept", d);
    }

    /** Starts the server on the new world and checks it: up, spawn point, game rules, saved, its seed, its biomes. */
    private void startAndCheck(Job j) throws IOException, RequestError, InterruptedException {
        long t0 = System.currentTimeMillis();
        j.begin("start");
        game.start(j.from);
        j.end(null);
        j.begin("up");
        awaitUp(t0);
        j.end(null);
        if (j.spawn != null) {
            j.begin("spawn");
            String answer = game.run("setworldspawn " + j.spawn[0] + " " + j.spawn[1] + " " + j.spawn[2]);
            if (!answer.contains("Set the world spawn")) throw answerProblem(answer);
            j.end(Map.of("x", j.spawn[0], "y", j.spawn[1], "z", j.spawn[2]));
        }
        if (!j.rules.isEmpty()) {
            j.begin("rules");
            for (Map.Entry<String, String> r : j.rules.entrySet()) {
                String answer = game.run("gamerule " + r.getKey() + " " + r.getValue());
                if (!answer.contains("is now set to")) throw answerProblem(answer);
            }
            j.end(Map.of("count", j.rules.size()));
        }
        j.begin("save");
        String saved = game.run("save-all flush");
        if (!saved.toLowerCase(java.util.Locale.ROOT).contains("saved")) throw answerProblem(saved);
        j.end(null);
        j.begin("identity");
        Path world = server.resolve(j.levelName);
        Level level = readLevel(world);
        if (level == null) throw new Problem("world.noLevel", "The new world has no readable level.dat.");
        String expected = String.valueOf(parseSeed(j.seed));
        if (!level.seed().equals(expected)) {
            throw new Problem("world.seedDiffers", "The new world's seed is " + level.seed() + ", not " + expected + ".",
                "seed", level.seed(), "expected", expected);
        }
        j.createdId = labels.ensureId(world, level).id();
        j.end(Map.of("seed", level.seed()));
        j.begin("check");
        j.check = spawnCheck(level.spawnX(), level.spawnY(), level.spawnZ(), j.unwanted);
        j.end(null);
    }

    // ---- the spawn's biomes -------------------------------------------------------------------------------------

    /** Checks the running world's spawn now, in the background. */
    public Job check(List<String> unwanted, String from) throws RequestError {
        Job j = job;
        if (j != null && (j.state().equals("running") || j.state().equals("waiting"))) {
            throw new RequestError("world.busy", "A restore or a new world is in progress on the World page.");
        }
        if (game.online() == null) throw new RequestError("world.notRunning", "The server is not running.");
        List<String> u = checkUnwanted(unwanted);
        Level level = readLevel(server.resolve(worldName.get()));
        if (level == null) throw new RequestError("world.noSpawn", "The current world's spawn point can't be read.");
        Job c = new Job("check", from);
        c.unwanted = u;
        job = c;
        Thread.ofVirtual().name("world-check").start(() -> {
            try {
                c.begin("check");
                c.check = spawnCheck(level.spawnX(), level.spawnY(), level.spawnZ(), u);
                c.end(null);
                c.state = "done";
            } catch (IOException | InterruptedException | RuntimeException e) {
                c.fail(problem(e));
            }
        });
        return c;
    }

    /**
     * Tests the spawn point and four corners CORNER blocks away for each unwanted biome or tag, with the game's own
     * {@code execute if biome}. A position the game hasn't loaded yet is asked again for a while.
     */
    Map<String, Object> spawnCheck(int x, int y, int z, List<String> unwanted) throws IOException, InterruptedException {
        Object[][] points = {{"spawn", 0, 0}, {"northWest", -CORNER, -CORNER}, {"northEast", CORNER, -CORNER},
            {"southWest", -CORNER, CORNER}, {"southEast", CORNER, CORNER}};
        List<Map<String, Object>> out = new ArrayList<>();
        List<String> unknown = new ArrayList<>();
        boolean clean = true;
        for (Object[] p : points) {
            int px = x + (int) p[1];
            int pz = z + (int) p[2];
            List<String> found = new ArrayList<>();
            for (String tag : unwanted) {
                if (unknown.contains(tag)) continue;
                String verdict = biomeTest(px, y, pz, tag);
                if (verdict.equals("passed")) found.add(tag);
                else if (!verdict.equals("failed")) unknown.add(tag);
            }
            if (!found.isEmpty()) clean = false;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("point", p[0]);
            m.put("x", px);
            m.put("y", y);
            m.put("z", pz);
            m.put("found", found);
            out.add(m);
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("points", out);
        m.put("unwanted", unwanted);
        m.put("unknown", unknown);
        m.put("clean", clean && unknown.isEmpty());
        m.put("time", System.currentTimeMillis());
        return m;
    }

    private String biomeTest(int x, int y, int z, String tag) throws IOException, InterruptedException {
        long until = System.currentTimeMillis() + unloadedWaitMs;
        while (true) {
            String verdict = biomeAnswer(game.run("execute in minecraft:overworld if biome " + x + " " + y + " " + z
                + " " + tag));
            if (!verdict.equals("unloaded") || System.currentTimeMillis() > until) return verdict;
            Thread.sleep(1000);
        }
    }

    /** The game's answer to {@code execute if biome}: passed, failed, unloaded, or unknown (a tag it doesn't know). */
    static String biomeAnswer(String answer) {
        if (answer.contains("Test passed")) return "passed";
        if (answer.contains("Test failed")) return "failed";
        if (answer.contains("not loaded")) return "unloaded";
        return "unknown";
    }

    // ---- waiting for the game -----------------------------------------------------------------------------------

    private void waitDown() throws IOException, InterruptedException {
        long until = System.currentTimeMillis() + downWaitMs;
        while (game.up()) {
            if (System.currentTimeMillis() > until) {
                throw new Problem("world.stillUp", "The server was still running after it was stopped.");
            }
            Thread.sleep(pollMs);
        }
    }

    /** Waits for the log's Done after t0, then for the console. */
    private void awaitUp(long t0) throws IOException, InterruptedException {
        long until = t0 + upWaitMs;
        long downSince = -1;
        while (true) {
            Long at = game.startedAt();
            if (at != null && at >= t0 - 2000) {
                try {
                    game.run("seed");
                    return;
                } catch (IOException e) {
                    // the console isn't open yet
                }
            }
            long now = System.currentTimeMillis();
            if (!game.up()) {
                if (downSince < 0) downSince = now;
                else if (now - downSince > downWaitMs) {
                    throw new Problem("world.notStarted", "The server stopped again while starting; its log says why.");
                }
            } else {
                downSince = -1;
            }
            if (now > until) {
                throw new Problem("world.startTimeout", "The server did not finish starting within "
                    + (upWaitMs / 60_000) + " minutes.", "minutes", upWaitMs / 60_000);
            }
            Thread.sleep(pollMs);
        }
    }

    // ---- checking what the page sends ---------------------------------------------------------------------------

    /** A seed as the page typed it; a random one when empty. */
    static String checkSeed(String seed) throws RequestError {
        if (seed == null || seed.isBlank()) return String.valueOf(new SecureRandom().nextLong());
        String s = seed.strip();
        if (s.length() > 64 || !s.chars().allMatch(c -> c >= 0x20 && c != 0x7f)) {
            throw new RequestError("world.seed", "A seed is up to 64 characters, without control characters.");
        }
        return s;
    }

    /** The seed the game makes of a typed one: the number itself, or the text's hash, as WorldOptions.parseSeed. */
    static long parseSeed(String seed) {
        String s = seed.strip();
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            return s.hashCode();
        }
    }

    /** Game rules from the page: only the common ones, with values of their kind; those at their default left out. */
    static Map<String, String> checkRules(Map<String, String> rules) throws RequestError {
        Map<String, String> out = new LinkedHashMap<>();
        if (rules == null) return out;
        for (Map.Entry<String, String> r : rules.entrySet()) {
            String def = Level.DEFAULT_RULES.get(r.getKey());
            if (!Level.COMMON_RULES.contains(r.getKey()) || def == null) {
                throw new RequestError("world.rule", "Unknown game rule: " + r.getKey(), "rule", r.getKey());
            }
            String v = r.getValue() == null ? "" : r.getValue().strip();
            boolean bool = def.equals("true") || def.equals("false");
            if (bool ? !(v.equals("true") || v.equals("false")) : !v.matches("\\d{1,7}")) {
                throw new RequestError("world.ruleValue", "Not a value for " + r.getKey() + ": " + v, "rule", r.getKey());
            }
            if (!v.equals(def)) out.put(r.getKey(), v);
        }
        return out;
    }

    /** The unwanted biomes and tags; the defaults when none are given. */
    static List<String> checkUnwanted(List<String> unwanted) throws RequestError {
        if (unwanted == null || unwanted.isEmpty()) return DEFAULT_UNWANTED;
        List<String> out = new ArrayList<>();
        for (String u : unwanted) {
            String t = u.strip();
            if (t.isEmpty()) continue;
            if (!BIOME.matcher(t).matches() || out.size() >= 24) {
                throw new RequestError("world.biome", "Not a biome or biome tag: " + t, "biome", t);
            }
            if (!out.contains(t)) out.add(t);
        }
        return out.isEmpty() ? DEFAULT_UNWANTED : out;
    }

    // ---- files --------------------------------------------------------------------------------------------------

    static Level readLevel(Path world) {
        try {
            return Level.read(Files.readAllBytes(world.resolve("level.dat")));
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    /** Sets values in server.properties, in place, escaped the way Properties reads them; the rest stays as it was. */
    static void setProperties(Path file, Map<String, String> values) throws IOException {
        List<String> lines = Files.isRegularFile(file)
            ? new ArrayList<>(Files.readAllLines(file, StandardCharsets.ISO_8859_1)) : new ArrayList<>();
        for (Map.Entry<String, String> v : values.entrySet()) Main.setProperty(lines, v.getKey(), escape(v.getValue()));
        Path temp = file.resolveSibling("server.properties.dashboard");
        Files.write(temp, lines, StandardCharsets.ISO_8859_1);
        Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** A value as a .properties file holds it: ASCII, with backslashes and anything else escaped. */
    static String escape(String value) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c == '\\') b.append("\\\\");
            else if (c == ' ' && i == 0) b.append("\\ ");
            else if (c < 0x20 || c > 0x7e) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.toString();
    }

    static void deleteTree(Path root) throws IOException {
        if (!Files.exists(root, java.nio.file.LinkOption.NOFOLLOW_LINKS)) return;
        Files.walkFileTree(root, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                Files.delete(file);
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult postVisitDirectory(Path dir, IOException e) throws IOException {
                if (e != null) throw e;
                Files.delete(dir);
                return FileVisitResult.CONTINUE;
            }
        });
    }

    private static Problem answerProblem(String answer) {
        String a = Rcon.strip(answer).strip();
        return new Problem("world.answer", "The game answered: " + a, "answer", a);
    }

    static Problem problem(Exception e) {
        if (e instanceof Problem p) return p;
        if (e instanceof RequestError r) return r.problem();
        if (e instanceof IOException io) return Problem.of(io);
        if (e instanceof InterruptedException) return new Problem("world.interrupted", "Interrupted.");
        return new Problem("world.failed", String.valueOf(e.getMessage() == null ? e : e.getMessage()));
    }
}
