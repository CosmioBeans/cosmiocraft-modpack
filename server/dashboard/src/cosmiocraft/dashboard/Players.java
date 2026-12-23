package cosmiocraft.dashboard;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Everyone the server knows: the whitelist, operators, bans, the game's name cache, and each player's statistics and
 * last position from the world. Changes go through the game's console when the server is running; a player without
 * a Minecraft account is put on the whitelist by their offline UUID, which the game's own command can't do.
 */
public final class Players {
    public static final Pattern NAME = Pattern.compile("[A-Za-z0-9_]{3,16}");
    /** An address as the server mod writes it: IPv4, IPv6 with all eight groups, or "local". */
    static final Pattern HELD_ADDRESS = Pattern.compile("[0-9a-z.:]{1,45}");
    private static final Pattern LIST = Pattern.compile("There are (\\d+) of a max of (\\d+) players online:?(.*)", Pattern.DOTALL);
    private static final Pattern POS = Pattern.compile("\\[(-?[\\d.E-]+)d, (-?[\\d.E-]+)d, (-?[\\d.E-]+)d\\]");
    private static final Pattern DIMENSION = Pattern.compile("\"([a-z0-9_.-]+:[a-z0-9_./-]+)\"");

    /** A change that was made: a code for the page's text, the player, and the game's own reply, if any. */
    public record Done(String code, String name, String answer) {
        public Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("done", code);
            m.put("args", Map.of("name", name));
            if (answer != null && !answer.isBlank()) m.put("answer", answer);
            return m;
        }
    }

    public record Online(int count, int max, List<String> names) {}

    public record Place(String dimension, long x, long y, long z) {
        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("dimension", dimension);
            m.put("place", placeName(dimension));
            m.put("x", x);
            m.put("y", y);
            m.put("z", z);
            return m;
        }
    }

    private final Path server;
    /** The world's folder, by server.properties' level-name as it is now. */
    private final Supplier<Path> world;
    private final Rcon rcon;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public Players(Path server, Supplier<Path> world, Rcon rcon) {
        this.server = server;
        this.world = world;
        this.rcon = rcon;
    }

    public boolean hasEasyAuth() {
        return Files.isDirectory(server.resolve("config").resolve("EasyAuth"));
    }

    // ---- reading ------------------------------------------------------------------------------------------------

    private List<Object> list(String file) {
        Path p = server.resolve(file);
        if (!Files.isRegularFile(p)) return List.of();
        try {
            return Json.array(Json.parse(Files.readString(p, StandardCharsets.UTF_8)));
        } catch (IOException | RuntimeException e) {
            return List.of();
        }
    }

    /**
     * One of the game's lists as it is on disk, to change and write back. Where {@link #list} takes a file it can't
     * read for an empty one, this refuses: written back, the "empty" list would drop every entry the file still
     * holds. No file, or an empty one, is an empty list.
     */
    static List<Object> editable(Path file) throws RequestError {
        String name = file.getFileName().toString();
        if (!Files.isRegularFile(file)) return new ArrayList<>();
        String why;
        try {
            String text = Files.readString(file, StandardCharsets.UTF_8);
            if (text.isBlank()) return new ArrayList<>();
            Object value = Json.parse(text);
            if (value instanceof List<?> entries && entries.stream().allMatch(e -> e instanceof Map<?, ?>)) {
                return new ArrayList<>(Json.array(value));
            }
            why = "it is not a list of entries";
        } catch (IOException | RuntimeException e) {
            why = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        }
        throw new RequestError("file.unreadable", name + " can't be read as it is, so it was left unchanged: " + why,
            "file", name, "detail", why);
    }

    /** UUID to name, from every list the game keeps; the whitelist's spelling wins. */
    public Map<String, String> namesByUuid() {
        Map<String, String> out = new LinkedHashMap<>();
        for (String file : new String[] {"usercache.json", "banned-players.json", "ops.json", "whitelist.json"}) {
            for (Object o : list(file)) {
                Map<String, Object> e = Json.object(o);
                String uuid = Json.string(e.get("uuid"));
                String name = Json.string(e.get("name"));
                if (uuid != null && name != null) out.put(uuid.toLowerCase(Locale.ROOT), name);
            }
        }
        return out;
    }

    /** The whitelist's names, in lower case. */
    public Set<String> whitelistedNames() {
        Set<String> out = new LinkedHashSet<>();
        for (Object o : list("whitelist.json")) {
            String name = Json.string(Json.object(o).get("name"));
            if (name != null) out.add(name.toLowerCase(Locale.ROOT));
        }
        return out;
    }

    public Set<String> knownNames() {
        return new LinkedHashSet<>(namesByUuid().values());
    }

    /**
     * Each name's profile on this server, by name in lower case: "microsoft", "none" (offline) or "unknown", from the
     * UUID the game's lists hold for it. The whitelist's wins, then the operators', the bans' and the name cache's.
     */
    public Map<String, String> accountsByName() {
        Map<String, String> out = new HashMap<>();
        for (String file : new String[] {"whitelist.json", "ops.json", "banned-players.json", "usercache.json"}) {
            for (Object o : list(file)) {
                Map<String, Object> e = Json.object(o);
                String uuid = Json.string(e.get("uuid"));
                String name = Json.string(e.get("name"));
                if (uuid != null && name != null) out.putIfAbsent(name.toLowerCase(Locale.ROOT), account(uuid));
            }
        }
        return out;
    }

    /**
     * The game's bans, from banned-players.json and banned-ips.json: {"players": [{"name", "uuid", "account",
     * "reason", "source", "created", "expires"}], "addresses": [{"address", "reason", "source", "created",
     * "expires"}]}, newest first. created and expires are times (ms); expires is null for a ban without an end, and
     * created null when the file's date can't be read.
     */
    public Map<String, Object> bans() {
        List<Map<String, Object>> people = new ArrayList<>();
        for (Object o : list("banned-players.json")) {
            Map<String, Object> e = Json.object(o);
            String uuid = Json.string(e.get("uuid"));
            String name = Json.string(e.get("name"));
            if (uuid == null && name == null) continue;
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("name", name == null ? uuid : name);
            b.put("uuid", uuid);
            b.put("account", uuid == null ? "unknown" : account(uuid));
            ban(b, e);
            people.add(b);
        }
        List<Map<String, Object>> addresses = new ArrayList<>();
        for (Object o : list("banned-ips.json")) {
            Map<String, Object> e = Json.object(o);
            String ip = Json.string(e.get("ip"));
            if (ip == null) continue;
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("address", ip);
            ban(b, e);
            addresses.add(b);
        }
        Comparator<Map<String, Object>> newest = Comparator.comparingLong(b -> -(b.get("created") instanceof Long t ? t : 0L));
        people.sort(newest);
        addresses.sort(newest);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("players", people);
        m.put("addresses", addresses);
        return m;
    }

    private static void ban(Map<String, Object> into, Map<String, Object> entry) {
        into.put("reason", Json.string(entry.get("reason")));
        into.put("source", Json.string(entry.get("source")));
        into.put("created", banTime(Json.string(entry.get("created"))));
        into.put("expires", banEnd(Json.string(entry.get("expires"))));
    }

    /** The addresses banned now, as banned-ips.json writes them. */
    public Set<String> bannedAddressSet() {
        Set<String> out = new LinkedHashSet<>();
        for (Object o : list("banned-ips.json")) {
            String ip = Json.string(Json.object(o).get("ip"));
            if (ip != null) out.add(ip);
        }
        return out;
    }

    /** Who is playing, from the game itself. */
    public Online online() throws IOException {
        return parseOnline(rcon.run("list"));
    }

    /** The game's answer to "list". */
    static Online parseOnline(String answer) throws IOException {
        Matcher m = LIST.matcher(answer.strip());
        if (!m.find()) throw new IOException("An answer the dashboard doesn't understand: " + answer);
        List<String> names = new ArrayList<>();
        for (String n : m.group(3).split(",")) {
            String name = n.strip();
            if (!name.isEmpty()) names.add(name);
        }
        return new Online(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), names);
    }

    /** Where a player who is playing is right now. */
    public Place livePlace(String name) {
        try {
            Matcher pos = POS.matcher(rcon.run("data get entity " + name + " Pos"));
            Matcher dim = DIMENSION.matcher(rcon.run("data get entity " + name + " Dimension"));
            if (!pos.find() || !dim.find()) return null;
            return new Place(dim.group(1), Math.round(Double.parseDouble(pos.group(1))),
                Math.round(Double.parseDouble(pos.group(2))), Math.round(Double.parseDouble(pos.group(3))));
        } catch (IOException | NumberFormatException e) {
            return null;
        }
    }

    /** Where a player was when the game last saved them. */
    Place savedPlace(String uuid) {
        Path file = world.get().resolve("playerdata").resolve(uuid + ".dat");
        if (!Files.isRegularFile(file)) return null;
        try {
            Map<String, Object> data = Nbt.readGzipped(file);
            List<Object> pos = Json.array(data.get("Pos"));
            String dimension = Json.string(data.get("Dimension"));
            if (pos.size() != 3 || dimension == null) return null;
            return new Place(dimension, Math.round((double) pos.get(0)), Math.round((double) pos.get(1)),
                Math.round((double) pos.get(2)));
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    /** The game's statistics for one player: play time, deaths, mobs killed, distance traveled. */
    Map<String, Object> stats(String uuid) {
        Path file = world.get().resolve("stats").resolve(uuid + ".json");
        Map<String, Object> out = new LinkedHashMap<>();
        if (!Files.isRegularFile(file)) return out;
        try {
            Map<String, Object> custom = Json.object(Json.object(
                Json.object(Json.parse(Files.readString(file, StandardCharsets.UTF_8))).get("stats")).get("minecraft:custom"));
            out.put("playSeconds", Json.number(custom.get("minecraft:play_time")) / 20);
            out.put("deaths", Json.number(custom.get("minecraft:deaths")));
            out.put("mobKills", Json.number(custom.get("minecraft:mob_kills")));
            out.put("playerKills", Json.number(custom.get("minecraft:player_kills")));
            long cm = 0;
            for (Map.Entry<String, Object> e : custom.entrySet()) {
                if (e.getKey().endsWith("_one_cm")) cm += Json.number(e.getValue());
            }
            out.put("metres", cm / 100);
        } catch (IOException | RuntimeException ignored) {
            // no statistics
        }
        return out;
    }

    /**
     * Everyone on the whitelist, the operators, the banned, and anyone the log has seen, with what the game knows about
     * them. {@code online} comes from the game; {@code lastSeen} from the log.
     */
    public List<Map<String, Object>> all(Online online, Map<String, Long> onlineSince, Map<String, Long> lastSeen) {
        Map<String, String> names = namesByUuid();
        Map<String, String> uuidByName = new HashMap<>();
        for (Map.Entry<String, String> e : names.entrySet()) uuidByName.put(e.getValue().toLowerCase(Locale.ROOT), e.getKey());

        Set<String> whitelisted = uuids(list("whitelist.json"));
        Map<String, Long> ops = new HashMap<>();
        for (Object o : list("ops.json")) {
            Map<String, Object> e = Json.object(o);
            String uuid = Json.string(e.get("uuid"));
            if (uuid != null) ops.put(uuid.toLowerCase(Locale.ROOT), Json.number(e.get("level")));
        }
        Map<String, Map<String, Object>> bans = new HashMap<>();
        for (Object o : list("banned-players.json")) {
            Map<String, Object> e = Json.object(o);
            String uuid = Json.string(e.get("uuid"));
            if (uuid != null) bans.put(uuid.toLowerCase(Locale.ROOT), e);
        }

        Set<String> people = new LinkedHashSet<>();
        people.addAll(whitelisted);
        people.addAll(ops.keySet());
        people.addAll(bans.keySet());
        Set<String> onlineNames = new LinkedHashSet<>();
        if (online != null) onlineNames.addAll(online.names());
        for (String n : onlineNames) {
            String uuid = uuidByName.get(n.toLowerCase(Locale.ROOT));
            if (uuid != null) people.add(uuid);
        }
        for (String n : lastSeen.keySet()) {
            String uuid = uuidByName.get(n.toLowerCase(Locale.ROOT));
            if (uuid != null && Files.isRegularFile(world.get().resolve("stats").resolve(uuid + ".json"))) people.add(uuid);
        }

        List<Map<String, Object>> out = new ArrayList<>();
        for (String uuid : people) {
            String name = names.getOrDefault(uuid, uuid);
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("name", name);
            p.put("uuid", uuid);
            p.put("account", account(uuid));
            p.put("whitelisted", whitelisted.contains(uuid));
            p.put("operator", ops.containsKey(uuid));
            Map<String, Object> ban = bans.get(uuid);
            if (ban != null) {
                Map<String, Object> b = new LinkedHashMap<>();
                b.put("reason", Json.string(ban.get("reason")));
                String expires = Json.string(ban.get("expires"));
                b.put("expires", expires);
                Long until = banEnd(expires);
                if (until != null) b.put("expiresAt", until);
                p.put("banned", b);
            }
            boolean playing = onlineNames.stream().anyMatch(n -> n.equalsIgnoreCase(name));
            p.put("online", playing);
            Long since = onlineSince.get(name);
            if (playing && since != null) p.put("onlineSince", since);
            Long seen = lastSeen.get(name);
            if (seen != null) p.put("lastSeen", seen);
            p.putAll(stats(uuid));
            Place place = savedPlace(uuid);
            if (place != null) p.put("savedPlace", place.toJson());
            out.add(p);
        }
        out.sort(Comparator.<Map<String, Object>, Boolean>comparing(p -> !(Boolean) p.get("online"))
            .thenComparing(p -> -((Long) p.getOrDefault("lastSeen", 0L)))
            .thenComparing(p -> ((String) p.get("name")).toLowerCase(Locale.ROOT)));
        return out;
    }

    private static Set<String> uuids(List<Object> entries) {
        Set<String> out = new LinkedHashSet<>();
        for (Object o : entries) {
            String uuid = Json.string(Json.object(o).get("uuid"));
            if (uuid != null) out.add(uuid.toLowerCase(Locale.ROOT));
        }
        return out;
    }

    private static final DateTimeFormatter BAN_DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss Z", Locale.ROOT);

    /** When a ban ends, from banned-players.json's "expires" ("2026-12-31 18:00:00 +0000"); null for "forever". */
    static Long banEnd(String expires) {
        if (expires == null || expires.equalsIgnoreCase("forever")) return null;
        return banTime(expires);
    }

    /** A date as the game writes it in its ban lists ("2026-12-04 21:17:00 +0000"); null when it isn't one. */
    static Long banTime(String date) {
        if (date == null || date.isBlank()) return null;
        try {
            return ZonedDateTime.parse(date.strip(), BAN_DATE).toInstant().toEpochMilli();
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    /** Four numbers without leading zeros, as Java writes an address (and as the game's check for an IP accepts it). */
    private static final Pattern IPV4 = Pattern.compile("(0|[1-9]\\d{0,2})\\.(0|[1-9]\\d{0,2})\\.(0|[1-9]\\d{0,2})\\.(0|[1-9]\\d{0,2})");
    /** Hex digits, colons and dots, starting with a digit or a colon (which Java reads as a literal), with a colon. */
    private static final Pattern IPV6 = Pattern.compile("(?=[^:]*:)[0-9A-Fa-f:][0-9A-Fa-f:.]*");

    /** An IPv4 address written out in full, as the game's ban-ip takes it: 203.0.113.7. */
    static boolean isIpv4(String address) {
        if (address == null) return false;
        Matcher m = IPV4.matcher(address);
        if (!m.matches()) return false;
        for (int i = 1; i <= 4; i++) if (Integer.parseInt(m.group(i)) > 255) return false;
        return true;
    }

    /** An IPv4 or IPv6 address, never a name: only the characters of an address, and one Java reads as such. */
    static boolean isAddress(String address) {
        if (isIpv4(address)) return true;
        if (address == null || address.length() > 45 || !IPV6.matcher(address).matches()) return false;
        try {
            // With a colon in it, this is read as an IPv6 literal and never looked up.
            return java.net.InetAddress.getByName(address) instanceof java.net.Inet6Address;
        } catch (java.net.UnknownHostException e) {
            return false;
        }
    }

    /** "microsoft" for a Minecraft account's UUID, "none" for the offline UUID the game makes from a name. */
    public static String account(String uuid) {
        try {
            int version = UUID.fromString(uuid).version();
            return version == 4 ? "microsoft" : version == 3 ? "none" : "unknown";
        } catch (IllegalArgumentException e) {
            return "unknown";
        }
    }

    public static UUID offlineUuid(String name) {
        return UUID.nameUUIDFromBytes(("OfflinePlayer:" + name).getBytes(StandardCharsets.UTF_8));
    }

    public static String placeName(String dimension) {
        return switch (dimension) {
            case "minecraft:overworld" -> "Overworld";
            case "minecraft:the_nether" -> "Nether";
            case "minecraft:the_end" -> "End";
            case "aether:the_aether" -> "Aether";
            case "deeperdarker:otherside" -> "Otherside";
            case "undergarden:undergarden" -> "Undergarden";
            case "the_bumblezone:the_bumblezone" -> "Bumblezone";
            case "northstar:earth_orbit" -> "Earth orbit";
            case "northstar:moon" -> "Moon";
            case "northstar:mars" -> "Mars";
            case "northstar:mars_orbit" -> "Mars orbit";
            case "northstar:mercury" -> "Mercury";
            case "northstar:mercury_orbit" -> "Mercury orbit";
            case "northstar:venus" -> "Venus";
            case "northstar:venus_orbit" -> "Venus orbit";
            default -> {
                String path = dimension.substring(dimension.indexOf(':') + 1).replace('_', ' ').replace('/', ' ');
                yield path.isEmpty() ? dimension : Character.toUpperCase(path.charAt(0)) + path.substring(1);
            }
        };
    }

    // ---- changes ------------------------------------------------------------------------------------------------

    /** Whether a Minecraft account has this name: the account's UUID, or null. Throws when Mojang can't be asked. */
    String accountUuid(String name) throws RequestError {
        HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.mojang.com/users/profiles/minecraft/" + name))
            .timeout(Duration.ofSeconds(8)).header("Accept", "application/json")
            .header("User-Agent", "CosmioCraft-server-dashboard").GET().build();
        try {
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() == 404 || res.statusCode() == 204) return null;
            if (res.statusCode() != 200) {
                throw new RequestError("lookup.status", "The Mojang name lookup returned HTTP " + res.statusCode() + ".",
                    "status", res.statusCode());
            }
            String id = Json.string(Json.object(Json.parse(res.body())).get("id"));
            if (id == null || id.length() != 32) return null;
            return id.replaceFirst("(\\w{8})(\\w{4})(\\w{4})(\\w{4})(\\w{12})", "$1-$2-$3-$4-$5");
        } catch (IOException e) {
            throw new RequestError("lookup.unreachable", "The Mojang name lookup is unreachable: " + e.getMessage(),
                "detail", String.valueOf(e.getMessage()));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RequestError("interrupted", "Interrupted.");
        }
    }

    /**
     * Lets a player in. With a Minecraft account, the game's own whitelist command looks the name up. Without one, the
     * player goes on the whitelist with their offline UUID; when a Minecraft account has the same name, EasyAuth is
     * told to treat the name as one without an account, so they log in with a password.
     */
    public Done add(String name, boolean hasAccount, boolean running) throws RequestError {
        if (!NAME.matcher(name).matches()) throw invalidName();
        if (hasAccount) {
            if (running) {
                String answer = command("whitelist add " + name);
                if (answer.contains("does not exist")) throw noAccount(name);
                return new Done("whitelist.added", name, answer);
            }
            String uuid = accountUuid(name);
            if (uuid == null) throw noAccount(name);
            writeWhitelist(name, uuid);
            return new Done("whitelist.addedOnStart", name, null);
        }
        if (!hasEasyAuth()) throw new RequestError("easyauth.missing", "EasyAuth is not installed on the server.");
        boolean taken = accountUuid(name) != null;
        if (taken && !running) {
            throw new RequestError("name.taken", name + " is also the name of a Microsoft account. Start the server "
                + "to add it as an offline player.", "name", name);
        }
        writeWhitelist(name, offlineUuid(name).toString());
        if (!running) return new Done("whitelist.addedOfflineOnStart", name, null);
        command("whitelist reload");
        if (!taken) return new Done("whitelist.addedOffline", name, null);
        command("auth markAsOffline " + name);
        return new Done("whitelist.addedOfflineMarked", name, null);
    }

    private static RequestError invalidName() {
        return new RequestError("name.invalid", "A Minecraft name has 3 to 16 letters, digits or underscores.");
    }

    private static RequestError noAccount(String name) {
        return new RequestError("account.missing", "No Microsoft account has the name " + name + ".", "name", name);
    }

    public Done remove(String name, boolean running) throws RequestError {
        Path file = server.resolve("whitelist.json");
        List<Object> entries = editable(file);
        boolean removed = entries.removeIf(o -> name.equalsIgnoreCase(Json.string(Json.object(o).get("name"))));
        if (!removed) throw new RequestError("whitelist.absent", name + " is not on the whitelist.", "name", name);
        writeJson(file, entries);
        // With the whitelist enforced, the reload sends them out of a game they're in.
        if (running) command("whitelist reload");
        return new Done("whitelist.removed", name, null);
    }

    /** The other changes, through the game's console. */
    public Done act(String name, String action, String reason, String address, boolean running) throws RequestError {
        if (!NAME.matcher(name).matches()) throw invalidName();
        if (!running) throw new RequestError("server.stopped", "The server is not running.");
        String why = reason == null ? "" : Rcon.cleanCommand(reason);
        return switch (action) {
            case "op" -> new Done("player.op", name, command("op " + name));
            case "deop" -> new Done("player.deop", name, command("deop " + name));
            case "kick" -> new Done("player.kick", name, command("kick " + name + (why.isEmpty() ? "" : " " + why)));
            case "ban" -> new Done("player.ban", name, command("ban " + name + (why.isEmpty() ? "" : " " + why)));
            case "pardon" -> new Done("player.pardon", name, command("pardon " + name));
            case "reset-password" -> {
                if (!hasEasyAuth()) throw new RequestError("easyauth.missing", "EasyAuth is not installed on the server.");
                yield new Done("player.passwordCleared", name, command("auth remove " + name));
            }
            case "approve" -> new Done("player.approved", name, approve(name, address));
            default -> throw unknownAction();
        };
    }

    /**
     * Lets a login the server mod's hold refused in from the address the page showed: "cosmiocraft approve", which
     * answers in English over RCON. The address is always named, so a later attempt from another address is never
     * the one let in.
     */
    private String approve(String name, String address) throws RequestError {
        if (address == null || !HELD_ADDRESS.matcher(address).matches()) {
            throw new RequestError("address.invalid", "Not an IP address: " + address, "address",
                address == null ? "" : address);
        }
        return approved(name, command("cosmiocraft approve " + name + " " + address));
    }

    /** The answer to "cosmiocraft approve", or why it did not approve anyone. */
    static String approved(String name, String answer) throws RequestError {
        if (answer.startsWith("Approved")) return answer;
        if (answer.startsWith("No held login")) {
            throw new RequestError("hold.none", "No held login for " + name + ".", "name", name);
        }
        if (answer.contains("Unknown or incomplete command") || answer.contains("Unknown command")) {
            throw new RequestError("hold.noMod", "The server does not have CosmioCraft server tools.");
        }
        if (answer.contains("Incorrect argument")) {
            // Server tools 0.1.0: "approve <name>" only, which takes whichever address tried last.
            throw new RequestError("hold.oldMod", "The server's CosmioCraft server tools approve by name only.");
        }
        throw new RequestError("command.failed", "The command failed: " + answer, "detail", answer);
    }

    static RequestError unknownAction() {
        return new RequestError("action.unknown", "Unknown action.");
    }

    /**
     * Bans or unbans an address through the game's console: ban-ip refuses every connection from it (and disconnects
     * players connected from it), pardon-ip lifts that. Only an address is ever sent, never a name: ban-ip would take a
     * player's name and ban the address they play from. The game matches its address bans against IPv4 addresses
     * only, so a ban takes an IPv4 address; an unban takes any address on the list.
     */
    public Done address(String address, String action, String reason, boolean running) throws RequestError {
        boolean ban = action.equals("ban");
        if (!ban && !action.equals("pardon")) throw unknownAction();
        if (ban ? !isIpv4(address) : !isAddress(address)) {
            throw new RequestError(ban && isAddress(address) ? "address.ipv6" : "address.invalid",
                ban && isAddress(address) ? "The game's address bans apply to IPv4 addresses only."
                    : "Not an IP address: " + address, "address", address);
        }
        if (!running) throw new RequestError("server.stopped", "The server is not running.");
        String why = reason == null ? "" : Rcon.cleanCommand(reason);
        String answer = command(ban ? "ban-ip " + address + (why.isEmpty() ? "" : " " + why) : "pardon-ip " + address);
        if (answer.startsWith("Nothing changed")) {
            throw ban ? new RequestError("address.alreadyBanned", address + " is already banned.", "address", address)
                : new RequestError("address.notBanned", address + " is not banned.", "address", address);
        }
        return new Done(ban ? "address.banned" : "address.pardoned", address, answer);
    }

    private String command(String command) throws RequestError {
        try {
            return rcon.run(command).strip();
        } catch (IOException e) {
            throw RequestError.of(e);
        }
    }

    private void writeWhitelist(String name, String uuid) throws RequestError {
        List<Object> entries = editable(server.resolve("whitelist.json"));
        for (Object o : entries) {
            Map<String, Object> e = Json.object(o);
            if (uuid.equalsIgnoreCase(Json.string(e.get("uuid")))) {
                throw new RequestError("whitelist.present", name + " is already on the whitelist.", "name", name);
            }
        }
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("uuid", uuid);
        entry.put("name", name);
        entries.add(entry);
        writeJson(server.resolve("whitelist.json"), entries);
    }

    private static void writeJson(Path file, Object value) throws RequestError {
        try {
            Path temp = file.resolveSibling(file.getFileName() + ".dashboard");
            Files.writeString(temp, Json.pretty(value), StandardCharsets.UTF_8);
            FileReplace.move(temp, file);
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing " + file.getFileName() + " failed: " + e.getMessage(),
                "file", file.getFileName().toString(), "detail", String.valueOf(e.getMessage()));
        }
    }
}
