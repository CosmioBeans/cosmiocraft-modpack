package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.function.BooleanSupplier;

/**
 * Whether the server's updater (this jar's update command, or the update.sh and update.ps1 of older releases) is at
 * work. It holds the folder cosmiocraft/lock for as long as it runs, with its process id in lock/pid. A lock whose
 * process has gone is stale: an install or update that was killed. A lock without a pid file (the install.sh and
 * updaters of older releases, or one that has just made the folder) counts for twelve hours here, and stands for the
 * updater.
 *
 * <p>A process id alone names a process only until the machine restarts: after a power cut in the middle of an
 * update, another program has that number (the low numbers go to the same services at every start), and the lock
 * would stand until someone removed it by hand. So this updater writes a second line under its id, its {@link
 * #mark}, and a lock whose process runs but has another mark is stale too. The scripts write the id alone and read
 * the first line alone.
 *
 * <p>An update the dashboard started itself ({@link PackUpdate}) counts from the moment it starts, before its updater
 * has taken the lock.
 */
public final class UpdateLock {
    private static final long NO_PID_COUNTS_MS = 12L * 3_600_000;
    /** The folder beside the lock that a taker of a stale lock holds while it takes it over. */
    static final String TAKEOVER = "lock.takeover";
    private static final long TAKEOVER_LEFT_MS = 60_000;

    private final Path folder;
    private volatile BooleanSupplier ownJob = () -> false;

    public UpdateLock(Path server) {
        this.folder = server.resolve("cosmiocraft").resolve("lock");
    }

    /** Names the dashboard's own update job, which counts as a running update while it is under way. */
    void alsoWhile(BooleanSupplier job) {
        ownJob = job;
    }

    public boolean running() {
        if (ownJob.getAsBoolean()) return true;
        if (!Files.isDirectory(folder)) return false;
        Path pid = folder.resolve("pid");
        try {
            if (Files.isRegularFile(pid)) {
                String[] words = Files.readString(pid, StandardCharsets.UTF_8).strip().split("\\s+");
                return holds(Long.parseLong(words[0]), words.length > 1 ? words[1] : null);
            }
            long age = System.currentTimeMillis() - Files.getLastModifiedTime(folder).toMillis();
            return age < NO_PID_COUNTS_MS;
        } catch (IOException | RuntimeException e) {
            // unreadable while it is being written: an update is starting
            return true;
        }
    }

    /** What {@link #take} did. */
    enum Taken { TAKEN, TAKEN_OVER, BUSY }

    /**
     * Takes the lock for this process: makes the folder, with this process's id in it. A lock whose process has gone
     * is taken over; one held by a running process, or without a pid, is left as it is.
     *
     * <p>Two updaters can find the same stale lock at once, and the second could drop the lock the first has just
     * taken. So only the one that makes the folder lock.takeover beside it may take it over, and it looks at the lock
     * again once it has; install.sh and update.ps1 take over the same way. A taker holds lock.takeover for
     * milliseconds: one older than a minute was left by a run that was killed, and goes.
     */
    Taken take() throws IOException {
        if (makeFolder()) {
            writePid();
            return Taken.TAKEN;
        }
        if (!stale()) return Taken.BUSY;
        Path guard = folder.resolveSibling(TAKEOVER);
        if (!makeGuard(guard)) return Taken.BUSY;
        try {
            if (makeFolder()) {
                writePid();
                return Taken.TAKEN;
            }
            if (!stale()) return Taken.BUSY;
            drop();
            if (!makeFolder()) return Taken.BUSY;
            writePid();
            return Taken.TAKEN_OVER;
        } finally {
            Files.deleteIfExists(guard);
        }
    }

    private void writePid() throws IOException {
        String mark = mark(ProcessHandle.current());
        Files.writeString(folder.resolve("pid"), ProcessHandle.current().pid() + "\n" + (mark == null ? "" : mark + "\n"),
            StandardCharsets.UTF_8);
    }

    /** Whether the lock names a process that has gone (not one without a pid, which stands for an installer). */
    private boolean stale() {
        try {
            String[] words = Files.readString(folder.resolve("pid"), StandardCharsets.UTF_8).strip().split("\\s+");
            return !holds(Long.parseLong(words[0]), words.length > 1 ? words[1] : null);
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    /**
     * Whether the process with this id is the one that took the lock: it runs, and its mark is the one written with
     * the id. Without a written mark (a script's lock), or where this process's mark can't be read or is of another
     * kind, the id alone decides, as it did.
     */
    static boolean holds(long pid, String mark) {
        ProcessHandle p = ProcessHandle.of(pid).orElse(null);
        if (p == null || !p.isAlive()) return false;
        if (mark == null) return true;
        String now = mark(p);
        return now == null || !kind(now).equals(kind(mark)) || now.equals(mark);
    }

    private static String kind(String mark) {
        int colon = mark.indexOf(':');
        return colon < 0 ? "" : mark.substring(0, colon);
    }

    /**
     * What tells a process from a later one with the same id, in one word; null when it can't be read. On Linux the
     * machine's boot id and the process's start in clock ticks since that boot ("boot:..."), neither of which a
     * change of the clock moves; elsewhere the moment the system recorded for its start ("start:...").
     */
    static String mark(ProcessHandle p) {
        try {
            Path boot = Path.of("/proc/sys/kernel/random/boot_id");
            if (Files.isRegularFile(boot)) {
                // The name in the second field may hold spaces and brackets: the fields are counted after its end.
                String stat = Files.readString(Path.of("/proc/" + p.pid() + "/stat"), StandardCharsets.ISO_8859_1);
                String[] fields = stat.substring(stat.lastIndexOf(')') + 2).split(" ");
                return "boot:" + Files.readString(boot, StandardCharsets.US_ASCII).strip() + ":" + fields[19];
            }
        } catch (IOException | RuntimeException e) {
            return null;
        }
        return p.info().startInstant().map(start -> "start:" + start.toEpochMilli()).orElse(null);
    }

    private static boolean makeGuard(Path guard) throws IOException {
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                Files.createDirectory(guard);
                return true;
            } catch (java.nio.file.FileAlreadyExistsException e) {
                try {
                    long age = System.currentTimeMillis() - Files.getLastModifiedTime(guard).toMillis();
                    if (age < TAKEOVER_LEFT_MS) return false;
                    Files.deleteIfExists(guard);
                } catch (java.nio.file.NoSuchFileException released) {
                    // let go meanwhile: try again
                }
            }
        }
        return false;
    }

    private boolean makeFolder() throws IOException {
        Files.createDirectories(folder.getParent());
        try {
            Files.createDirectory(folder);
            return true;
        } catch (java.nio.file.FileAlreadyExistsException e) {
            return false;
        }
    }

    /** The process id in lock/pid, or null when there is none. */
    Long holder() {
        try {
            String first = Files.readString(folder.resolve("pid"), StandardCharsets.UTF_8).strip().split("\\s+")[0];
            return Long.parseLong(first);
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    /** Lets the lock go: the pid file, then the folder, if nothing else is in it. */
    void drop() {
        try {
            Files.deleteIfExists(folder.resolve("pid"));
            Files.deleteIfExists(folder);
        } catch (IOException ignored) {
            // something else is in the folder: it isn't this updater's to remove
        }
    }

    /** Throws when an update is running: nothing that stops, starts or backs up the server may run beside it. */
    public void refuse() throws RequestError {
        if (running()) {
            throw new RequestError("update.running",
                "An update of the server is running. Start, stop, restart and backups wait until it finishes.");
        }
    }
}
