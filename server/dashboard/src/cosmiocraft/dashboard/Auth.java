package cosmiocraft.dashboard;

import java.io.Console;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * The dashboard's one password and the sessions it opens. Only a salted PBKDF2 hash of the password is kept
 * (cosmiocraft/dashboard/password, readable by the server's account only); the owner sets it on the server with the
 * dashboard's "password" command. A session is a random token in a cookie; the dashboard keeps only its SHA-256, so
 * the sessions file can't be used to log in.
 *
 * <p>Signing in takes one attempt at a time from each address: a second one while the first is still being checked
 * is turned away, so the wait after five wrong passwords can't be outrun by sending many at once. Only a few checks
 * run at the same time in all, as each takes the processor for a moment.
 */
public final class Auth {
    private static final int ITERATIONS = 600_000;
    private static final long SESSION_MS = 30L * 24 * 3_600_000;
    private static final int FREE_TRIES = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    /** How a sign-in went. LOCKED: wrong, and the address must now wait before it tries again. */
    public enum Outcome { OK, WRONG, LOCKED, WAIT, BUSY, NO_PASSWORD }

    /** An outcome, and for WAIT how long, in milliseconds. */
    public record SignIn(Outcome outcome, long waitMs) {}

    private final Path passwordFile;
    private final Path sessionsFile;
    /** SHA-256 of the token (base64) to when the session ends. */
    private final Map<String, Long> sessions = new ConcurrentHashMap<>();
    private final Map<String, long[]> failures = new HashMap<>();
    private final Set<String> checking = new HashSet<>();
    private final Semaphore checks = new Semaphore(4);

    public Auth(Path data) {
        this.passwordFile = data.resolve("password");
        this.sessionsFile = data.resolve("sessions");
        loadSessions();
    }

    public boolean hasPassword() {
        return Files.isRegularFile(passwordFile);
    }

    // ---- the password -------------------------------------------------------------------------------------------

    static String hash(char[] password, byte[] salt, int iterations) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(password, salt, iterations, 256);
        try {
            byte[] key = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            return Base64.getEncoder().encodeToString(key);
        } finally {
            spec.clearPassword();
        }
    }

    public void setPassword(char[] password) throws IOException {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        String line;
        try {
            line = "pbkdf2-sha256$" + ITERATIONS + "$" + Base64.getEncoder().encodeToString(salt) + "$"
                + hash(password, salt, ITERATIONS) + "\n";
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        }
        writePrivate(passwordFile, line);
        // A new password ends every session.
        sessions.clear();
        saveSessions();
    }

    /** Checks a password against the stored hash, taking the same time whatever it is. */
    public boolean check(char[] password) {
        try {
            if (!hasPassword()) return false;
            String[] parts = Files.readString(passwordFile, StandardCharsets.UTF_8).strip().split("\\$");
            if (parts.length != 4 || !parts[0].equals("pbkdf2-sha256")) return false;
            int iterations = Integer.parseInt(parts[1]);
            byte[] salt = Base64.getDecoder().decode(parts[2]);
            byte[] expected = Base64.getDecoder().decode(parts[3]);
            byte[] actual = Base64.getDecoder().decode(hash(password, salt, iterations));
            return MessageDigest.isEqual(expected, actual);
        } catch (IOException | GeneralSecurityException | RuntimeException e) {
            return false;
        }
    }

    /** The "password" command: asks twice on the terminal, without showing what is typed. */
    public static int passwordCommand(Path data) throws IOException {
        Console console = System.console();
        if (console == null) {
            System.err.println("This command needs an interactive terminal: the password is read without echo.");
            return 2;
        }
        Files.createDirectories(data);
        Auth auth = new Auth(data);
        System.out.println(auth.hasPassword()
            ? "New dashboard password. It replaces the current one and ends every session."
            : "Dashboard password: at least 10 characters, not used for any other account.");
        for (int tries = 0; tries < 3; tries++) {
            char[] first = console.readPassword("Password: ");
            if (first == null) return 1;
            if (first.length < 10) {
                System.out.println("Too short: " + first.length + " characters, 10 is the minimum.");
                Arrays.fill(first, '\0');
                continue;
            }
            char[] second = console.readPassword("Confirm password: ");
            if (second == null) return 1;
            boolean same = Arrays.equals(first, second);
            Arrays.fill(second, '\0');
            if (!same) {
                Arrays.fill(first, '\0');
                System.out.println("The passwords do not match.");
                continue;
            }
            auth.setPassword(first);
            Arrays.fill(first, '\0');
            System.out.println("Password saved. Only a salted hash is stored, in " + auth.passwordFile + ".");
            return 0;
        }
        System.out.println("Password unchanged.");
        return 1;
    }

    // ---- logging in ---------------------------------------------------------------------------------------------

    /** One sign-in attempt from an address. */
    public SignIn signIn(String address, char[] password) {
        synchronized (this) {
            long wait = waitFor(address);
            if (wait > 0) return new SignIn(Outcome.WAIT, wait);
            if (checking.contains(address) || !checks.tryAcquire()) return new SignIn(Outcome.BUSY, 0);
            checking.add(address);
        }
        try {
            if (!hasPassword()) return new SignIn(Outcome.NO_PASSWORD, 0);
            boolean right = password != null && check(password);
            synchronized (this) {
                if (right) {
                    failures.remove(address);
                    return new SignIn(Outcome.OK, 0);
                }
                return new SignIn(failed(address) ? Outcome.LOCKED : Outcome.WRONG, 0);
            }
        } finally {
            synchronized (this) {
                checking.remove(address);
                checks.release();
            }
        }
    }

    /** How long someone at this address must wait before trying again, in milliseconds; 0 when they can try now. */
    synchronized long waitFor(String address) {
        long[] f = failures.get(address);
        if (f == null) return 0;
        return Math.max(0, f[1] - System.currentTimeMillis());
    }

    /**
     * Counts a wrong password: after five, each further try waits longer, up to fifteen minutes. Returns whether this
     * one began the wait.
     */
    private boolean failed(String address) {
        long now = System.currentTimeMillis();
        long[] f = failures.computeIfAbsent(address, a -> new long[2]);
        f[0]++;
        if (f[0] >= FREE_TRIES) f[1] = now + Math.min(15 * 60_000L, 1000L << Math.min(20, f[0] - FREE_TRIES + 1));
        if (failures.size() > 10_000) failures.clear();
        return f[0] == FREE_TRIES;
    }

    /** Opens a session and returns its token, for the cookie. */
    public String open() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sessions.put(digest(token), System.currentTimeMillis() + SESSION_MS);
        saveSessions();
        return token;
    }

    public boolean valid(String token) {
        if (token == null || token.isEmpty() || token.length() > 100) return false;
        String key = digest(token);
        Long until = sessions.get(key);
        if (until == null) return false;
        if (until < System.currentTimeMillis()) {
            sessions.remove(key);
            return false;
        }
        return true;
    }

    public void close(String token) {
        if (token != null && sessions.remove(digest(token)) != null) saveSessions();
    }

    private static String digest(String token) {
        try {
            return Base64.getEncoder().encodeToString(
                MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private void loadSessions() {
        if (!Files.isRegularFile(sessionsFile)) return;
        try {
            long now = System.currentTimeMillis();
            for (String line : Files.readAllLines(sessionsFile, StandardCharsets.UTF_8)) {
                String[] p = line.split(" ");
                if (p.length != 2) continue;
                long until = Long.parseLong(p[1]);
                if (until > now) sessions.put(p[0], until);
            }
        } catch (IOException | RuntimeException ignored) {
            // everyone logs in again
        }
    }

    private synchronized void saveSessions() {
        StringBuilder out = new StringBuilder();
        long now = System.currentTimeMillis();
        for (Iterator<Map.Entry<String, Long>> it = sessions.entrySet().iterator(); it.hasNext(); ) {
            Map.Entry<String, Long> e = it.next();
            if (e.getValue() < now) {
                it.remove();
                continue;
            }
            out.append(e.getKey()).append(' ').append(e.getValue()).append('\n');
        }
        try {
            writePrivate(sessionsFile, out.toString());
        } catch (IOException ignored) {
            // sessions last until the dashboard restarts
        }
    }

    /** Writes a file only its owner can read, replacing the old one in one step. */
    static void writePrivate(Path file, String text) throws IOException {
        Files.createDirectories(file.getParent());
        Path temp = file.resolveSibling(file.getFileName() + ".new");
        Files.deleteIfExists(temp);
        try {
            Files.createFile(temp, PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
        } catch (UnsupportedOperationException e) {
            // Windows: the server folder is the owner's own.
            Files.createFile(temp);
        }
        Files.writeString(temp, text, StandardCharsets.UTF_8);
        Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }
}
