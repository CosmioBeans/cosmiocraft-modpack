package io.github.cosmiobeans.cosmiocraft_server.world;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft_server.ServerTools;
import io.github.cosmiobeans.cosmiocraft_server.files.Json;
import java.time.Instant;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.GameRules;

/**
 * The game rules for the dashboard's World page: rules.json has every rule registered, those of mods included, with
 * its value and its default. level.dat has only the values, as of the last save. Written when the server has started
 * and again when a value changes, however it was changed. Server thread only.
 */
public final class RulesFile {
    private final ServerTools tools;
    private JsonArray written;

    public RulesFile(ServerTools tools) {
        this.tools = tools;
    }

    /** At each server start: the file is written again for the new run. */
    public void reset() {
        written = null;
    }

    /** Every second while saving is on: writes the file when a rule changed. */
    public void poll(MinecraftServer server, Instant now) {
        JsonArray rules = rules(server.getGameRules());
        if (rules.equals(written)) {
            return;
        }
        written = rules;
        JsonObject file = new JsonObject();
        file.addProperty("v", 1);
        file.addProperty("time", Json.time(now));
        file.addProperty("run", tools.runId());
        file.add("rules", rules);
        tools.writeFile(tools.paths.rules(), file, () -> written = null);
    }

    /** Every registered rule: its name, what it takes (bool, number or other), its value and its default. */
    static JsonArray rules(GameRules rules) {
        JsonArray list = new JsonArray();
        GameRules.visitGameRuleTypes(new GameRules.GameRuleTypeVisitor() {
            @Override
            public <T extends GameRules.Value<T>> void visit(GameRules.Key<T> key, GameRules.Type<T> type) {
                T value = rules.getRule(key);
                if (value == null) {
                    return;
                }
                JsonObject rule = new JsonObject();
                rule.addProperty("name", key.getId());
                rule.addProperty("kind", value instanceof GameRules.BooleanValue ? "bool"
                        : value instanceof GameRules.IntegerValue ? "number" : "other");
                rule.addProperty("value", value.serialize());
                rule.addProperty("default", type.createRule().serialize());
                list.add(rule);
            }
        });
        return list;
    }
}
