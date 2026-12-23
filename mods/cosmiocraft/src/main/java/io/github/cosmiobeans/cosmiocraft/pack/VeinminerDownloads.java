package io.github.cosmiobeans.cosmiocraft.pack;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.Locale;
import org.slf4j.Logger;

/**
 * The jars Veinminer's update checker downloaded into config/Veinminer/update/ before this mod stopped it
 * (VeinminerUpdatesMixin): a server or a game that ran an earlier pack still holds them. Nothing reads them, since
 * the pack pins Veinminer's file. They are removed as the mod loads, and the folder with them once it is empty. A
 * file there that is not a jar stays, and so does anything reached through a link.
 */
public final class VeinminerDownloads {
    private static final Logger LOGGER = LogUtils.getLogger();

    private VeinminerDownloads() {
    }

    /** Removes the downloaded jars from the config folder's Veinminer/update. Returns how many it removed. */
    public static int remove(Path configDir) {
        Path folder = configDir.resolve("Veinminer").resolve("update");
        if (!Files.isDirectory(folder, LinkOption.NOFOLLOW_LINKS)) {
            return 0;
        }
        int removed = 0;
        try {
            boolean empty = true;
            try (DirectoryStream<Path> entries = Files.newDirectoryStream(folder)) {
                for (Path entry : entries) {
                    String name = entry.getFileName().toString().toLowerCase(Locale.ROOT);
                    if (name.endsWith(".jar") && Files.isRegularFile(entry, LinkOption.NOFOLLOW_LINKS)) {
                        Files.delete(entry);
                        removed++;
                    } else {
                        empty = false;
                    }
                }
            }
            // After the listing is closed: Windows keeps a folder that is still being read.
            if (empty) {
                Files.delete(folder);
            }
        } catch (IOException | RuntimeException e) {
            // A file in use or a folder that can't be read: what is left is looked at again at the next start.
            LOGGER.warn("CosmioCraft: Veinminer's downloaded updates in {} couldn't all be removed: {}", folder, e.toString());
        }
        if (removed > 0) {
            LOGGER.info("CosmioCraft: removed {} update file(s) Veinminer had downloaded into {}", removed, folder);
        }
        return removed;
    }
}
