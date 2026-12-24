package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * The real machine for the updater: HTTPS downloads, the free space on a disk, GitHub's newest release, the server's
 * lock and processes, and programs run in a console.
 */
final class UpdateLive implements UpdateOutside {
    private static final String AGENT = "cosmiocraft-server-tool";

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) uri(url).toURL().openConnection();
        c.setConnectTimeout(20_000);
        c.setReadTimeout(60_000);   // a download that stalls for a minute is tried again
        c.setInstanceFollowRedirects(true);   // never from https to http
        c.setRequestProperty("User-Agent", AGENT);
        return c;
    }

    /** The address with what java.net.URI refuses (brackets, spaces, other characters) percent-encoded. */
    static URI uri(String url) throws IOException {
        StringBuilder sb = new StringBuilder();
        for (byte b : url.getBytes(StandardCharsets.UTF_8)) {
            int c = b & 0xff;
            if (c <= 0x20 || c >= 0x7f || "[]{}|\\^`<>\"".indexOf(c) >= 0) sb.append('%').append(String.format("%02X", c));
            else sb.append((char) c);
        }
        try {
            return new URI(sb.toString());
        } catch (java.net.URISyntaxException e) {
            throw new IOException("not an address: " + url);
        }
    }

    @Override
    public void download(String url, Path file, String algorithm, String hex, long size, UpdateOutput.Meter meter) throws IOException {
        Path part = file.resolveSibling(file.getFileName() + ".part");
        long limit = size > 0 ? size : MAX_UNLISTED;
        String problem = "";
        for (int attempt = 1; attempt <= 3; attempt++) {
            try {
                HttpURLConnection c = open(url);
                int code = c.getResponseCode();
                if (code != 200) {
                    problem = "HTTP " + code;
                    c.disconnect();
                } else {
                    MessageDigest md = MessageDigest.getInstance(algorithm);
                    long announced = c.getContentLengthLong();
                    if (announced > limit) {
                        c.disconnect();
                        throw new TooLarge(limit, size > 0);
                    }
                    meter.start(announced);
                    try (InputStream body = new DigestInputStream(c.getInputStream(), md);
                         OutputStream o = Files.newOutputStream(part)) {
                        copyAtMost(body, o, limit, size > 0, meter);
                    }
                    if (HexFormat.of().formatHex(md.digest()).equalsIgnoreCase(hex)) {
                        Files.move(part, file, StandardCopyOption.REPLACE_EXISTING);
                        return;
                    }
                    problem = "the file doesn't match its " + algorithm + " checksum";
                }
            } catch (TooLarge e) {
                // The same file again would be as large: no more tries.
                Files.deleteIfExists(part);
                throw e;
            } catch (IOException e) {
                problem = e.getMessage() == null ? e.toString() : e.getMessage();
            } catch (NoSuchAlgorithmException e) {
                throw new IOException(e);
            }
            Files.deleteIfExists(part);
            UpdatePart.pause(2000L * attempt);
        }
        throw new IOException(problem);
    }

    @Override
    public long freeSpace(Path folder) throws IOException {
        return Files.getFileStore(folder).getUsableSpace();
    }

    @Override
    public String latestTag(String repository) throws IOException {
        HttpURLConnection c = open("https://api.github.com/repos/" + repository + "/releases/latest");
        c.setRequestProperty("Accept", "application/vnd.github+json");
        c.setReadTimeout(15_000);
        if (c.getResponseCode() != 200) throw new IOException("GitHub answered HTTP " + c.getResponseCode());
        try (InputStream i = c.getInputStream()) {
            return Json.string(Json.object(Json.parse(new String(i.readAllBytes(), StandardCharsets.UTF_8))).get("tag_name"));
        } catch (Json.JsonException e) {
            throw new IOException("GitHub's answer isn't JSON");
        }
    }

    @Override
    public String text(String url) throws IOException {
        HttpURLConnection c = open(url);
        if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
        try (InputStream i = c.getInputStream()) {
            return new String(i.readNBytes(1 << 20), StandardCharsets.UTF_8);
        }
    }

    @Override
    public boolean serverRunning(Path server) {
        return sessionLockHeld(server) || serverProcess(server);
    }

    @Override
    public int run(List<String> command, Path folder, Map<String, String> env, Path output) throws IOException {
        ProcessBuilder pb = new ProcessBuilder(command).directory(folder.toFile());
        pb.environment().putAll(env);
        if (output == null) {
            pb.inheritIO();
        } else {
            pb.redirectErrorStream(true).redirectOutput(output.toFile()).redirectInput(ProcessBuilder.Redirect.INHERIT);
        }
        Process p = pb.start();
        try {
            return p.waitFor();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            p.destroy();
            throw new IOException("interrupted");
        }
    }

    /** Copies a download, and stops with TooLarge once more than {@code limit} bytes have come. */
    static void copyAtMost(InputStream in, OutputStream out, long limit, boolean listed, UpdateOutput.Meter meter) throws IOException {
        byte[] buffer = new byte[1 << 16];
        long total = 0;
        int n;
        while ((n = in.read(buffer)) > 0) {
            total += n;
            if (total > limit) throw new TooLarge(limit, listed);
            out.write(buffer, 0, n);
            if (meter != null) meter.add(n);
        }
    }

    /**
     * Whether the game holds the world's session.lock, which it locks while the world is loaded. Trying the lock for
     * a moment tells. On Windows a program can also keep others from opening the file at all, and that counts as held
     * too; elsewhere a file that can't be opened says nothing.
     */
    static boolean sessionLockHeld(Path server) {
        String level = "world";
        try {
            String v = ServerProperties.read(server.resolve("server.properties")).getProperty("level-name", "").strip();
            if (!v.isEmpty()) level = v;
        } catch (RuntimeException ignored) {
            // the default
        }
        Path lock = server.resolve(level).resolve("session.lock");
        if (!Files.isRegularFile(lock)) return false;
        try (FileChannel ch = FileChannel.open(lock, StandardOpenOption.WRITE)) {
            FileLock l;
            try {
                l = ch.tryLock();
            } catch (OverlappingFileLockException e) {
                return true;
            } catch (IOException e) {
                return true;   // Windows: another process has locked it
            }
            if (l == null) return true;
            l.release();
            return false;
        } catch (IOException e) {
            return Machine.WINDOWS;
        }
    }

    /**
     * Whether a Java program works in the server folder: the game, before it has loaded the world. Linux shows each
     * program's working folder in /proc, and macOS through lsof; on Windows the game keeps the folder's log open.
     * This process and the ones that started it (an update that runs the next release's updater) don't count.
     */
    static boolean serverProcess(Path server) {
        Set<Long> skip = new HashSet<>();
        for (ProcessHandle h = ProcessHandle.current(); h != null; h = h.parent().orElse(null)) skip.add(h.pid());
        Path proc = Path.of("/proc");
        if (Files.isDirectory(proc.resolve("self"))) {
            try (DirectoryStream<Path> dir = Files.newDirectoryStream(proc)) {
                for (Path p : dir) {
                    String name = p.getFileName().toString();
                    if (!name.chars().allMatch(Character::isDigit) || skip.contains(Long.parseLong(name))) continue;
                    try {
                        if (!Files.readSymbolicLink(p.resolve("cwd")).equals(server)) continue;
                        String comm = Files.readString(p.resolve("comm"), StandardCharsets.UTF_8).strip();
                        if (comm.startsWith("java")) return true;
                    } catch (IOException | SecurityException ignored) {
                        // another account's process
                    }
                }
            } catch (IOException ignored) {
                // nothing to see
            }
            return false;
        }
        if (Machine.WINDOWS) return Machine.logInUse(server);
        if (lsofSees(server, skip)) return true;
        String folder = server.toString().toLowerCase(Locale.ROOT);
        return ProcessHandle.allProcesses().anyMatch(h -> {
            if (skip.contains(h.pid())) return false;
            var info = h.info();
            String all = (info.commandLine().orElse(info.command().orElse("")) + " "
                + String.join(" ", info.arguments().orElse(new String[0]))).toLowerCase(Locale.ROOT);
            return all.contains("java") && all.contains("user_jvm_args.txt") && all.contains(folder);
        });
    }

    /** Whether lsof lists a Java program, other than the ones in skip, whose working folder is the server folder. */
    static boolean lsofSees(Path server, Set<Long> skip) {
        try {
            Process p = new ProcessBuilder("lsof", "-a", "-d", "cwd", "-c", "java", "-Fpn")
                .redirectError(ProcessBuilder.Redirect.DISCARD).redirectInput(ProcessBuilder.Redirect.from(nullFile()))
                .start();
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (!p.waitFor(30, TimeUnit.SECONDS)) p.destroy();
            return lsofNames(out, server, skip);
        } catch (IOException e) {
            return false; // no lsof
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /** lsof -Fpn output: "p<pid>" lines, each followed by the "n<folder>" of its working folder. */
    static boolean lsofNames(String out, Path server, Set<Long> skip) {
        long pid = -1;
        for (String l : out.split("\n")) {
            if (l.startsWith("p")) {
                try {
                    pid = Long.parseLong(l.substring(1).strip());
                } catch (NumberFormatException e) {
                    pid = -1;
                }
            } else if (l.startsWith("n") && pid > 0 && !skip.contains(pid) && server.toString().equals(
                    server.getFileSystem().getPath(l.substring(1)).toString())) {
                return true;
            }
        }
        return false;
    }

    private static java.io.File nullFile() {
        return new java.io.File(Machine.WINDOWS ? "NUL" : "/dev/null");
    }
}
