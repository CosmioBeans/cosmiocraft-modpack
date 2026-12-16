package cosmiocraft.dashboard;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.GZIPInputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/**
 * World backups read without unpacking them: a .tar.gz as a stream, entry by entry, only as far as needed; a .zip by
 * its directory. Reads the tar formats the backups come in: the dashboard's own (ustar with GNU long names), GNU tar's
 * (the Linux updater) and bsdtar's pax headers (tar.exe on Windows). Also unpacks a backup's world, and its server
 * settings when asked, refusing any entry whose path would leave the folder it goes to.
 */
final class WorldArchive {
    private WorldArchive() {}

    /** The world's identity file (see {@link WorldLabels.Id}), kept in the world folder. */
    static final String ID_FILE = "cosmiocraft-world.json";
    /** What a dashboard backup holds besides the world: the server's settings and its player lists, and EasyAuth's. */
    static final List<String> SETTINGS = List.of("server.properties", "whitelist.json", "ops.json", "banned-players.json",
        "banned-ips.json", "EasyAuth", "config/EasyAuth");

    /** One entry: its path (forward slashes, no leading ./), whether it is a folder, its size and time. */
    record Entry(String path, boolean folder, long size, long modified) {}

    interface Visitor {
        /** Called for each entry; data is its content, read or not. Returns true to stop reading the archive. */
        boolean visit(Entry entry, InputStream data) throws IOException;
    }

