package io.github.cosmiobeans.cosmiocraft.pack;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * {@code cosmiocraft-installer.json} in the game folder: the CosmioCraft app's record of an install. The mod only
 * reads it.
 *
 * @param version   the pack version installed ("version")
 * @param installed every mod file the pack put in the mods folder ("installed"); empty when the record has none
 * @param extras    the extras chosen, by slug ("extras")
 */
public record InstallerRecord(Optional<String> version, List<String> installed, List<String> extras) {
    public static final String FILE = "cosmiocraft-installer.json";

    public static Optional<InstallerRecord> read(Path gameFolder) {
        return PackRelease.readObject(gameFolder.resolve(FILE)).map(InstallerRecord::of);
    }

    static InstallerRecord of(JsonObject root) {
        return new InstallerRecord(PackRelease.string(root, "version").filter(v -> !v.isBlank()),
                strings(root.get("installed")), strings(root.get("extras")));
    }

    /** A list of text. Windows PowerShell could write a list of one as a plain string. */
    private static List<String> strings(JsonElement value) {
        List<String> result = new ArrayList<>();
        if (value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isString()) {
            result.add(value.getAsString());
        } else if (value instanceof JsonArray array) {
            for (JsonElement item : array) {
                if (item.isJsonPrimitive() && item.getAsJsonPrimitive().isString()) {
                    result.add(item.getAsString());
                }
            }
        }
        return List.copyOf(result);
    }
}
