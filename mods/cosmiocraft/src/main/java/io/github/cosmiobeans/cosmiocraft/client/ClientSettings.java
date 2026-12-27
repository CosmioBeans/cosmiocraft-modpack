package io.github.cosmiobeans.cosmiocraft.client;

import net.neoforged.neoforge.common.ModConfigSpec;

/**
 * The player's settings of the mod, in {@code config/cosmiocraft-client.toml} and on the mod's settings screen (Mods,
 * CosmioCraft, Config): where the pack's music plays, what the pause menu says, and whether windows take the dark
 * look. The music's volume is the game's own Music slider.
 */
public final class ClientSettings {
    public static final ModConfigSpec SPEC;
    public static final ModConfigSpec.BooleanValue MENUS;
    public static final ModConfigSpec.IntValue OVERWORLD_SHARE;
    public static final ModConfigSpec.BooleanValue SPACE;
    public static final ModConfigSpec.BooleanValue TRACK_LINE;
    public static final ModConfigSpec.BooleanValue PAUSE_FACTS;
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
        builder.comment("The pause menu.").push("pauseMenu");
        PAUSE_FACTS = builder
                .comment("The pause menu names the place, the world's day and time, the local time, how long the session "
                        + "has lasted, and the world or the server.")
                .define("facts", true);
        builder.pop();
        builder.comment("The windows of the game and of its mods.").push("windows");
        // The look repaints the pictures as the game reads them, so a change counts from the next start.
        DARK_LOOK = builder
                .comment("Inventories, chests, machines and the other windows are drawn in the pack's dark look. Off, "
                        + "they keep the game's light gray. Read as the game starts.")
                .gameRestart()
                .define("darkLook", true);
        builder.pop();
        SPEC = builder.build();
    }

    private ClientSettings() {
    }
}
