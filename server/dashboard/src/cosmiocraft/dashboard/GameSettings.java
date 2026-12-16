package cosmiocraft.dashboard;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The settings of server.properties the Server page offers: PvP, difficulty, game mode, the player limit and the like.
 *
 * <p>The game reads the file only when it starts. With CosmioCraft server tools 0.3.2 or later a change is in use at
 * once: the mod reads the file again when asked ({@code cosmiocraft settings reload}). Without it a change waits for
 * the server's next start.
 *
 * <p>Left out on purpose: spawn-animals and spawn-npcs, which delete the animals and villagers already in the world;
 * allow-flight, which the pack's mods need; hardcore, which can't be undone for a player who died; and what decides
 * who can connect (online-mode, the ports, RCON).
 */
final class GameSettings {
    /** What the mod answers when it has read the file, whether or not anything changed. */
    static final String READ = "server.properties read again";

    /** One setting. otherwise: Minecraft's own default; options: for a choice; min and max: for a number. */
    record Setting(String key, String group, String kind, String otherwise, List<String> options, int min, int max) {
        static Setting bool(String key, String group, boolean otherwise) {
            return new Setting(key, group, "bool", String.valueOf(otherwise), List.of(), 0, 0);
        }

        static Setting number(String key, String group, int otherwise, int min, int max) {
            return new Setting(key, group, "number", String.valueOf(otherwise), List.of(), min, max);
        }

        static Setting choice(String key, String group, String otherwise, String... options) {
            return new Setting(key, group, "choice", otherwise, List.of(options), 0, 0);
        }

        /** The value as the game would use it, or null for one that doesn't fit. */
        String clean(String value) {
            if (value == null) return null;
            String v = value.strip();
            switch (kind) {
                case "bool" -> {
                    // The game takes anything but "true", in any case, for false.
                    return v.equalsIgnoreCase("true") ? "true" : v.equalsIgnoreCase("false") ? "false" : null;
                }
                case "number" -> {
                    if (!v.matches("\\d{1,6}")) return null;
                    int n = Integer.parseInt(v);
                    return n < min || n > max ? null : String.valueOf(n);
                }
                default -> {
                    if (options.contains(v)) return v;
                    // The game also takes a choice by its number.
                    return v.matches("\\d") && Integer.parseInt(v) < options.size() ? options.get(Integer.parseInt(v)) : null;
                }
            }
        }
    }

    /** In the page's order. A choice's options are in the order of the game's numbers for them. */
    static final List<Setting> ALL = List.of(
        Setting.bool("pvp", "players", true),
        Setting.number("max-players", "players", 20, 1, 1000),
        Setting.choice("gamemode", "players", "survival", "survival", "creative", "adventure", "spectator"),
        Setting.bool("force-gamemode", "players", false),
        Setting.number("player-idle-timeout", "players", 0, 0, 1440),
        Setting.bool("hide-online-players", "players", false),
        Setting.choice("difficulty", "world", "easy", "peaceful", "easy", "normal", "hard"),
        Setting.number("spawn-protection", "world", 16, 0, 1000),
        Setting.bool("allow-nether", "world", true),
        Setting.bool("enable-command-block", "world", false),
        Setting.number("view-distance", "distances", 10, 3, 32),
        Setting.number("simulation-distance", "distances", 10, 3, 32),
        Setting.number("entity-broadcast-range-percentage", "distances", 100, 10, 1000));

    private final ServerProperties properties;
    private final Path packValues;
    /** Settings changed while the game ran without taking them: when, so that its next start clears them. */
    private final Map<String, Long> waiting = new ConcurrentHashMap<>();

    GameSettings(Path server, ServerProperties properties) {
        this.properties = properties;
        this.packValues = server.resolve("cosmiocraft").resolve("release").resolve("pack").resolve("server.properties");
    }

    private static Setting find(String key) {
        for (Setting s : ALL) if (s.key().equals(key)) return s;
        return null;
    }

    private String value(Setting s) {
        String raw = properties.get(s.key(), s.otherwise());
        String clean = s.clean(raw);
        // A value outside the page's limits is shown as it is: the file was written by hand.
        return clean != null ? clean : raw.strip();
    }

    /** The settings for the page. down: the game isn't there at all. started: when it finished starting, or null. */
    List<Map<String, Object>> list(boolean down, Long started) {
        if (down) waiting.clear();
        else if (started != null) waiting.values().removeIf(at -> at < started);
        // The pack's starting values are the defaults here; Minecraft's where the pack has none.
        Properties pack = ServerProperties.read(packValues);
        List<Map<String, Object>> out = new ArrayList<>();
        for (Setting s : ALL) {
            String def = s.clean(pack.getProperty(s.key()));
            if (def == null) def = s.otherwise();
            String value = value(s);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("key", s.key());
            m.put("group", s.group());
            m.put("kind", s.kind());
            m.put("value", value);
            m.put("default", def);
            m.put("changed", !def.equals(value));
            if (s.kind().equals("choice")) m.put("options", s.options());
            if (s.kind().equals("number")) {
                m.put("min", s.min());
                m.put("max", s.max());
            }
            if (waiting.containsKey(s.key())) m.put("waiting", true);
            out.add(m);
        }
        return out;
    }

    /** What a change did. applied: whether the running game uses it already; false while the server is stopped. */
    record Change(String key, String before, String after, boolean applied) {}

    /** Writes a setting and has the running game take it over. Returns null when the value was the same already. */
    Change set(String key, String value, boolean running, Rcon.Console console) throws RequestError {
        Setting s = find(key);
        if (s == null) throw new RequestError("setting.unknown", "Unknown setting: " + key, "setting", String.valueOf(key));
        String v = s.clean(value);
        if (v == null) {
            if (s.kind().equals("number")) {
                throw new RequestError("setting.range", s.key() + " takes a whole number from " + s.min() + " to " + s.max()
                    + ".", "setting", s.key(), "min", s.min(), "max", s.max());
            }
            throw new RequestError("setting.value", "Not a value for " + s.key() + ".", "setting", s.key());
        }
        properties.forget();
        String before = value(s);
        if (before.equals(v)) return null;
        try {
            properties.set(Map.of(s.key(), v));
        } catch (IOException e) {
            throw new RequestError("file.write", "Writing server.properties failed: " + e.getMessage(),
                "file", "server.properties", "detail", String.valueOf(e.getMessage()));
        }
        boolean applied = running && reload(console);
        if (applied) waiting.clear();
        else if (running) waiting.put(s.key(), System.currentTimeMillis());
        return new Change(s.key(), before, v, applied);
    }

    /**
     * Has the running game read server.properties again. False without the mod's command. The game writes the file from
     * memory at some commands (whitelist on, setidletimeout), so a change it hasn't read can be lost.
     */
    static boolean reload(Rcon.Console console) {
        try {
            return console.run("cosmiocraft settings reload").contains(READ);
        } catch (IOException e) {
            return false;
        }
    }
}
