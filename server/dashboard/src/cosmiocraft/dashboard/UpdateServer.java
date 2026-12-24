package cosmiocraft.dashboard;

import java.io.BufferedReader;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The game server around an update: the update that waits for its next start, stopping and starting it through the
 * service's control pipes or the commands in settings.conf, and watching a start until the world is up.
 */
final class UpdateServer extends UpdatePart {
    UpdateServer(Update run) {
        super(run);
    }

    /** The version that waits in cosmiocraft/pending for the server's next start, or null. */
    String pendingVersion() throws IOException {
        Path ready = pending.resolve("ready");
        if (!Files.isRegularFile(ready)) return null;
        for (String l : Files.readAllLines(ready, StandardCharsets.UTF_8)) {
            if (l.startsWith("version=")) return l.substring(8).strip();
        }
        return "?";
    }

    /** Drops the update that waits: its ready file first, so that a start never takes part of it. */
    void clearPending() throws IOException {
        Files.deleteIfExists(pending.resolve("ready"));
        UpdateBackup.deleteTree(pending);
    }

    /** Runs stop or start: through the service's control pipes, or the command in settings.conf. */
    boolean serverCommand(String verb) throws IOException {
        if (control != null) {
            Path dir = Path.of(control);
            Files.writeString(dir.resolve("request"), verb + " \n", StandardCharsets.UTF_8, StandardOpenOption.WRITE);
            try (BufferedReader r = Files.newBufferedReader(dir.resolve("reply"), StandardCharsets.UTF_8)) {
                return "0".equals(r.readLine());
            }
        }
        String command = verb.equals("stop") ? settings.stopCommand() : settings.startCommand();
        if (command.isEmpty()) return false;
        List<String> shell = windows ? List.of("cmd.exe", "/c", command) : List.of("/bin/sh", "-c", command);
        return outside.run(shell, server, Map.of(), null) == 0;
    }

    /** Stops the server and waits for it; stops the update when it is still running after ten minutes. */
    void stopServer() throws Update.Stop, IOException {
        step("Stopping the server");
        if (control != null || !settings.stopCommand().isEmpty()) {
            if (!serverCommand("stop")) {
                warn("The stop command failed: " + (control != null ? "systemctl stop " + service : settings.stopCommand()));
            }
        } else {
            note("Stop it now: type stop in its " + (windows ? "window" : "console") + ". Waiting for it to close...");
        }
        for (int waited = 0; outside.serverRunning(server); waited++) {
            if (waited >= 600) throw new Update.Stop("the server is still running after 10 minutes. Nothing was changed.");
            pause(1000);
        }
        note("Stopped.");
    }

    /** Starts the server with START_COMMAND and watches its log until it is up; false when it didn't come up. */
    boolean startAndWatch() throws IOException {
        step("Starting the server");
        Path log = server.resolve("logs").resolve("latest.log");
        long since = System.currentTimeMillis();
        pause(1000);
        if (!serverCommand("start")) {
            warn("The start command failed: " + settings.startCommand());
            return false;
        }
        note("Waiting for it to finish starting (up to " + settings.startTimeout() + " seconds; the first start takes longest)...");
        Pattern done = Pattern.compile("Done \\(([^)]*)\\)");
        Pattern failed = Pattern.compile("Missing or unsupported mandatory dependencies|Crash report saved|Failed to start the minecraft server");
        for (int waited = 0; waited < settings.startTimeout(); waited += 5) {
            pause(5000);
            if (!Files.isRegularFile(log) || Files.getLastModifiedTime(log).toMillis() < since) continue;
            String text;
            try {
                text = Files.readString(log, StandardCharsets.UTF_8);
            } catch (IOException e) {
                continue;
            }
            Matcher m = done.matcher(text);
            if (m.find()) {
                note("Running: Done (" + m.group(1) + ").");
                return true;
            }
            if (failed.matcher(text).find()) break;
            // The game keeps its log open while it runs: once nothing has it open, it has exited. (Java can't see
            // another program's command line on Windows, so the log tells there until the world is loaded.)
            if (waited >= 30 && !outside.serverRunning(server) && !heldOpen(log)) {
                warn("The server stopped while it was starting.");
                break;
            }
        }
        warn("The server didn't finish starting. The end of its log:");
        if (Files.isRegularFile(log)) {
            List<String> hits = new ArrayList<>();
            for (String l : Files.readAllLines(log, StandardCharsets.UTF_8)) {
                if (l.matches(".*(/ERROR\\]|Missing or unsupported|requires |Crash report).*")) hits.add(l);
            }
            for (String l : hits.subList(Math.max(0, hits.size() - 15), hits.size())) {
                err.println("     " + l.substring(0, Math.min(220, l.length())));
            }
        }
        return false;
    }

    /**
     * Whether a program has the file open, on Windows. The game's logger keeps latest.log open with Java's
     * RandomAccessFile, which doesn't let others rename the file: renaming it fails then, and a rename that works is
     * undone at once. Elsewhere this says no.
     */
    boolean heldOpen(Path file) {
        if (!windows || !Files.isRegularFile(file)) return false;
        Path probe = file.resolveSibling(file.getFileName() + ".probe");
        try {
            Files.move(file, probe, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            return true;
        }
        quietly(() -> Files.move(probe, file, StandardCopyOption.ATOMIC_MOVE));
        return false;
    }
}
