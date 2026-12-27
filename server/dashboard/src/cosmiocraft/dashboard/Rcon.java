package cosmiocraft.dashboard;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * The game's remote console (RCON), on this machine only. One connection, one command at a time; it reconnects when
 * the server has restarted. The password comes from server.properties each time it connects.
 *
 * <p>A command whose exchange fails is sent again on a new connection only when it just reads (list, data get,
 * neoforge tps and the like): any other may already have run, and running a kick or a ban twice is worse than an
 * error. So that a connection left from before a restart of the server doesn't fail such a command, one that has been
 * idle a while is replaced before a command that changes something.
 *
 * <p>From a stop until the game has exited nothing is sent ({@link #quiet}). A command that reaches the game after its
 * last tick waits for the game's main thread, while that thread waits for RCON to end: the world is saved by then, but
 * the game never exits.
 */
public final class Rcon implements AutoCloseable {
    private static final int LOGIN = 3;
    private static final int COMMAND = 2;
    /** The game answers a request type it doesn't know with one packet, which marks the end of a long answer. */
    private static final int MARKER = 200;
    /**
     * The game splits an answer into packets of 4096 characters and sends each as UTF-8: up to three bytes a
     * character (a character outside the BMP is two Java characters of four bytes in all).
     */
    static final int MAX_BODY = 4096 * 3;
    /** A packet's length field counts the id, the type, the body and two zero bytes. */
    static final int MAX_PACKET = MAX_BODY + 10;
    /** A connection idle longer than this is replaced before a command that changes something. */
    private static final long IDLE_MS = 5_000;
    /** How long an answer is waited for. */
    static final int ANSWER_MS = 30_000;
    /** How long the answer to a save is waited for: the game answers once every chunk is on the disk. */
    static final int SAVE_ANSWER_MS = 300_000;
    /** How long the choices for a typed command are waited for: the page asks again with the next letter. */
    static final int CHOICES_ANSWER_MS = 3_000;
    /** How long nothing is sent after a "stop" at most, when nobody says earlier that the game has exited. */
    private static final long STOP_QUIET_MS = 600_000;
    /** Commands that only read: sent again on a new connection when their exchange fails. */
    private static final Pattern READ_ONLY = Pattern.compile(
        "(list|list uuids|seed|banlist|banlist (players|ips)|whitelist list|data get .*|neoforge tps.*|forge tps.*"
            + "|time query \\w+|help.*|spark tps|spark health.*|cosmiocraft choices .*)");

    public record Login(String host, int port, String password) {}

    public static final class RconException extends Problem {
        public final boolean refused;

        RconException(String code, String message, boolean refused, Object... values) {
            super(code, message, values);
            this.refused = refused;
        }
    }

    /** Something that runs a console command: RCON, or a stand-in in the tests. */
    public interface Console {
        String run(String command) throws IOException;

        /** Nothing more for the game for this long, or until {@link #speak}: it is stopping. */
        default void quiet(long ms) {
        }

        /** The game has exited, or didn't stop after all. */
        default void speak() {
        }
    }

    private final Supplier<Login> login;
    private final ReentrantLock lock = new ReentrantLock();
    private Socket socket;
    private DataInputStream in;
    private OutputStream out;
    private int nextId = 1;
    private long usedAt;
    private volatile long quietSince;
    private volatile long quietUntil;

    public Rcon(Supplier<Login> login) {
        this.login = login;
    }

    /** Whether a command only reads, so that sending it twice does no harm. */
    static boolean readOnly(String command) {
        return READ_ONLY.matcher(cleanCommand(command).toLowerCase(Locale.ROOT).replaceAll("\\s+", " ")).matches();
    }

    /** This connection, for the parts that also work with a stand-in. */
    public Console console() {
        return new Console() {
            @Override
            public String run(String command) throws IOException {
                return Rcon.this.run(command);
            }

            @Override
            public void quiet(long ms) {
                Rcon.this.quiet(ms);
            }

            @Override
            public void speak() {
                Rcon.this.speak();
            }
        };
    }

    /** Waits for the command that runs, then closes the connection and opens no other. */
    public void quiet(long ms) {
        lock.lock();
        try {
            beQuiet(ms);
            close();
        } finally {
            lock.unlock();
        }
    }

    /** Since when, for a stop asked for twice: the first time counts. */
    private void beQuiet(long ms) {
        long now = System.currentTimeMillis();
        if (!isQuiet()) quietSince = now;
        quietUntil = now + ms;
    }

    public void speak() {
        quietUntil = 0;
    }

    public boolean isQuiet() {
        return System.currentTimeMillis() < quietUntil;
    }

    /** When the stop was asked for that {@link #isQuiet} is about. */
    public long quietSince() {
        return quietSince;
    }

    /** Whether something listens on the RCON port; without signing in, which is safe while the game stops. */
    public boolean listening() {
        Login l = login.get();
        if (l == null) return false;
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(l.host(), l.port()), 3000);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /** Runs one command and returns what it printed, without the game's color codes. Waits while another runs. */
    public String run(String command) throws IOException {
        lock.lock();
        try {
            return runLocked(command);
        } finally {
            lock.unlock();
        }
    }

    /**
     * Runs one command unless another is still running after {@code waitMs}: then null, at once. For the questions
     * every page asks (who is online), which can do with the last answer rather than wait for a slow command.
     */
    public String runIfFree(String command, long waitMs) throws IOException {
        try {
            if (!lock.tryLock(waitMs, TimeUnit.MILLISECONDS)) return null;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        }
        try {
            return runLocked(command);
        } finally {
            lock.unlock();
        }
    }

    /**
     * How long the answer to a command is waited for, in milliseconds. A full save of a large world on a slow disk
     * can take longer than other commands' half minute, and a backup that gave up on it would fail for nothing.
     */
    static int answerWait(String clean) {
        if (clean.startsWith(ConsolePage.CHOICES)) return CHOICES_ANSWER_MS;
        return clean.equals("save-all") || clean.startsWith("save-all ") ? SAVE_ANSWER_MS : ANSWER_MS;
    }

    private String runLocked(String command) throws IOException {
        String clean = cleanCommand(command);
        if (clean.isEmpty()) throw new RconException("command.empty", "Empty command.", false);
        if (isQuiet()) throw new RconException("rcon.closed", "RCON is closed while the server stops.", true);
        boolean stop = clean.equals("stop");
        boolean again = readOnly(clean);
        if (!again && socket != null && System.currentTimeMillis() - usedAt > IDLE_MS) close();
        for (int attempt = 0; ; attempt++) {
            boolean sent = false;
            try {
                if (socket == null) connect();
                sent = true;
                if (stop) beQuiet(STOP_QUIET_MS);
                socket.setSoTimeout(answerWait(clean));
                String answer = strip(exchange(clean));
                if (stop) close();
                usedAt = System.currentTimeMillis();
                return answer;
            } catch (RconException e) {
                close();
                throw e;
            } catch (IOException e) {
                close();
                if (sent && !again) {
                    throw new RconException("rcon.unknown", "RCON stopped responding after the command was sent: "
                        + e.getMessage() + ". The command may have run.", true, "detail", String.valueOf(e.getMessage()));
                }
                // A connection left over from before a restart fails once; a new one works.
                if (attempt == 1) {
                    throw new RconException("rcon.noAnswer", "RCON is not responding: " + e.getMessage(), true,
                        "detail", String.valueOf(e.getMessage()));
                }
            }
        }
    }

    private void connect() throws IOException {
        Login l = login.get();
        if (l == null) throw new RconException("rcon.off", "RCON is disabled in server.properties.", true);
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(l.host(), l.port()), 3000);
        } catch (IOException e) {
            s.close();
            throw new RconException("rcon.closed", "RCON refused the connection: the server is stopped or still starting.", true);
        }
        s.setSoTimeout(ANSWER_MS);
        s.setTcpNoDelay(true);
        socket = s;
        in = new DataInputStream(s.getInputStream());
        out = s.getOutputStream();
        int id = id();
        send(id, LOGIN, l.password());
        Packet answer = receive();
        if (answer.id == -1) {
            close();
            throw new RconException("rcon.password", "The server rejected the RCON password in server.properties.", false);
        }
    }

    /**
     * Sends a command and collects its answer, which the game splits into packets of 4096 characters. A second packet
     * with an unknown type marks the end: the game answers it after the last packet of the command's answer. The
     * game takes one read from the socket as one packet and hangs up when the read holds two, so the marker goes out
     * only once the answer has started, when the game has the command and nothing else waiting.
     */
    private String exchange(String command) throws IOException {
        int id = id();
        send(id, COMMAND, command);
        Packet p = receive();
        while (p.id != id) p = receive();
        StringBuilder text = new StringBuilder(p.body);
        int marker = id();
        send(marker, MARKER, "");
        while (true) {
            p = receive();
            if (p.id == marker) return text.toString();
            if (p.id == id) text.append(p.body);
        }
    }

    private int id() {
        int id = nextId;
        nextId = nextId == Integer.MAX_VALUE ? 1 : nextId + 1;
        return id;
    }

    private void send(int id, int type, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > 1446) throw new RconException("command.tooLong", "The command exceeds the RCON limit of 1446 bytes.", false);
        ByteBuffer b = ByteBuffer.allocate(14 + bytes.length).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(10 + bytes.length).putInt(id).putInt(type).put(bytes).put((byte) 0).put((byte) 0);
        out.write(b.array());
        out.flush();
    }

    private record Packet(int id, int type, String body) {}

    private Packet receive() throws IOException {
        int length = Integer.reverseBytes(in.readInt());
        if (length < 10 || length > MAX_PACKET) throw new IOException("Malformed RCON packet");
        byte[] rest = new byte[length];
        in.readFully(rest);
        ByteBuffer b = ByteBuffer.wrap(rest).order(ByteOrder.LITTLE_ENDIAN);
        int id = b.getInt();
        int type = b.getInt();
        String body = new String(rest, 8, length - 10, StandardCharsets.UTF_8);
        return new Packet(id, type, body);
    }

    @Override
    public void close() {
        lock.lock();
        try {
            if (socket != null) {
                try {
                    socket.close();
                } catch (IOException ignored) {
                    // already gone
                }
            }
            socket = null;
            in = null;
            out = null;
        } finally {
            lock.unlock();
        }
    }

    /** One line, without control characters (a new line would be a second command), and without a leading slash. */
    public static String cleanCommand(String command) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < command.length(); i++) {
            char c = command.charAt(i);
            out.append(Character.isISOControl(c) ? ' ' : c);
        }
        String s = out.toString().strip();
        while (s.startsWith("/")) s = s.substring(1);
        return s;
    }

    /** Takes out the game's color and style codes (a section sign and one letter). */
    public static String strip(String text) {
        StringBuilder out = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '§' && i + 1 < text.length()) {
                i++;
                continue;
            }
            out.append(c);
        }
        return out.toString();
    }

    /** Reads the RCON settings from a server.properties-like lookup; null when RCON is off or has no password. */
    public static Login loginFrom(java.util.Properties props) {
        if (!"true".equalsIgnoreCase(props.getProperty("enable-rcon", "false").trim())) return null;
        String password = props.getProperty("rcon.password", "");
        if (password.isEmpty()) return null;
        int port;
        try {
            port = Integer.parseInt(props.getProperty("rcon.port", "25575").trim());
        } catch (NumberFormatException e) {
            port = 25575;
        }
        return new Login("127.0.0.1", port, password);
    }
}