    /** Reads an archive's entries in order, until the visitor stops. A damaged archive throws. */
    static void read(Path archive, Visitor visitor) throws IOException {
        if (archive.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".zip")) readZip(archive, visitor, false);
        else readTar(archive, visitor, false);
    }

    // ---- what a backup holds ------------------------------------------------------------------------------------

    /**
     * What a scan found: the world's folder name in the archive, its level.dat and id file (each null when missing),
     * and whether the archive holds server.properties.
     */
    record Scan(String folder, byte[] levelDat, byte[] id, boolean settings) {}

    /**
     * Finds the world in an archive: the folder with a level.dat at the top. Stops once it has level.dat and the id
     * file; without an id file it reads on to the end, unless idsPossible is false (an archive made before the
     * dashboard gave any world an id), when level.dat is enough.
     */
    static Scan scan(Path archive, boolean idsPossible) throws IOException {
        Map<String, byte[]> levels = new HashMap<>();
        Map<String, byte[]> ids = new HashMap<>();
        boolean[] settings = {false};
        String[] folder = {null};
        read(archive, (e, data) -> {
            String p = e.path();
            int slash = p.indexOf('/');
            if (!e.folder() && slash < 0 && p.equals("server.properties")) settings[0] = true;
            if (e.folder() || slash <= 0 || p.indexOf('/', slash + 1) >= 0) return false;
            String top = p.substring(0, slash);
            String file = p.substring(slash + 1);
            if (file.equals("level.dat") && e.size() < (8 << 20)) {
                levels.putIfAbsent(top, data.readAllBytes());
                if (folder[0] == null) folder[0] = top;
            } else if (file.equals(ID_FILE) && e.size() < 64 * 1024) {
                ids.putIfAbsent(top, data.readAllBytes());
            }
            return folder[0] != null && (ids.containsKey(folder[0]) || !idsPossible);
        });
        if (folder[0] == null) return new Scan(null, null, null, settings[0]);
        return new Scan(folder[0], levels.get(folder[0]), ids.get(folder[0]), settings[0]);
    }

    /** Reads a whole archive, so that a damaged one throws (a gzip's checksum is checked at its end). Returns its entries. */
    static long verify(Path archive) throws IOException {
        long[] n = {0};
        Visitor count = (e, data) -> {
            data.transferTo(OutputStream.nullOutputStream());
            n[0]++;
            return false;
        };
        if (archive.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".zip")) readZip(archive, count, true);
        else readTar(archive, count, true);
        return n[0];
    }

    // ---- unpacking ----------------------------------------------------------------------------------------------

    /**
     * Unpacks the archive's world folder {@code folder} into {@code world} (which must not exist yet), and with
     * {@code settings} not null its server settings and player lists (see {@link #SETTINGS}) into that folder, at their
     * paths. Returns the settings it found, by their names in SETTINGS.
     */
    static List<String> extract(Path archive, String folder, Path world, Path settings) throws IOException {
        if (Files.exists(world)) throw new IOException(world + " already exists");
        Files.createDirectories(world);
        Path worldRoot = world.toAbsolutePath().normalize();
        Path settingsRoot = settings == null ? null : settings.toAbsolutePath().normalize();
        List<String> found = new ArrayList<>();
        boolean[] any = {false};
        read(archive, (e, data) -> {
            String p = e.path();
            Path target = null;
            if (p.equals(folder)) {
                any[0] = true;
                return false;
            }
            if (p.startsWith(folder + "/")) {
                target = inside(worldRoot, p.substring(folder.length() + 1));
                any[0] = true;
            } else if (settingsRoot != null) {
                for (String s : SETTINGS) {
                    if (p.equals(s) || p.startsWith(s + "/")) {
                        target = inside(settingsRoot, p);
                        if (!found.contains(s)) found.add(s);
                        break;
                    }
                }
            }
            if (target == null) return false;
            if (e.folder()) {
                Files.createDirectories(target);
            } else {
                Files.createDirectories(target.getParent());
                // The settings hold the RCON password and the accounts.
                if (settingsRoot != null && target.startsWith(settingsRoot)) FileReplace.createPrivate(target);
                try (OutputStream out = Files.newOutputStream(target)) {
                    data.transferTo(out);
                }
                if (e.modified() > 0) Files.setLastModifiedTime(target, FileTime.fromMillis(e.modified()));
            }
            return false;
        });
        if (!any[0]) throw new IOException("The archive holds no folder named " + folder);
        return found;
    }

    /** root/relative, refused when it would be outside root. */
    private static Path inside(Path root, String relative) throws IOException {
        Path p = root.resolve(relative).normalize();
        if (!p.startsWith(root) || p.equals(root)) throw new IOException("An entry would leave its folder: " + relative);
        return p;
    }

    /**
     * An entry's path as forward slashes without a leading ./ or a trailing slash; null when it is absolute or climbs
     * out with "..", which no backup of ours holds.
     */
    static String clean(String raw) {
        String p = raw.replace('\\', '/');
        while (p.startsWith("./")) p = p.substring(2);
        while (p.endsWith("/")) p = p.substring(0, p.length() - 1);
        if (p.isEmpty() || p.equals(".") || p.startsWith("/") || (p.length() > 1 && p.charAt(1) == ':')) return null;
        List<String> parts = new ArrayList<>();
        for (String part : p.split("/")) {
            if (part.isEmpty() || part.equals(".")) continue;
            if (part.equals("..")) return null;
            parts.add(part);
        }
        return parts.isEmpty() ? null : String.join("/", parts);
    }

    // ---- zip ----------------------------------------------------------------------------------------------------

    private static void readZip(Path archive, Visitor visitor, boolean all) throws IOException {
        try (ZipFile zip = new ZipFile(archive.toFile())) {
            Enumeration<? extends ZipEntry> entries = zip.entries();
            while (entries.hasMoreElements()) {
                ZipEntry z = entries.nextElement();
                String path = clean(z.getName());
                if (path == null) continue;
                boolean folder = z.isDirectory() || z.getName().endsWith("/") || z.getName().endsWith("\\");
                try (InputStream data = folder ? InputStream.nullInputStream() : zip.getInputStream(z)) {
                    if (visitor.visit(new Entry(path, folder, folder ? 0 : z.getSize(), z.getTime()), data) && !all) return;
                }
            }
        }
    }

    // ---- tar.gz -------------------------------------------------------------------------------------------------

    private static void readTar(Path archive, Visitor visitor, boolean all) throws IOException {
        try (InputStream file = Files.newInputStream(archive);
             InputStream in = new GZIPInputStream(new BufferedInputStream(file, 1 << 16), 1 << 16)) {
            byte[] h = new byte[512];
            String longName = null;
            String paxPath = null;
            long paxSize = -1;
            while (true) {
                int got = in.readNBytes(h, 0, 512);
                if (got == 0) break;
                if (got < 512) throw new IOException("The archive is cut short");
                if (zero(h)) {
                    if (all) in.transferTo(OutputStream.nullOutputStream());
                    break;
                }
                if (!checksumOk(h)) throw new IOException("The archive is damaged: a header's checksum is wrong");
                char type = (char) h[156];
                long size = paxSize >= 0 && type != 'x' && type != 'L' ? paxSize : size(h);
                switch (type) {
                    case 'L' -> {
                        longName = cString(readFully(in, size));
                        skip(in, padding(size));
                        continue;
                    }
                    case 'x' -> {
                        Map<String, String> pax = pax(readFully(in, size));
                        skip(in, padding(size));
                        if (pax.containsKey("path")) paxPath = pax.get("path");
                        if (pax.containsKey("size")) paxSize = Long.parseLong(pax.get("size").strip());
                        continue;
                    }
                    case 'g', 'K' -> {
                        skip(in, size + padding(size));
                        continue;
                    }
                    default -> { }
                }
                String name = longName != null ? longName : paxPath != null ? paxPath : ustarName(h);
                longName = null;
                paxPath = null;
                paxSize = -1;
                String path = clean(name);
                boolean regular = type == '0' || type == '\0' || type == '7';
                boolean folder = type == '5';
                if (path == null || (!regular && !folder)) {
                    // Links and special files: no backup of ours holds them, and none is unpacked.
                    skip(in, size + padding(size));
                    continue;
                }
                Limited data = new Limited(in, folder ? 0 : size);
                boolean stop = visitor.visit(new Entry(path, folder, folder ? 0 : size, octal(h, 136, 12) * 1000), data);
                if (stop && !all) return;
                skip(in, data.left() + padding(folder ? 0 : size));
            }
        }
    }

    private static boolean zero(byte[] h) {
        for (byte b : h) if (b != 0) return false;
        return true;
    }

    private static boolean checksumOk(byte[] h) {
        long want = octal(h, 148, 8);
        long sum = 0;
        for (int i = 0; i < 512; i++) sum += (i >= 148 && i < 156) ? ' ' : (h[i] & 0xff);
        return sum == want;
    }

    /** A size field: octal, or GNU's base-256 for sizes too large for it. */
    private static long size(byte[] h) {
        if ((h[124] & 0x80) != 0) {
            long v = h[124] & 0x7f;
            for (int i = 125; i < 136; i++) v = (v << 8) | (h[i] & 0xff);
            return v;
        }
        return octal(h, 124, 12);
    }

    private static long octal(byte[] h, int at, int length) {
        long v = 0;
        for (int i = at; i < at + length; i++) {
            int c = h[i];
            if (c == 0 || c == ' ') {
                if (v > 0) break;
                continue;
            }
            if (c < '0' || c > '7') break;
            v = v * 8 + (c - '0');
        }
        return v;
    }

    private static String ustarName(byte[] h) {
        String name = cString(h, 0, 100);
        boolean ustar = h[257] == 'u' && h[258] == 's' && h[259] == 't' && h[260] == 'a' && h[261] == 'r';
        String prefix = ustar ? cString(h, 345, 155) : "";
        return prefix.isEmpty() ? name : prefix + "/" + name;
    }

    private static String cString(byte[] b) {
        return cString(b, 0, b.length);
    }

    private static String cString(byte[] b, int at, int length) {
        int end = at;
        while (end < at + length && b[end] != 0) end++;
        return new String(b, at, end - at, StandardCharsets.UTF_8);
    }

    /** A pax header's records: "length key=value\n". */
    private static Map<String, String> pax(byte[] b) {
        Map<String, String> out = new HashMap<>();
        int at = 0;
        while (at < b.length) {
            int space = at;
            while (space < b.length && b[space] != ' ') space++;
            if (space >= b.length) break;
            int length;
            try {
                length = Integer.parseInt(new String(b, at, space - at, StandardCharsets.US_ASCII));
            } catch (NumberFormatException e) {
                break;
            }
            if (length <= 0 || at + length > b.length) break;
            String record = new String(b, space + 1, at + length - space - 2, StandardCharsets.UTF_8);
            int eq = record.indexOf('=');
            if (eq > 0) out.put(record.substring(0, eq), record.substring(eq + 1));
            at += length;
        }
        return out;
    }

    private static byte[] readFully(InputStream in, long size) throws IOException {
        if (size > (1 << 20)) throw new IOException("A tar header record is too large");
        byte[] b = in.readNBytes((int) size);
        if (b.length < size) throw new IOException("The archive is cut short");
        return b;
    }

    private static long padding(long size) {
        long rest = size % 512;
        return rest == 0 ? 0 : 512 - rest;
    }

    private static void skip(InputStream in, long n) throws IOException {
        try {
            in.skipNBytes(n);
        } catch (java.io.EOFException e) {
            throw new IOException("The archive is cut short", e);
        }
    }

    /** An entry's content: at most its size, and closing it leaves the archive open. */
    private static final class Limited extends InputStream {
        private final InputStream in;
        private long left;

        Limited(InputStream in, long size) {
            this.in = in;
            this.left = size;
        }

        long left() {
            return left;
        }

        @Override
        public int read() throws IOException {
            if (left <= 0) return -1;
            int b = in.read();
            if (b < 0) throw new IOException("The archive is cut short");
            left--;
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (left <= 0) return -1;
            int n = in.read(b, off, (int) Math.min(len, left));
            if (n < 0) throw new IOException("The archive is cut short");
            left -= n;
            return n;
        }

        @Override
        public void close() {
            // the archive stays open for the next entry
        }
    }
}
