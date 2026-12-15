package cosmiocraft.dashboard;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The world's game rules for the World page: each one's value, its default, and changing it with the game's own
 * gamerule command while the server runs.
 *
 * <p>With CosmioCraft server tools 0.2.2 or later the values are those in use (its rules.json), and every rule's
 * default is known, those of mods included. Without it the values are the ones in level.dat, which the game writes at
 * each save, and only the defaults of the game's own rules are known. A value set here counts until the file it would
 * be read from is newer than the change.
 */
final class GameRules {
    /** A rule as the page shows it. kind: bool, number or other. def: null when it isn't known. */
    record Rule(String name, String kind, String value, String def) {
        boolean changed() {
            return def != null && !def.equals(value);
        }

        Map<String, Object> toJson() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", name);
            m.put("kind", kind);
            m.put("value", value);
            m.put("default", def);
            m.put("changed", changed());
            m.put("mod", !Level.DEFAULT_RULES.containsKey(name));
            return m;
        }
    }

    private record SetValue(String value, long at) {}

    private final ServerFiles files;
    private final Map<String, SetValue> set = new ConcurrentHashMap<>();

    GameRules(ServerFiles files) {
        this.files = files;
    }

    /**
     * The rules: the game's own first, then those of mods, each by name. level: the world's level.dat, or null;
     * written: when it was saved (ms).
     */
    List<Rule> list(Level level, long written, boolean running) {
        ServerFiles.Rules mod = files.rules();
        boolean live = running && mod != null && files.current(mod.run());
        Map<String, String> values = new TreeMap<>();
        if (level != null) values.putAll(level.gameRules());
        long at = written;
        if (live) {
            at = mod.time();
            for (ServerFiles.Rule r : mod.rules().values()) values.put(r.name(), r.value());
        }
        for (Map.Entry<String, SetValue> e : set.entrySet()) {
            if (e.getValue().at() <= at) set.remove(e.getKey(), e.getValue());
            else if (values.containsKey(e.getKey())) values.put(e.getKey(), e.getValue().value());
        }
        List<Rule> out = new ArrayList<>();
        for (Map.Entry<String, String> e : values.entrySet()) {
            ServerFiles.Rule known = mod == null ? null : mod.rules().get(e.getKey());
            String def = known != null ? known.def() : Level.DEFAULT_RULES.get(e.getKey());
            out.add(new Rule(e.getKey(), known != null ? known.kind() : kind(e.getValue()), e.getValue(), def));
        }
        out.sort(Comparator.comparing((Rule r) -> !Level.DEFAULT_RULES.containsKey(r.name()))
            .thenComparing(Rule::name, String.CASE_INSENSITIVE_ORDER));
        return out;
    }

    /** What a rule takes, by a value it has. */
    static String kind(String value) {
        if (value.equals("true") || value.equals("false")) return "bool";
        return value.matches("-?\\d{1,10}") ? "number" : "other";
    }

    /** Sets a rule in the running game. Returns what it was before. */
    Rule set(List<Rule> rules, String name, String value, Rcon.Console console) throws RequestError {
        Rule rule = null;
        for (Rule r : rules) if (r.name().equals(name)) rule = r;
        if (rule == null || !name.matches("[A-Za-z0-9_.:-]{1,128}")) {
            throw new RequestError("world.rule", "Unknown game rule: " + name, "rule", String.valueOf(name));
        }
        String v = value == null ? "" : value.strip();
        boolean fits = switch (rule.kind()) {
            case "bool" -> v.equals("true") || v.equals("false");
            case "number" -> v.matches("-?\\d{1,10}");
            default -> v.matches("[A-Za-z0-9_.:-]{1,64}");
        };
        if (!fits) throw new RequestError("world.ruleValue", "Not a value for " + name + ": " + v, "rule", name);
        try {
            String answer = console.run("gamerule " + name + " " + v);
            if (!answer.contains("is now set to")) {
                String a = Rcon.strip(answer).strip();
                throw new RequestError("world.answer", "The game answered: " + a, "answer", a);
            }
        } catch (IOException e) {
            throw RequestError.of(e);
        }
        set.put(name, new SetValue(v, System.currentTimeMillis()));
        return rule;
    }
}
