package cosmiocraft.dashboard;

import java.io.IOException;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFileAttributeView;
import java.nio.file.attribute.PosixFileAttributes;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * The server's web dashboard.
 *
 * <pre>
 *   java -jar dashboard.jar [--server FOLDER]             runs the dashboard
 *   java -jar dashboard.jar password [--server FOLDER]    sets the password (read from the terminal)
 *   java -jar dashboard.jar setup [--server FOLDER] [--port N] [--service NAME]
 *                                                         enables the game's RCON and writes dashboard.conf
 *   java -jar dashboard.jar update --server FOLDER --release FOLDER [...]
 *                                                         the server updater (see {@link Update}), which update.sh
 *                                                         and update.ps1 run
 * </pre>
 *
 * The server folder is the one the jar was installed in (it sits in cosmiocraft/release/server/), unless --server
 * names another.
 */
public final class Main {
    /**
     * The exit status when a new release of the pack went in while the dashboard ran: dashboard.sh, dashboard.bat
     * and the system service start the new release's dashboard then.
     */
    public static final int NEW_RELEASE = 75;

    private Main() {}

    public static void main(String[] args) {
        try {
            System.exit(run(args));
        } catch (Config.ConfigException e) {
            System.err.println(e.getMessage());
            System.exit(2);
        } catch (IOException e) {
            System.err.println("Dashboard stopped: " + e.getMessage());
            System.exit(1);
        } catch (Exception e) {
            System.err.println("Dashboard stopped: " + e);
            System.exit(1);
        }
    }

    static int run(String[] args) throws Exception {
        // The updater reads its own options.
        if (args.length > 0 && args[0].equals("update")) return Update.main(List.of(args).subList(1, args.length));
        String command = "run";
        Path server = null;
        Path web = null;
        boolean http = false;
        Integer port = null;
        String service = null;
        List<String> rest = new ArrayList<>(List.of(args));
        if (!rest.isEmpty() && !rest.get(0).startsWith("-")) command = rest.remove(0);
        for (int i = 0; i < rest.size(); i++) {
            String a = rest.get(i);
            String next = i + 1 < rest.size() ? rest.get(i + 1) : null;
            switch (a) {
                case "--server" -> {
                    server = Path.of(need(a, next));
                    i++;
                }
                case "--web" -> {
                    web = Path.of(need(a, next)).toAbsolutePath().normalize();
                    i++;
                }
                case "--port" -> {
                    port = Integer.parseInt(need(a, next));
                    i++;
                }
                case "--service" -> {
                    service = need(a, next);
                    i++;
                }
                case "--http" -> http = true;
                case "--help", "-h" -> {
                    System.out.println(USAGE);
                    return 0;
                }
                default -> {
                    System.err.println("Unknown option " + a + ".\n\n" + USAGE);
                    return 2;
                }
            }
        }
        if (server == null) server = installedServer();
        switch (command) {
            case "password" -> {
                Config config = new Config(server);
                return Auth.passwordCommand(config.data);
            }
            case "setup" -> {
                return setup(server, port == null ? 8443 : port, service == null ? "" : service);
            }
            case "run" -> {
                Config config = new Config(server);
                if (Files.isSameFile(Path.of("").toAbsolutePath(), config.server)) {
                    // The updaters take a Java program working in the server folder for the server itself.
                    System.err.println("The dashboard cannot run with the server folder as its working folder: the updater would "
                        + "take it for the server. dashboard.sh and dashboard.bat start it from another folder.");
                    return 2;
                }
                Dashboard d = new Dashboard(config);
                d.start();
                Web w = new Web(d, web);
                if (http) {
                    w.start(null);
                    System.out.println("Dashboard listening on http://localhost:" + config.port + " (local connections only).");
                } else {
                    w.start(d.tls.context());
                    System.out.println("Dashboard listening on https://<host>:" + config.port);
                }
                if (!d.auth.hasPassword()) {
                    System.out.println("No password is set. To set one: " + config.dashboardCommand("password"));
                }
                Thread.currentThread().join();
                return 0;
            }
            default -> {
                System.err.println("Unknown command " + command + ".\n\n" + USAGE);
                return 2;
            }
        }
    }

    private static final String USAGE = """
        CosmioCraft server dashboard.

          java -jar dashboard.jar [--server FOLDER]            run the dashboard
          java -jar dashboard.jar password [--server FOLDER]   set the dashboard password
          java -jar dashboard.jar setup [--server FOLDER] [--port 8443] [--service NAME]
                                                               enable RCON and write cosmiocraft/dashboard.conf
          java -jar dashboard.jar update --server FOLDER --release FOLDER [--check] [--yes] [--version X.Y.Z]
                                         [--rollback] [--from FILE]
                                                               update the server (update.sh and update.bat run this)""";

