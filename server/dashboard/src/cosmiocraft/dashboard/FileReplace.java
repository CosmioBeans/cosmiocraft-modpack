package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.AccessDeniedException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.FileSystemException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;

/**
 * Puts a finished file in place of the one it replaces, in one step, so nothing ever reads half of it. On Windows a
 * file that another program holds open for a moment (antivirus, the search indexer, a backup or sync tool) can't be
 * replaced: the move is tried again for up to five seconds there. A file that can't be moved in the end is deleted.
 */
final class FileReplace {
    static final int TRIES = 20;
    static final long WAIT_MS = 250;
    private static final boolean WINDOWS = System.getProperty("os.name", "").startsWith("Windows");

    private FileReplace() {}

    /** Moves {@code temp} over {@code target}, replacing it. */
    static void move(Path temp, Path target) throws IOException {
        for (int attempt = 1; ; attempt++) {
            try {
                try {
                    Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                } catch (AtomicMoveNotSupportedException e) {
                    Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING);
                }
                return;
            } catch (FileSystemException e) {
                // Held open: access denied when the target is open, a plain FileSystemException (sharing violation)
                // when the new file is. Anything else, or the last try, is final.
                boolean held = e instanceof AccessDeniedException || e.getClass() == FileSystemException.class;
                if (!WINDOWS || !held || attempt >= TRIES) {
                    deleteQuietly(temp);
                    throw e;
                }
                try {
                    Thread.sleep(WAIT_MS);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    deleteQuietly(temp);
                    throw e;
                }
            } catch (IOException e) {
                deleteQuietly(temp);
                throw e;
            }
        }
    }

    /**
     * Makes an empty file only its owner can read, in place of one left by an earlier run. On Windows it takes its
     * folder's permissions: the server folder is its owner's own.
     */
    static void createPrivate(Path file) throws IOException {
        Files.deleteIfExists(file);
        try {
            Files.createFile(file, PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
        } catch (UnsupportedOperationException e) {
            Files.createFile(file);
        }
    }

    private static void deleteQuietly(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException ignored) {
            // the caller's error says what went wrong; a leftover temporary file is harmless
        }
    }
}
