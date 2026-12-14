package io.github.cosmiobeans.cosmiocraft_server.files;

import com.google.gson.JsonObject;
import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.function.Consumer;
import org.slf4j.Logger;

/**
 * Reads one of the mod's own JSON files at startup. A file in a format this version does not know (written by a later
 * version) is kept as it is and never written, so going back a version loses nothing. A damaged file (not a JSON
 * object, empty after a power loss, or with a value the reader cannot take) is set aside as {@code <name>.damaged}
 * and the mod writes the file afresh: with what it could read, instead of keeping the damaged file and never updating
 * it, or stopping halfway and writing over it with less.
 */
public final class StoredFile {
    private static final Logger LOGGER = LogUtils.getLogger();

    private StoredFile() {
    }

    /** True when the mod may write the file: it was read, was missing, or was damaged and set aside. */
    public static boolean read(Path file, int format, Consumer<JsonObject> reader) {
        String text;
        try {
            text = AtomicFiles.read(file);
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft server tools: cannot read {}; it is not updated: {}", file, e.toString());
            return false;
        }
        if (text == null) {
            return true;
        }
        JsonObject root = Json.parseObject(text);
        if (root == null) {
            return setAside(file, "it is not a JSON object");
        }
        if (Json.integer(root, "v", -1) != format) {
            LOGGER.warn("CosmioCraft server tools: {} is in a format this version does not know; it is kept as it is "
                    + "and not updated", file);
            return false;
        }
        try {
            reader.accept(root);
            return true;
        } catch (RuntimeException e) {
            return setAside(file, e.toString());
        }
    }

    private static boolean setAside(Path file, String why) {
        Path aside = file.resolveSibling(file.getFileName() + ".damaged");
        try {
            Files.move(file, aside, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            LOGGER.warn("CosmioCraft server tools: {} is damaged ({}) and cannot be set aside; it is not updated: {}",
                    file, why, e.toString());
            return false;
        }
        LOGGER.warn("CosmioCraft server tools: {} is damaged ({}); it is set aside as {} and written afresh", file,
                why, aside.getFileName());
        return true;
    }
}
