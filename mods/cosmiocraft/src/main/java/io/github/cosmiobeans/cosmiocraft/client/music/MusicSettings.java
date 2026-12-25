package io.github.cosmiobeans.cosmiocraft.client.music;

import net.neoforged.neoforge.common.ModConfigSpec;

/**
 * The player's settings for the pack's music, in {@code config/cosmiocraft-client.toml} and on the mod's settings
 * screen (Mods, CosmioCraft, Config). The volume is the game's own Music slider.
 */
final class MusicSettings {
    static final ModConfigSpec SPEC;
    static final ModConfigSpec.BooleanValue MENUS;
    static final ModConfigSpec.IntValue OVERWORLD_SHARE;
    static final ModConfigSpec.BooleanValue SPACE;
    static final ModConfigSpec.BooleanValue NOW_PLAYING;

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
        NOW_PLAYING = builder.comment("A line names the track and its artist when one of the pack's tracks starts.")
                .define("nowPlaying", true);
        builder.pop();
        SPEC = builder.build();
    }

    private MusicSettings() {
    }
}
