package io.github.cosmiobeans.cosmiocraft.tips;

import java.util.List;

/**
 * The tips about the pack that the game's loading screens show (client/LoadingTips), after the label
 * {@code cosmiocraft.tip.label}. Each tip is the lang entry {@code cosmiocraft.tip.<id>}; its {@code %s} placeholders
 * are filled, in order, with the keys of the named key bindings as they are bound in that game. A tip with a mod shows
 * only when that mod is loaded.
 */
public final class Tips {
    /**
     * One tip: its id, the mod it needs (null for none), and the keys it names, each a key binding of the game or, for
     * a mod that keeps its keys elsewhere, the key itself ({@link #isKey}).
     */
    public record Tip(String id, String mod, List<String> keys) {
        public String langKey() {
            return "cosmiocraft.tip." + id;
        }
    }

    public static final List<Tip> ALL = List.of(
            new Tip("quest_book", "ftbquests", List.of("key.ftbquests.quests")),
            new Tip("party", "openpartiesandclaims", List.of("gui.xaero_pac_key_open_party_screen")),
            new Tip("claims", "openpartiesandclaims", List.of("gui.xaero_pac_key_open_menu")),
            new Tip("world_map", "xaeroworldmap", List.of("gui.xaero_open_map", "gui.xaero_new_waypoint")),
            new Tip("ping", "pingwheel", List.of("key.pingwheel.ping_location", "key.playerlist")),
            new Tip("voice_chat", "voicechat", List.of("key.voice_chat", "key.push_to_talk")),
            new Tip("backpack", "sophisticatedbackpacks", List.of("key.sophisticatedbackpacks.open_backpack")),
            // EMI keeps its keys in its own file, not among the game's key bindings: these are its own R and U.
            new Tip("recipes", "emi", List.of("key.keyboard.r", "key.keyboard.u")),
            new Tip("ponder", "create", List.of("key.ponder.ponder")),
            new Tip("jade", "jade", List.of("key.jade.show_details")),
            new Tip("waystones", "waystones", List.of()),
            new Tip("lunar_events", "enhancedcelestials2core", List.of()),
            new Tip("trash_slot", "trashslot", List.of("key.trashslot.toggle", "key.trashslot.delete")),
            new Tip("hotbars", "quark", List.of("quark.keybind.change_hotbar")),
            new Tip("variants", "quark", List.of("quark.keybind.variant_selector")),
            new Tip("guns", "tacz", List.of("key.tacz.reload.desc", "key.tacz.fire_select.desc")),
            new Tip("shaders", "iris", List.of("iris.keybind.toggleShaders", "iris.keybind.shaderPackSelection")),
            new Tip("aether", "aether", List.of()),
            new Tip("bumblezone", "the_bumblezone", List.of()),
            new Tip("undergarden", "undergarden", List.of()),
            new Tip("space", "northstar", List.of()),
            new Tip("app", null, List.of()));

    private Tips() {
    }

    /** Whether a tip's name is a key of the keyboard or the mouse itself, not a key binding a player can change. */
    public static boolean isKey(String name) {
        return name.startsWith("key.keyboard.") || name.startsWith("key.mouse.");
    }
}
