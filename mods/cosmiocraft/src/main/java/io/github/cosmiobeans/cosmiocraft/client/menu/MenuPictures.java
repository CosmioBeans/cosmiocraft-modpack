package io.github.cosmiobeans.cosmiocraft.client.menu;

import java.util.Map;

/**
 * The signs on the music player's buttons, drawn in the menus' text color. The menus have no other small pictures:
 * a fact is told in words.
 */
final class MenuPictures {
    private static final Map<Character, Integer> COLORS = Map.of('n', MenuLook.TEXT);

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
}
