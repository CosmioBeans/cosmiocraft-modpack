package io.github.cosmiobeans.cosmiocraft.client.map;

import io.github.cosmiobeans.cosmiocraft.client.players.OtherPlayers;
import javax.annotation.Nullable;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.resources.ResourceLocation;

/**
 * The frame around a player's face on Xaero's World Map (1.47). The map draws a face with its white frame once for each
 * skin and keeps the picture; here it keeps one for each skin and color, with the frame in the player's. Render thread
 * only.
 */
public final class MapFrames {
    private static final int WHITE = 0xFFFFFFFF;
    /** The frame of the picture that the map asks for now. */
    private static int frame = WHITE;

    private MapFrames() {
    }

    /** The key the map keeps a player's picture under, in place of the skin alone; the frame is the player's from here on. */
    public static Object key(Object skin, @Nullable PlayerInfo info) {
        int color = info == null ? WHITE
                : 0xFF000000 | OtherPlayers.color(info.getProfile().getId()).orElse(WHITE & 0xFFFFFF);
        frame = color;
        return key(skin, color);
    }

    static Object key(Object skin, int color) {
        return color == WHITE || !(skin instanceof ResourceLocation place) ? skin
                : place.withSuffix("." + Integer.toHexString(color));
    }

    public static int frame() {
        return frame;
    }
}
