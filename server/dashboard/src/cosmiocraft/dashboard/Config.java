package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Where everything is, and the dashboard's settings. The dashboard reads the server folder's own files; its settings
 * are in cosmiocraft/dashboard.conf, one NAME=value per line, and it keeps its own files (the password's hash, the
 * certificate, its history) in cosmiocraft/dashboard/.
 */
public final class Config {
    public final Path server;
    public final Path data;
    public final Path confFile;

    public final int port;
    /** Empty: every network address of this machine. */
    public final String address;
    /** The systemd service that runs the server, or empty. */
    public final String service;
    public final String startCommand;
    public final String stopCommand;
    public final int warnSeconds;
    public final Path updateBackups;
    public final Path worldBackups;
    /** How often the dashboard backs the world up, in hours (0: only on demand), and how many it keeps. */
    public volatile int backupEveryHours;
    public volatile int keepWorldBackups;
    public static final int BACKUP_HOURS_MAX = 168;
    public static final int KEEP_BACKUPS_MAX = 1000;

    public static final Map<String, String> DEFAULTS = new LinkedHashMap<>();

    static {
        DEFAULTS.put("PORT", "8443");
        DEFAULTS.put("ADDRESS", "");
        DEFAULTS.put("SERVICE", "");
        DEFAULTS.put("WORLD_BACKUPS", "");
        DEFAULTS.put("BACKUP_EVERY_HOURS", "6");
        DEFAULTS.put("KEEP_WORLD_BACKUPS", "12");
    }

    public static final class ConfigException extends RuntimeException {
        ConfigException(String message) {
            super(message);
        }
    }

    public Config(Path serverFolder) throws IOException {
        server = serverFolder.toAbsolutePath().normalize();
        if (!Files.isRegularFile(server.resolve("server.properties")) && !Files.isDirectory(server.resolve("cosmiocraft"))) {
            throw new ConfigException(server + " is not a server folder: it has no server.properties.");
        }
        data = server.resolve("cosmiocraft").resolve("dashboard");
        confFile = server.resolve("cosmiocraft").resolve("dashboard.conf");

        Map<String, String> conf = new LinkedHashMap<>(DEFAULTS);
        conf.putAll(readSettings(confFile));
        Map<String, String> updater = readSettings(server.resolve("cosmiocraft").resolve("settings.conf"));

        port = whole(conf, "PORT", 1, 65535);
        address = conf.get("ADDRESS").trim();
        service = conf.get("SERVICE").trim();
        if (!service.isEmpty() && !service.matches("[A-Za-z0-9@_.:-]+")) {
            throw new ConfigException("dashboard.conf: SERVICE is not a service name: '" + service + "'.");
        }
        startCommand = updater.getOrDefault("START_COMMAND", "").trim();
        stopCommand = updater.getOrDefault("STOP_COMMAND", "").trim();
        int warn;
        try {
            warn = Integer.parseInt(updater.getOrDefault("WARN_SECONDS", "60").trim());
        } catch (NumberFormatException e) {
            warn = 60;
        }
        warnSeconds = Math.max(0, Math.min(warn, 600));
        // Blank is the default: the server folder itself would put the world's backups inside the world.
        String backups = updater.getOrDefault("BACKUP_DIR", "").trim();
        updateBackups = folder(backups.isEmpty() ? "cosmiocraft/backups" : backups);
        String world = conf.get("WORLD_BACKUPS").trim();
        worldBackups = world.isEmpty() ? updateBackups.resolve("world") : folder(world);
        backupEveryHours = whole(conf, "BACKUP_EVERY_HOURS", 0, BACKUP_HOURS_MAX);
        keepWorldBackups = whole(conf, "KEEP_WORLD_BACKUPS", 1, KEEP_BACKUPS_MAX);
    }

