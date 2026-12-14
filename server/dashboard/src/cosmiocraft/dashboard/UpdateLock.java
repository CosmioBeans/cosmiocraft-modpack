package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Whether the server's updater (this jar's update command, or the update.sh and update.ps1 of older releases) is at
 * work. It holds the folder cosmiocraft/lock for as long as it runs, with its process id in lock/pid. A lock whose
 * process has gone is stale: an install or update that was killed. A lock without a pid file (the install.sh and
 * updaters of older releases, or one that has just made the folder) counts for twelve hours here, and stands for the
 * updater.
 */
public final class UpdateLock {
    private static final long NO_PID_COUNTS_MS = 12L * 3_600_000;
    /** The folder beside the lock that a taker of a stale lock holds while it takes it over. */
    static final String TAKEOVER = "lock.takeover";
    private static final long TAKEOVER_LEFT_MS = 60_000;

    private final Path folder;

    public UpdateLock(Path server) {
        this.folder = server.resolve("cosmiocraft").resolve("lock");
    }

    public boolean running() {
        if (!Files.isDirectory(folder)) return false;
        Path pid = folder.resolve("pid");
        try {
            if (Files.isRegularFile(pid)) {
                String first = Files.readString(pid, StandardCharsets.UTF_8).strip().split("\\s+")[0];
                return ProcessHandle.of(Long.parseLong(first)).map(ProcessHandle::isAlive).orElse(false);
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
        Files.writeString(folder.resolve("pid"), ProcessHandle.current().pid() + "\n", StandardCharsets.UTF_8);
    }

    /** Whether the lock names a process that has gone (not one without a pid, which stands for an installer). */
    private boolean stale() {
        Long holder = holder();
        return holder != null && !ProcessHandle.of(holder).map(ProcessHandle::isAlive).orElse(false);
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
