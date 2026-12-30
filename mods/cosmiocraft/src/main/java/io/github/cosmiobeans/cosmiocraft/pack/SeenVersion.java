package io.github.cosmiobeans.cosmiocraft.pack;

import com.google.gson.JsonObject;
import io.github.cosmiobeans.cosmiocraft.PackVersion;
import io.github.cosmiobeans.cosmiocraft.session.SessionFiles;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * {@code cosmiocraft/pack-seen.json} in the game folder: the pack version this game last told its player about. At
 * the first join after a pack update the game shows one chat line with a link to that release's page
 * ({@code client.UpdateNote}); this class decides when, and keeps the record. Only a player's game has one.
 */
public final class SeenVersion {
    public static final String FILE = "cosmiocraft/pack-seen.json";
    /** The pack's own repository, for release data that names none. */
    public static final String HOME = "CosmioBeans/cosmiocraft-modpack";
    /** A GitHub repository as "owner/name": nothing else from release.json becomes part of a link. */
    private static final Pattern REPOSITORY = Pattern.compile("[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}");

    /** What a join does about the pack version. */
    public enum Answer {
        /** A newer pack than the one last told about: show the line, then record the version. */
        SHOW,
        /** A new install's first join: show where to begin, then record the version. */
        WELCOME,
        /** Nothing to tell (an earlier pack put back), but the record is ahead: write it. */
        RECORD,
        /** The version is the recorded one, or this game doesn't know its version (a development game). */
        NOTHING
    }

    private SeenVersion() {
    }

    /**
     * @param current      this game's pack version, as {@link PackIdentity} gives it
     * @param seen         the recorded version
     * @param playedBefore without a record: whether this game folder was played before, see {@link #playedBefore}
     */
    public static Answer answer(Optional<String> current, Optional<String> seen, boolean playedBefore) {
        Optional<PackVersion> now = current.flatMap(PackVersion::parse);
        if (now.isEmpty()) {
            return Answer.NOTHING;
        }
        Optional<PackVersion> before = seen.flatMap(PackVersion::parse);
        if (before.isEmpty()) {
            return playedBefore ? Answer.SHOW : Answer.WELCOME;
        }
        int order = now.get().compareTo(before.get());
        return order > 0 ? Answer.SHOW : order < 0 ? Answer.RECORD : Answer.NOTHING;
    }

    /** The recorded version; empty when there is no record or it can't be read. */
    public static Optional<String> read(Path gameFolder) {
        return PackRelease.readObject(gameFolder.resolve(FILE)).flatMap(record -> PackRelease.string(record, "version"));
    }

    public static void write(Path gameFolder, String version) throws IOException {
        Path file = gameFolder.resolve(FILE);
        Files.createDirectories(file.getParent());
        JsonObject record = new JsonObject();
        record.addProperty("version", version);
        Path temporary = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(temporary, record + "\n", StandardCharsets.UTF_8);
        Files.move(temporary, file, StandardCopyOption.REPLACE_EXISTING);
    }

    /**
     * Whether a game session was recorded in this folder before this game started. A game folder with the mod's
     * session files and no record is one that an earlier pack ran in: its first join on this pack follows an update.
     */
    public static boolean playedBefore(Path gameFolder, Instant gameStart) {
        Path sessions = gameFolder.resolve(SessionFiles.FOLDER);
        if (!Files.isDirectory(sessions)) {
            return false;
        }
        try (DirectoryStream<Path> files = Files.newDirectoryStream(sessions, "session-*.json")) {
            for (Path file : files) {
                if (Files.getLastModifiedTime(file).toInstant().isBefore(gameStart)) {
                    return true;
                }
            }
        } catch (IOException | RuntimeException e) {
            return false;
        }
        return false;
    }

    /** The repository the installed release names in release.json, or the pack's own. */
    public static String repository(Path gameFolder) {
        return PackRelease.readObject(gameFolder.resolve(PackRelease.FOLDER).resolve("release.json"))
                .flatMap(release -> PackRelease.string(release, "repository"))
                .filter(name -> REPOSITORY.matcher(name).matches())
                .orElse(HOME);
    }

    /** The page of a release on GitHub, where its changes are listed. */
    public static String page(String repository, PackVersion version) {
        return "https://github.com/" + repository + "/releases/tag/v" + version;
    }
}
