package io.github.cosmiobeans.cosmiocraft.pack;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * The pack's release data: {@code release.json} and {@code mods.json} from a CosmioCraft release. The server updaters
 * keep them in {@code <server>/cosmiocraft/release/pack/}; the CosmioCraft app keeps a copy of the installed release's
 * two files in the same place in the game folder ({@code <game folder>/cosmiocraft/release/pack/}).
 *
 * @param version   release.json's "version" ("1.2.1", or "dev" for a test build); empty when release.json is missing
 * @param bothMods  every mods.json entry of type mod with status "included" and side "both"
 * @param fileSizes the size mods.json pins for every file it names, whatever its side and status
 */
public record PackRelease(Optional<String> version, List<PackMod> bothMods, Map<String, Long> fileSizes) {
    /** Where the release data lives, inside the game or server folder. */
    public static final String FOLDER = "cosmiocraft/release/pack";
    private static final Pattern SHA512 = Pattern.compile("[0-9a-f]{128}");
    private static final Pattern FILE_NAME = Pattern.compile("[^/\\\\:*?\"<>|]+\\.jar");

    /** One mod both sides need, as mods.json pins it. */
    public record PackMod(String slug, String fileName, String sha512, long size) {
    }

    /**
     * Reads the release data in {@code folder}. Empty when mods.json is missing, can't be read, or names no valid
     * "both" entry: then the fingerprint can't come from release data.
     */
    public static Optional<PackRelease> read(Path folder) {
        Optional<JsonObject> mods = readObject(folder.resolve("mods.json"));
        if (mods.isEmpty()) {
            return Optional.empty();
        }
        List<PackMod> both = bothMods(mods.get());
        if (both.isEmpty()) {
            return Optional.empty();
        }
        Optional<String> version = readObject(folder.resolve("release.json"))
                .flatMap(release -> string(release, "version"));
        return Optional.of(new PackRelease(version, List.copyOf(both), Map.copyOf(fileSizes(mods.get()))));
    }

    /** The pinned size of every file mods.json names. */
    static Map<String, Long> fileSizes(JsonObject manifest) {
        Map<String, Long> sizes = new HashMap<>();
        if (manifest.get("mods") instanceof JsonArray mods) {
            for (JsonElement element : mods) {
                if (element instanceof JsonObject mod && mod.get("size") instanceof JsonElement s && s.isJsonPrimitive()
                        && s.getAsJsonPrimitive().isNumber()) {
                    string(mod, "filename").ifPresent(name -> sizes.putIfAbsent(name, s.getAsLong()));
                }
            }
        }
        return sizes;
    }

    /**
     * The "both" mods of a mods.json object. Other types (gun packs) and entries with a bad slug, file name, SHA-512 or
     * size are skipped.
     */
    static List<PackMod> bothMods(JsonObject manifest) {
        List<PackMod> both = new ArrayList<>();
        JsonElement list = manifest.get("mods");
        if (!(list instanceof JsonArray mods)) {
            return both;
        }
        for (JsonElement element : mods) {
            if (!(element instanceof JsonObject mod)) {
                continue;
            }
            if (!"included".equals(string(mod, "status").orElse("")) || !"both".equals(string(mod, "side").orElse(""))) {
                continue;
            }
            // Gun packs and other files that aren't mods ("type") aren't loaded as mods, so they can't be compared.
            if (!"mod".equals(string(mod, "type").orElse("mod"))) {
                continue;
            }
            Optional<String> slug = string(mod, "slug").filter(s -> !s.isBlank());
            Optional<String> fileName = string(mod, "filename").filter(f -> FILE_NAME.matcher(f).matches());
            Optional<String> sha512 = string(mod, "sha512").filter(s -> SHA512.matcher(s).matches());
            long size = mod.get("size") instanceof JsonElement s && s.isJsonPrimitive() && s.getAsJsonPrimitive().isNumber()
                    ? s.getAsLong() : -1;
            if (slug.isPresent() && fileName.isPresent() && sha512.isPresent() && size >= 0) {
                both.add(new PackMod(slug.get(), fileName.get(), sha512.get(), size));
            }
        }
        return both;
    }

    /** A JSON file's object, or empty when the file is missing or isn't a JSON object. A byte order mark is allowed. */
    public static Optional<JsonObject> readObject(Path file) {
        try {
            if (!Files.isRegularFile(file)) {
                return Optional.empty();
            }
            String text = Files.readString(file, StandardCharsets.UTF_8);
            if (text.startsWith("﻿")) {
                text = text.substring(1);
            }
            JsonElement root = JsonParser.parseString(text);
            return root.isJsonObject() ? Optional.of(root.getAsJsonObject()) : Optional.empty();
        } catch (IOException | RuntimeException e) {
            return Optional.empty();
        }
    }

    static Optional<String> string(JsonObject object, String key) {
        JsonElement value = object.get(key);
        if (value != null && value.isJsonPrimitive() && value.getAsJsonPrimitive().isString()) {
            return Optional.of(value.getAsString());
        }
        return Optional.empty();
    }
}
