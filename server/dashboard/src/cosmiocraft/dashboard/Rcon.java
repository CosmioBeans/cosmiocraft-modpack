package cosmiocraft.dashboard;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.function.Supplier;

/**
 * The game's remote console (RCON), on this machine only. One connection, one command at a time; it reconnects when
 * the server has restarted. The password comes from server.properties each time it connects.
 */
public final class Rcon implements AutoCloseable {
    private static final int LOGIN = 3;
    private static final int COMMAND = 2;
    /** The game answers a request type it doesn't know with one packet, which marks the end of a long answer. */
    private static final int MARKER = 200;
    private static final int MAX_PACKET = 4096 + 14;

    public record Login(String host, int port, String password) {}

    public static final class RconException extends Problem {
        public final boolean refused;

        RconException(String code, String message, boolean refused, Object... values) {
            super(code, message, values);
            this.refused = refused;
        }
    }

    private final Supplier<Login> login;
    private Socket socket;
    private DataInputStream in;
    private OutputStream out;
    private int nextId = 1;

    public Rcon(Supplier<Login> login) {
        this.login = login;
    }

    /** Runs one command and returns what it printed, without the game's colour codes. */
    public synchronized String run(String command) throws IOException {
        String clean = cleanCommand(command);
        if (clean.isEmpty()) throw new RconException("command.empty", "Empty command.", false);
        for (int attempt = 0; ; attempt++) {
            try {
                if (socket == null) connect();
                return strip(exchange(clean));
            } catch (RconException e) {
                close();
                throw e;
            } catch (IOException e) {
                close();
                // A connection left over from before a restart fails once; a new one works.
                if (attempt == 1) {
                    throw new RconException("rcon.noAnswer", "RCON is not responding: " + e.getMessage(), true,
                        "detail", String.valueOf(e.getMessage()));
                }
            }
        }
    }

    public synchronized boolean connected() {
        return socket != null;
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
        s.setSoTimeout(30_000);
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
    public synchronized void close() {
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

    /** Takes out the game's colour and style codes (a section sign and one letter). */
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
