package io.github.cosmiobeans.cosmiocraft.client;

import net.neoforged.neoforge.common.ModConfigSpec;

/**
 * The player's settings of the mod, in {@code config/cosmiocraft-client.toml} and on the mod's settings screen (Mods,
 * CosmioCraft, Config): where the pack's music plays, whether the main menu, the pause menu and the loading screen are
 * the pack's and what they hold, where the chat and the oxygen display stand on the HUD, how far its parts keep
 * from the window's edge and whether the experience bar shows the other players, what the pack adds to the chat, whether
 * windows take the dark look and whether they mark new items. The music's volume is the game's own Music slider.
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
    public static final ModConfigSpec.BooleanValue PAUSE_TIPS;
    public static final ModConfigSpec.BooleanValue PAUSE_PLAYERS;
    public static final ModConfigSpec.BooleanValue MENU_BANDS;
    public static final ModConfigSpec.BooleanValue CONTROLS;
    public static final ModConfigSpec.BooleanValue LOADING_SCREEN;
    public static final ModConfigSpec.BooleanValue WORLD_LOADING;
    public static final ModConfigSpec.BooleanValue CHAT_ABOVE_BARS;
    public static final ModConfigSpec.BooleanValue OXYGEN_ROW;
    public static final ModConfigSpec.IntValue EDGE_MARGIN;
    public static final ModConfigSpec.BooleanValue PLAYER_MARKS;
    public static final ModConfigSpec.BooleanValue ITEM_LINKS;
    public static final ModConfigSpec.BooleanValue UPDATE_NOTE;
    public static final ModConfigSpec.BooleanValue VOICE_CHAT_HINT;
    public static final ModConfigSpec.BooleanValue DEATH_PLACE;
    public static final ModConfigSpec.BooleanValue DARK_LOOK;
    public static final ModConfigSpec.BooleanValue NEW_ITEM_MARKS;
    public static final ModConfigSpec.BooleanValue OVERWORLD_SKY;
    public static final ModConfigSpec.BooleanValue SPACE_SKY;
    public static final ModConfigSpec.BooleanValue MARS_SKY;
    public static final ModConfigSpec.BooleanValue VENUS_SKY;
    public static final ModConfigSpec.BooleanValue AETHER_SKY;
    public static final ModConfigSpec.BooleanValue END_SKY;
    public static final ModConfigSpec.BooleanValue SKY_CUBES;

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
                .comment("The main menu has a Continue button that goes back to the server or the world played last.")
                .define("continueButton", true);
        builder.pop();
        builder.comment("The pause menu.").push("pauseMenu");
        PACK_PAUSE_MENU = builder
                .comment("The pause menu is the pack's, with its band and its buttons. Off, it is the game's own, "
                        + "without the place and time and without the music buttons.")
                .define("packPauseMenu", true);
        PAUSE_FACTS = builder
                .comment("The pause menu names the place, the world's day and time and the Overworld's sky, the local time, "
                        + "how long the session has lasted and what was done in it, the world or the server, and what "
                        + "the server tells of itself: its load, its pack, its next restart and its next backup.")
                .define("facts", true);
        MUSIC_BUTTONS = builder
                .comment("The pause menu has buttons for the music: Skip and Stop while a song plays, Play while none does, "
                        + "and in the Overworld one that turns the mix of the pack's tracks and the game's songs. With "
                        + "them, the music goes on while that menu is open in a world of one's own.")
                .define("musicButtons", true);
        PAUSE_TIPS = builder
                .comment("The pause menu shows one of the pack's tips at its top, another one every few seconds.")
                .define("tips", true);
        PAUSE_PLAYERS = builder
                .comment("The pause menu has the list of the players online at its top right, which opens with a click.")
                .define("players", true);
        builder.pop();
        builder.comment("The game's other menus and its loading screens.").push("gameMenus");
        MENU_BANDS = builder
                .comment("Options, the lists of worlds and servers and the other menus with a title above and buttons "
                        + "below have the main menu's dark band behind both.")
                .define("bands", true);
        CONTROLS = builder
                .comment("The game's buttons, sliders and chosen rows have the look of the pack's menus: an option's name "
                        + "on the left and its value on the right, a slider's line under its words, and green for the "
                        + "one button a screen is there for. Off, they are the game's own in dark colors.")
                .define("controls", true);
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
        EDGE_MARGIN = builder
                .comment("How many pixels of the screen the parts at the window's edge stay from it: Jade's tooltip, the "
                        + "notes that slide in at the top right, the effects and FTB Quests' pinned quests. 10 is the "
                        + "room Xaero's minimap keeps, and a window of 1500 pixels or more in height gets more, as the "
                        + "minimap does. 0: each stands where its mod or the game puts it.")
                .defineInRange("edgeMargin", 10, 0, 48);
        PLAYER_MARKS = builder
                .comment("The experience bar shows where the other players of the same world are: a mark in each "
                        + "player's color, in the middle when looking at the player and at an end when the player is to "
                        + "that side or behind.")
                .define("playerMarks", true);
        builder.pop();
        builder.comment("What the pack adds to the chat.").push("chat");
        ITEM_LINKS = builder
                .comment("A key puts the item under the mouse into the chat as a link, a name typed in square brackets "
                        + "becomes one, and a list offers names while one is typed. Off, the key does nothing and "
                        + "brackets stay text. Links that other players send still show.")
                .define("itemLinks", true);
        UPDATE_NOTE = builder
                .comment("A line in the chat at the first join after a pack update names the new version and links to "
                        + "what changed. A new install's first join gets a line that names the quest book's key.")
                .define("updateNote", true);
        VOICE_CHAT_HINT = builder
                .comment("A line in the chat says so when voice chat has not connected 20 seconds after joining a "
                        + "server that runs it.")
                .define("voiceChatHint", true);
        DEATH_PLACE = builder
                .comment("A line in the chat after a death names the place of it, and a click on its numbers opens the "
                        + "map there.")
                .define("deathPlace", true);
        builder.pop();
        builder.comment("The windows of the game and of its mods.").push("windows");
        // The look repaints the pictures as the game reads them, so a change counts from the next start.
        DARK_LOOK = builder
                .comment("Inventories, chests, machines, the other windows and the quest book are drawn in the pack's "
                        + "dark look. Off, the windows keep the game's light gray and the quest book its own colors. "
                        + "Read as the game starts.")
                .gameRestart()
                .define("darkLook", true);
        NEW_ITEM_MARKS = builder
                .comment("A small star marks an item that was picked up since the inventory was last looked at, in every "
                        + "window that shows the player's own slots. It goes when the pointer passes over the item, and "
                        + "for all items when the window closes. More of an item already carried gets none.")
                .define("newItemMarks", true);
        builder.pop();
        // One switch for each sky in the mod's list of them (client/sky/Skies), and one for the cubes.
        builder.comment("The skies the pack draws. Off, a world keeps the sky of its own mod.").push("skies");
        OVERWORLD_SKY = builder
                .comment("The Overworld's night shows the pack's star map: colored stars that twinkle and the Milky "
                        + "Way, also in a rocket's flight, with an aurora over cold land and a meteor shower on some "
                        + "nights. Off, it shows the white stars of ATMOSPHERICS, and Northstar's in a flight.")
                .define("overworldSky", true);
        SPACE_SKY = builder
                .comment("The Moon, Mercury and the orbits show the pack's star map. Off, they show Northstar's white "
                        + "stars.")
                .define("spaceSky", true);
        MARS_SKY = builder
                .comment("Mars has a butterscotch sky, a blue glow around a low sun and the star map through its "
                        + "dust, and dust drifts through its air. Off, its air is clear and its sky is the one "
                        + "color of Northstar's fog, with white stars at night.")
                .define("marsSky", true);
        VENUS_SKY = builder
                .comment("Venus has the underside of its cloud deck for a sky, with lightning, and ash sinks "
                        + "through its air. Off, its air is clear and its sky is the one color of Northstar's fog.")
                .define("venusSky", true);
        AETHER_SKY = builder
                .comment("The Aether's night shows the star map, a violet haze and an aurora. Off, it shows the "
                        + "Aether's white stars.")
                .define("aetherSky", true);
        END_SKY = builder
                .comment("The End has clouds of dust and a far galaxy in its sky. Off, both are left out. A shader "
                        + "pack draws its own sky there either way.")
                .define("endSky", true);
        SKY_CUBES = builder
                .comment("The suns, planets and moons in Northstar's skies are cubes, and the sun has the width it "
                        + "has from each planet. Off, they are Northstar's flat squares.")
                .define("skyCubes", true);
        builder.pop();
        SPEC = builder.build();
    }

    private ClientSettings() {
    }
}
