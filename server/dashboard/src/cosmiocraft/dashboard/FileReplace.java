package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.AccessDeniedException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.FileSystemException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFileAttributeView;
import java.nio.file.attribute.PosixFileAttributes;
import java.nio.file.attribute.PosixFilePermissions;

/**
 * Puts a finished file in place of the one it replaces, in one step, so nothing ever reads half of it. On Windows a
 * file that another program holds open for a moment (antivirus, the search indexer, a backup or sync tool) can't be
 * replaced: the move is tried again for up to five seconds there. A file that can't be moved in the end is deleted.
 * {@link #write} is the whole of it for a file whose content is at hand.
 */
final class FileReplace {
    static final int TRIES = 20;
    static final long WAIT_MS = 250;
    private static final boolean WINDOWS = System.getProperty("os.name", "").startsWith("Windows");

    private FileReplace() {}

    /** What the new file is called while it is written: the file's name with this after it. */
    static final String NEW = ".new";

    /** Writes a text file as UTF-8; see {@link #write(Path, byte[])}. */
    static void write(Path file, String text) throws IOException {
        write(file, text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    /**
     * Writes a file whole: to a new file beside it, which then takes its place, so a power cut or a full disk leaves
     * the old file or the new one and never half of one. The new file takes the old one's owner, group and
     * permissions, and is private until it has them. Missing folders are made; a file that wasn't there gets the
     * folder's defaults.
     *
     * <p>Three files are written in place, as all were before: a link (the file it leads to keeps its place), a file
     * whose folder takes no new file, and a file whose owner the new one can't be given (it is someone else's, and
     * this isn't root).
     */
    static void write(Path file, byte[] bytes) throws IOException {
        Path parent = file.toAbsolutePath().getParent();
        if (parent != null) Files.createDirectories(parent);
        boolean had = Files.exists(file);
        Path temp = file.resolveSibling(file.getFileName() + NEW);
        if (Files.isSymbolicLink(file) || !begin(temp, had)) {
            Files.write(file, bytes);
            return;
        }
        try {
            Files.write(temp, bytes);
            if (had && !like(file, temp)) {
                Files.delete(temp);
                Files.write(file, bytes);
                return;
            }
        } catch (IOException e) {
            deleteQuietly(temp);
            throw e;
        }
        move(temp, file);
    }

    /** Makes the empty new file, private when it replaces a file; false when the folder takes no new file. */
    private static boolean begin(Path temp, boolean replaces) throws IOException {
        try {
            if (replaces) {
                createPrivate(temp);
            } else {
                Files.deleteIfExists(temp);
                Files.createFile(temp);
            }
            return true;
        } catch (AccessDeniedException e) {
            return false;
        }
    }

    /**
     * Gives a new file the owner, group and permissions of the one it replaces; false when the owner or group differs
     * and can't be set. Without POSIX permissions (Windows) the file has its folder's, as the old one had.
     */
    private static boolean like(Path old, Path file) throws IOException {
        PosixFileAttributeView view = Files.getFileAttributeView(file, PosixFileAttributeView.class);
        if (view == null) return true;
        PosixFileAttributes was = Files.readAttributes(old, PosixFileAttributes.class);
        PosixFileAttributes now = view.readAttributes();
        try {
            if (!was.owner().equals(now.owner())) view.setOwner(was.owner());
            if (!was.group().equals(now.group())) view.setGroup(was.group());
        } catch (FileSystemException e) {
            return false;
        }
        view.setPermissions(was.permissions());
        return true;
    }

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