    private static String need(String option, String value) {
        if (value == null) throw new Config.ConfigException("Option " + option + " requires a value.");
        return value;
    }

    /** The server folder the jar is installed in: <server>/cosmiocraft/release/server/dashboard.jar. */
    static Path installedServer() {
        try {
            Path jar = Path.of(Main.class.getProtectionDomain().getCodeSource().getLocation().toURI());
            Path folder = jar.getParent();
            for (int i = 0; i < 3 && folder != null; i++) folder = folder.getParent();
            if (folder != null && Files.isRegularFile(folder.resolve("server.properties"))) return folder;
        } catch (URISyntaxException | RuntimeException ignored) {
            // not from an installed jar
        }
        return Path.of("").toAbsolutePath();
    }

    /**
     * Gives {@code file} the owner and group of {@code like}, which it replaces: run by root on another account's server,
     * the file stays that account's, which the game runs as and must read. Only root may give a file away; the owner's
     * own run needs nothing, and a refusal leaves the file as it is.
     */
    private static void keepOwner(Path like, Path file) throws IOException {
        if (!Files.exists(like)) return;
        PosixFileAttributes was = Files.readAttributes(like, PosixFileAttributes.class);
        PosixFileAttributeView view = Files.getFileAttributeView(file, PosixFileAttributeView.class);
        try {
            view.setOwner(was.owner());
            view.setGroup(was.group());
        } catch (java.nio.file.FileSystemException e) {
            // Not root, and the file is already its runner's own.
        }
    }

    /**
     * Turns on the game's RCON on this machine (a random password, in server.properties) and writes dashboard.conf
     * when there isn't one. A changed server.properties is copied to the updater's backup folder first. RCON starts
     * with the server's next start.
     */
    static int setup(Path serverFolder, int port, String service) throws IOException {
        Config config = new Config(serverFolder);
        Path props = config.server.resolve("server.properties");
        List<String> lines = Files.isRegularFile(props)
            ? new ArrayList<>(Files.readAllLines(props, StandardCharsets.ISO_8859_1)) : new ArrayList<>();
        // Read as the game reads it; the lines are kept as ISO-8859-1, which writes every byte back as it was.
        java.util.Properties p = ServerProperties.read(props);
        boolean changed = false;
        if (Rcon.loginFrom(p) == null) {
            byte[] random = new byte[32];
            new SecureRandom().nextBytes(random);
            String password = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
            changed |= setProperty(lines, "enable-rcon", "true");
            changed |= setProperty(lines, "rcon.password", password);
            if (p.getProperty("rcon.port", "").isBlank()) changed |= setProperty(lines, "rcon.port", "25575");
        }
        if (changed) {
            if (Files.isRegularFile(props)) {
                Files.createDirectories(config.updateBackups);
                String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss"));
                Files.copy(props, config.updateBackups.resolve("server.properties-" + stamp), StandardCopyOption.COPY_ATTRIBUTES);
            }
            // The RCON password lets whoever reads it run any console command: only the file's owner may read it.
            // (On Windows the server folder is its owner's own.) The game rewrites the file in place, keeping that.
            Path temp = props.resolveSibling("server.properties.dashboard");
            Files.deleteIfExists(temp);
            try {
                Files.createFile(temp, PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
                keepOwner(props, temp);
            } catch (UnsupportedOperationException e) {
                Files.createFile(temp);
            }
            Files.write(temp, lines, StandardCharsets.ISO_8859_1);
            try {
                FileReplace.move(temp, props);
            } catch (java.nio.file.FileSystemException e) {
                throw new IOException("server.properties could not be replaced (" + e.getClass().getSimpleName() + "): another"
                    + " program kept it open. Running the setup again usually works.", e);
            }
            System.out.println("RCON enabled in server.properties (port "
                + p.getProperty("rcon.port", "25575").strip() + ", random password). It takes effect at the next server"
                + " start. The RCON port must stay closed to other machines: no port forwarding.");
        } else {
            System.out.println("RCON is already enabled in server.properties.");
        }
        if (!Files.isRegularFile(config.confFile)) {
            Files.writeString(config.confFile, Config.defaultFile(port, service), StandardCharsets.UTF_8);
            System.out.println("Created " + config.confFile + ".");
        } else {
            System.out.println(config.confFile + " exists and was left unchanged.");
        }
        return 0;
    }

    /** Sets NAME=value in server.properties' lines, in place when it's there. Returns whether anything changed. */
    static boolean setProperty(List<String> lines, String name, String value) {
        for (int i = 0; i < lines.size(); i++) {
            String line = lines.get(i);
            if (line.startsWith(name + "=")) {
                if (line.equals(name + "=" + value)) return false;
                lines.set(i, name + "=" + value);
                return true;
            }
        }
        lines.add(name + "=" + value);
        return true;
    }
}
