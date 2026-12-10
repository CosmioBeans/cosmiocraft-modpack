package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Whether the server's updater (update.sh, update.ps1) is at work. It holds the folder cosmiocraft/lock for as long
 * as it runs, with its process id in lock/pid. A lock whose process has gone is stale: an update that was killed. A
 * lock without a pid file (an older updater, or one that has just made the folder) counts for twelve hours.
 */
public final class UpdateLock {
    private static final long NO_PID_COUNTS_MS = 12L * 3_600_000;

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

    /** Throws when an update is running: nothing that stops, starts or backs up the server may run beside it. */
    public void refuse() throws RequestError {
        if (running()) {
            throw new RequestError("update.running",
                "An update of the server is running. Start, stop, restart and backups wait until it finishes.");
        }
    }
}
