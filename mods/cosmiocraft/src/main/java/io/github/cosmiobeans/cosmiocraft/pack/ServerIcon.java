package io.github.cosmiobeans.cosmiocraft.pack;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.InputStream;
import java.util.Optional;
import net.minecraft.network.protocol.status.ServerStatus;
import org.slf4j.Logger;

/**
 * A server without an icon of its own shows the pack's in the game's server list, in place of the game's grass
 * block. A server's own icon (server-icon.png, 64 by 64 pixels) stays. tools/draw-brand.py draws the picture.
 */
public final class ServerIcon {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final String FILE = "/assets/cosmiocraft/icons/server_icon.png";

    private ServerIcon() {
    }

    /** The pack's icon for the server list, or nothing when it can't be read. */
    public static Optional<ServerStatus.Favicon> pack() {
        try (InputStream in = ServerIcon.class.getResourceAsStream(FILE)) {
            if (in == null) {
                return Optional.empty();
            }
            return Optional.of(new ServerStatus.Favicon(in.readAllBytes()));
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft: the pack's server icon didn't load", e);
            return Optional.empty();
        }
    }
}
