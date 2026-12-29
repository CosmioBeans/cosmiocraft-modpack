package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.Map;

/**
 * The menus' small pictures that are not of the sky: the note before a song, the signs on the music player's
 * buttons, the two that stand before a length of time and a time of day, and the four before what a server tells of
 * itself. They are drawn in the menus' text color, with the pack's green where something is lit.
 */
final class MenuPictures {
    private static final Map<Character, Integer> COLORS = Map.of('n', MenuLook.TEXT, 'a', MenuLook.ACCENT,
            'b', 0xFF182B55, 's', 0xFFDCE6FF, 'l', 0xFF2A477F);

    /** The note before the song that plays. */
    static final PixelPicture NOTE = new PixelPicture(COLORS,
            ".........",
            "...nnnnn.",
            "...nnnnn.",
            "...n...n.",
            "...n...n.",
            "...n...n.",
            ".nnn.nnn.",
            ".nnn.nnn.",
            ".........");
    /** To the next song. */
    static final PixelPicture SKIP = new PixelPicture(COLORS,
            "n...n...n",
            "nn..nn..n",
            "nnn.nnn.n",
            "nnnnnnnnn",
            "nnn.nnn.n",
            "nn..nn..n",
            "n...n...n");
    static final PixelPicture STOP = new PixelPicture(COLORS,
            "nnnnnnn",
            "nnnnnnn",
            "nnnnnnn",
            "nnnnnnn",
            "nnnnnnn",
            "nnnnnnn",
            "nnnnnnn");
    static final PixelPicture PLAY = new PixelPicture(COLORS,
            "nn.....",
            "nnnn...",
            "nnnnnn.",
            "nnnnnnn",
            "nnnnnn.",
            "nnnn...",
            "nn.....");
    /** A sandglass, before how long something has lasted. */
    static final PixelPicture SANDGLASS = new PixelPicture(COLORS,
            ".nnnnnnn.",
            "..n...n..",
            "..naaan..",
            "...nan...",
            "....n....",
            "...n.n...",
            "..n.a.n..",
            "..naaan..",
            ".nnnnnnn.");
    /** A clock's face, before a time of day. */
    static final PixelPicture CLOCK = new PixelPicture(COLORS,
            "..nnnnn..",
            ".n.....n.",
            "n...a...n",
            "n...a...n",
            "n...aaa.n",
            "n.......n",
            "n.......n",
            ".n.....n.",
            "..nnnnn..");

    /** A server's three units, each with its light: before the server's load. */
    static final PixelPicture SERVER = new PixelPicture(COLORS,
            ".........",
            "nnnnnnnnn",
            "n.a.....n",
            "nnnnnnnnn",
            "n.a.....n",
            "nnnnnnnnn",
            "n.a.....n",
            "nnnnnnnnn",
            ".........");
    /** The pack's block, the night sky under grass: before the pack's version. */
    static final PixelPicture PACK = new PixelPicture(COLORS,
            "laaaaaaal",
            "laaaaaaal",
            "lbbbbbbbl",
            "lbbsbbbbl",
            "lbbbbbsbl",
            "lbsbbbbbl",
            "lbbbbbbbl",
            "lllllllll",
            ".........");
    /** An arrow that comes round: before the time until a restart. */
    static final PixelPicture RESTART = new PixelPicture(COLORS,
            "...nnn..n",
            "..n...nnn",
            ".n....nnn",
            ".n.......",
            ".n.......",
            ".n.....n.",
            "..n...n..",
            "...nnn...",
            ".........");
    /** A disk: before the time until a backup. */
    static final PixelPicture BACKUP = new PixelPicture(COLORS,
            "nnnnnnnn.",
            "n.aaaa.nn",
            "n.aaaa.nn",
            "n......nn",
            "nnnnnnnnn",
            "n.......n",
            "n.nnnnn.n",
            "n.nnnnn.n",
            "nnnnnnnnn");

    private MenuPictures() {
    }
}