    /**
     * Sets how often the dashboard backs the world up and how many of its backups it keeps: from now on, and in
     * dashboard.conf, where only the two values change. The caller checks their ranges.
     */
    public synchronized void backupSettings(int everyHours, int keep) throws IOException {
        String text = ConfigEdit.read(confFile);
        if (text == null) text = ConfigEdit.bytes(defaultFile(port, service));
        text = ConfigEdit.lineSet(text, "BACKUP_EVERY_HOURS", "=", String.valueOf(everyHours));
        text = ConfigEdit.lineSet(text, "KEEP_WORLD_BACKUPS", "=", String.valueOf(keep));
        ConfigEdit.write(confFile, text);
        backupEveryHours = everyHours;
        keepWorldBackups = keep;
    }

    /**
     * How the owner runs one of the dashboard's own commands (password, setup) on this server: with a system service,
     * the installer's password command (as root) or the release's dashboard.sh; on Windows, dashboard.bat; otherwise
     * the server folder's dashboard.sh. Never "java -jar": the launchers pick the right Java and working folder.
     */
    public String dashboardCommand(String what) {
        if (!service.isEmpty() && what.equals("password")) return service + "-dashboard-password";
        if (Machine.WINDOWS) return "dashboard.bat " + what;
        if (!service.isEmpty()) return "bash cosmiocraft/release/server/dashboard.sh --server-dir . " + what;
        return "./dashboard.sh " + what;
    }

    /** How the owner updates this server. */
    public String updateCommand() {
        if (!service.isEmpty()) return service + "-update";
        return Machine.WINDOWS ? "update.bat" : "./update.sh";
    }

    private Path folder(String value) {
        Path p = Path.of(value.trim());
        return (p.isAbsolute() ? p : server.resolve(p)).normalize();
    }

    private static int whole(Map<String, String> conf, String key, int min, int max) {
        String value = conf.get(key).trim();
        try {
            int n = Integer.parseInt(value);
            if (n >= min && n <= max) return n;
        } catch (NumberFormatException ignored) {
            // reported below
        }
        throw new ConfigException("dashboard.conf: " + key + " must be a whole number from " + min + " to " + max
            + " (it is '" + value + "').");
    }

    /**
     * START_COMMAND or STOP_COMMAND as settings.conf has it now, read at each start and stop: an update may change it
     * while the dashboard runs (1.3.0 moved the installer's START_COMMAND from run.bat to start.bat).
     */
    public String commandNow(String name, String atStart) {
        try {
            return readSettings(server.resolve("cosmiocraft").resolve("settings.conf")).getOrDefault(name, atStart).trim();
        } catch (IOException e) {
            return atStart;
        }
    }

    /** NAME=value lines; blank lines and lines starting with # are skipped, spaces around both are trimmed. */
    public static Map<String, String> readSettings(Path file) throws IOException {
        Map<String, String> out = new LinkedHashMap<>();
        if (!Files.isRegularFile(file)) return out;
        for (String raw : Files.readAllLines(file, StandardCharsets.UTF_8)) {
            String line = raw.strip();
            if (line.isEmpty() || line.startsWith("#")) continue;
            int eq = line.indexOf('=');
            if (eq <= 0) continue;
            String key = line.substring(0, eq).strip();
            if (!key.matches("[A-Za-z0-9_]+")) continue;
            out.put(key, line.substring(eq + 1).strip());
        }
        return out;
    }

    /** The settings file as the installer writes it, with what each setting does. */
    public static String defaultFile(int port, String service) {
        return """
            # Settings for the server's web dashboard. One NAME=value per line; restart the dashboard after a change here.

            # The port it listens on (https://<this machine>:<port>), and the network address to listen on. Empty: every
            # address this machine has. 127.0.0.1: only this machine.
            PORT=%d
            ADDRESS=

            # The system service that runs the server (Linux), so the dashboard can start, stop and restart it. Empty: it
            # uses START_COMMAND and STOP_COMMAND from settings.conf instead, when they are set.
            SERVICE=%s

            # World backups: the folder they go in (empty: a "world" folder in the updater's BACKUP_DIR), how often the
            # dashboard makes one, in hours (0: on demand only), and how many to keep. The World page sets the last two.
            WORLD_BACKUPS=
            BACKUP_EVERY_HOURS=6
            KEEP_WORLD_BACKUPS=12
            """.formatted(port, service);
    }
}
