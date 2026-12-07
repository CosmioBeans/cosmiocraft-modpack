package cosmiocraft.dashboard;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/**
 * Reads the game's binary NBT files (a player's .dat file is gzipped NBT) into maps, lists, strings, numbers and
 * arrays. Only reads: the dashboard never writes these files.
 */
public final class Nbt {
    private Nbt() {}

    private static final int MAX_DEPTH = 512;
    /** A player file is a few kilobytes; anything near this is not one. */
    private static final int MAX_ARRAY = 1 << 24;

    public static Map<String, Object> readGzipped(Path file) throws IOException {
        try (InputStream in = new GZIPInputStream(new BufferedInputStream(Files.newInputStream(file)))) {
            return read(in);
        }
    }

    public static Map<String, Object> read(InputStream raw) throws IOException {
        DataInputStream in = new DataInputStream(raw);
        int type = in.readUnsignedByte();
        if (type != 10) throw new IOException("The file does not start with a compound");
        in.readUTF();
        return compound(in, 0);
    }

    private static Map<String, Object> compound(DataInputStream in, int depth) throws IOException {
        if (depth > MAX_DEPTH) throw new IOException("Nested too deep");
        Map<String, Object> map = new LinkedHashMap<>();
        while (true) {
            int type = in.readUnsignedByte();
            if (type == 0) return map;
            String name = in.readUTF();
            map.put(name, payload(in, type, depth + 1));
        }
    }

    private static Object payload(DataInputStream in, int type, int depth) throws IOException {
        return switch (type) {
            case 1 -> (long) in.readByte();
            case 2 -> (long) in.readShort();
            case 3 -> (long) in.readInt();
            case 4 -> in.readLong();
            case 5 -> (double) in.readFloat();
            case 6 -> in.readDouble();
            case 7 -> {
                byte[] bytes = new byte[length(in)];
                in.readFully(bytes);
                yield bytes;
            }
            case 8 -> in.readUTF();
            case 9 -> {
                if (depth > MAX_DEPTH) throw new IOException("Nested too deep");
                int itemType = in.readUnsignedByte();
                int n = length(in);
                List<Object> list = new ArrayList<>(Math.min(n, 1024));
                for (int i = 0; i < n; i++) list.add(payload(in, itemType, depth + 1));
                yield list;
            }
            case 10 -> compound(in, depth);
            case 11 -> {
                int[] ints = new int[length(in)];
                for (int i = 0; i < ints.length; i++) ints[i] = in.readInt();
                yield ints;
            }
            case 12 -> {
                long[] longs = new long[length(in)];
                for (int i = 0; i < longs.length; i++) longs[i] = in.readLong();
                yield longs;
            }
            default -> throw new IOException(type + " is not a kind of NBT value");
        };
    }

    private static int length(DataInputStream in) throws IOException {
        int n = in.readInt();
        if (n < 0 || n > MAX_ARRAY) throw new IOException("An array of " + n + " is wrong");
        return n;
    }
}
