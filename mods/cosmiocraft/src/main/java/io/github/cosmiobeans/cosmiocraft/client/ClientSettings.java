package io.github.cosmiobeans.cosmiocraft.client;

import net.neoforged.neoforge.common.ModConfigSpec;

/**
 * The player's settings of the mod, in {@code config/cosmiocraft-client.toml} and on the mod's settings screen (Mods,
 * CosmioCraft, Config): where the pack's music plays, whether the main menu, the pause menu and the loading screen are
 * the pack's and what they hold, where the chat and the oxygen display stand on the HUD, what the pack adds to the
 * chat, and whether windows take the dark look. The music's volume is the game's own Music slider.
 */
public final class ClientSettings {
    public static final ModConfigSpec SPEC;
    public static final ModConfigSpec.BooleanValue MENUS;
    public static final ModConfigSpec.IntValue OVERWORLD_SHARE;
    public static final ModConfigSpec.BooleanValue SPACE;
    public static final ModConfigSpec.BooleanValue TRACK_LINE;
    public static final ModConfigSpec.BooleanValue PACK_MAIN_MENU;
    public static final ModConfigSpec.BooleanValue CONTINUE;
    public static final ModConfigSpec.BooleanValue PACK_PAUSE_MENU;
    public static final ModConfigSpec.BooleanValue PAUSE_FACTS;
    public static final ModConfigSpec.BooleanValue MUSIC_BUTTONS;
    public static final ModConfigSpec.BooleanValue MENU_BANDS;
    public static final ModConfigSpec.BooleanValue LOADING_SCREEN;
    public static final ModConfigSpec.BooleanValue WORLD_LOADING;
    public static final ModConfigSpec.BooleanValue CHAT_ABOVE_BARS;
    public static final ModConfigSpec.BooleanValue OXYGEN_ROW;
    public static final ModConfigSpec.BooleanValue ITEM_LINKS;
    public static final ModConfigSpec.BooleanValue UPDATE_NOTE;
    public static final ModConfigSpec.BooleanValue VOICE_CHAT_HINT;
    public static final ModConfigSpec.BooleanValue DARK_LOOK;

    static {
        ModConfigSpec.Builder builder = new ModConfigSpec.Builder();
        builder.comment("The pack's music, from the mod CosmioCraft Music. The game's Music slider sets its volume.")
                .push("music");
        MENUS = builder.comment("The main menu and its screens play only the pack's music.").define("menus", true);
        OVERWORLD_SHARE = builder
                .comment("Of 100 songs in the Overworld, how many are the pack's. The others are the game's own. 0: none.")
                .defineInRange("overworldShare", 50, 0, 100);
        SPACE = builder.comment("Northstar's planets and orbits, which have no music of their own, play the pack's.")
                .define("space", true);
        // Until 0.2.17 this was "nowPlaying", on unless turned off. The new name starts every game with it off:
        // NeoForge drops the old key from a player's file and writes this one with its default.
        TRACK_LINE = builder
                .comment("A line above the hotbar names the track and its artist when one of the pack's tracks starts. "
                        + "Off, the music plays unannounced; the main menu and the pause menu name what plays.")
                .define("trackLine", false);
        builder.pop();
        builder.comment("The main menu.").push("mainMenu");
        PACK_MAIN_MENU = builder
                .comment("The main menu is the pack's, with its picture, its band and its buttons. Off, it is the game's "
                        + "own or the one another mod picks.")
                .define("packMainMenu", true);
        CONTINUE = builder
                .comment("The main menu has a Continue button that goes back to the server or the world played last, and "
                        + "names it. A server is asked whether it is online and how many players are on it.")
                .define("continueButton", true);
        builder.pop();
        builder.comment("The pause menu.").push("pauseMenu");
        PACK_PAUSE_MENU = builder
                .comment("The pause menu is the pack's, with its band and its buttons. Off, it is the game's own, "
                        + "without the place and time and without the music buttons.")
                .define("packPauseMenu", true);
        PAUSE_FACTS = builder
                .comment("The pause menu names the place, the world's day and time, the local time, how long the session "
                        + "has lasted, and the world or the server.")
                .define("facts", true);
        MUSIC_BUTTONS = builder
                .comment("The pause menu has buttons for the music: Skip and Stop while a song plays, Play while none does. "
                        + "With them, the music goes on while that menu is open in a world of one's own.")
                .define("musicButtons", true);
        builder.pop();
        builder.comment("The game's other menus and its loading screens.").push("gameMenus");
        MENU_BANDS = builder
                .comment("Options, the lists of worlds and servers and the other menus with a title above and buttons "
                        + "below have the main menu's dark band behind both.")
                .define("bands", true);
        LOADING_SCREEN = builder
                .comment("The screen shown while the game starts and while it reloads its resources is the pack's, with "
                        + "its bar and the list of what loads. Off, it is the game's own.")
                .define("loadingScreen", true);
        WORLD_LOADING = builder
                .comment("The screens shown while a world loads, while the game moves between worlds and while it "
                        + "saves are drawn as the pack's loading screen. Off, they are the game's own.")
                .define("worldLoading", true);
        builder.pop();
        builder.comment("What the game shows over the world while it is played.").push("hud");
        CHAT_ABOVE_BARS = builder
                .comment("The chat ends above the hearts, the armor and the food. Off, its lowest line lies over the "
                        + "armor, as in the game itself. While a message is typed the chat stands where the game puts it.")
                .define("chatAboveBars", true);
        OXYGEN_ROW = builder
                .comment("The oxygen left in a space suit of Northstar's is shown as a row above the food. Off, it stands "
                        + "right of the hotbar, where a held gun's picture covers it on a small screen.")
                .define("oxygenRow", true);
        builder.pop();
        builder.comment("What the pack adds to the chat.").push("chat");
        ITEM_LINKS = builder
                .comment("A key puts the item under the mouse into the chat as a link, a name typed in square brackets "
                        + "becomes one, and a list offers names while one is typed. Off, the key does nothing and "
                        + "brackets stay text. Links that other players send still show.")
                .define("itemLinks", true);
        UPDATE_NOTE = builder
                .comment("A line in the chat at the first join after a pack update names the new version and links to "
                        + "what changed.")
                .define("updateNote", true);
        VOICE_CHAT_HINT = builder
                .comment("A line in the chat says so when voice chat has not connected 20 seconds after joining a "
                        + "server that runs it.")
                .define("voiceChatHint", true);
        builder.pop();
        builder.comment("The windows of the game and of its mods.").push("windows");
        // The look repaints the pictures as the game reads them, so a change counts from the next start.
        DARK_LOOK = builder
                .comment("Inventories, chests, machines, the other windows and the quest book are drawn in the pack's "
                        + "dark look. Off, the windows keep the game's light gray and the quest book its own colors. "
                        + "Read as the game starts.")
                .gameRestart()
                .define("darkLook", true);
        builder.pop();
        SPEC = builder.build();
    }

    private ClientSettings() {
    }
}
