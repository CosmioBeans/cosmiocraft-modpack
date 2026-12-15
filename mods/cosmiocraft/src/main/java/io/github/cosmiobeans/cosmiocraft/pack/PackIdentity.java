package io.github.cosmiobeans.cosmiocraft.pack;

import com.mojang.logging.LogUtils;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import net.neoforged.fml.ModList;
import net.neoforged.fml.loading.FMLLoader;
import net.neoforged.neoforgespi.language.IModFileInfo;
import net.neoforged.neoforgespi.locating.IModFile;
import org.slf4j.Logger;

/**
 * What this side knows about its pack: the pack version and the fingerprint of the mods both sides need.
 *
 * @param version            the pack version, such as "1.2.1"; empty when neither the release data nor the app's
 *                           record says
 * @param versionSource      "release" (release.json), "installer" (cosmiocraft-installer.json) or "none"
 * @param fingerprint        the {@code cosmiocraft:pack} channel's version, see {@link PackFingerprint}
 * @param differences        "both" mods whose loaded file is not the one the release data pins, as "slug: why"
 */
public record PackIdentity(Optional<String> version, String versionSource, String fingerprint, List<String> differences) {
    private static final Logger LOGGER = LogUtils.getLogger();

    public PackFingerprint.Kind fingerprintKind() {
        return PackFingerprint.kind(fingerprint);
    }

    /**
     * Works out this side's identity. On the server the release data is the updater's; in a player's game it is the
     * app's copy, and without it the pack version comes from the app's install record.
     *
     * @param folder      the game or server folder
     * @param loadedFiles the mod files the game loaded, by file name
     * @param readInstallerRecord whether to read cosmiocraft-installer.json (only a player's game has one)
     */
    public static PackIdentity resolve(Path folder, Map<String, Path> loadedFiles, boolean readInstallerRecord,
            String minecraft, String neoForge, String cosmioCraft) {
        Optional<PackRelease> release = PackRelease.read(folder.resolve(PackRelease.FOLDER));
        Optional<String> installerVersion = readInstallerRecord
                ? InstallerRecord.read(folder).flatMap(InstallerRecord::version) : Optional.empty();
        if (release.isPresent()) {
            List<PackFingerprint.Entry> entries = new ArrayList<>();
            List<String> differences = new ArrayList<>();
            for (PackRelease.PackMod mod : release.get().bothMods()) {
                entries.add(new PackFingerprint.Entry(mod.slug(), actualSha512(mod, loadedFiles.get(mod.fileName()), differences)));
            }
            Optional<String> version = release.get().version().or(() -> installerVersion);
            String versionSource = release.get().version().isPresent() ? "release" : installerVersion.isPresent() ? "installer" : "none";
            return new PackIdentity(version, versionSource, PackFingerprint.ofRelease(entries), List.copyOf(differences));
        }
        return new PackIdentity(installerVersion, installerVersion.isPresent() ? "installer" : "none",
                PackFingerprint.ofCore(minecraft, neoForge, cosmioCraft), List.of());
    }

    /**
     * The SHA-512 that stands for a "both" mod: the pinned one when a loaded file of that name has the pinned size,
     * otherwise the loaded file's own (only such files are read), or {@link PackFingerprint#MISSING}.
     */
    private static String actualSha512(PackRelease.PackMod mod, Path file, List<String> differences) {
        if (file == null) {
            differences.add(mod.slug() + ": " + mod.fileName() + " is not loaded");
            return PackFingerprint.MISSING;
        }
        try {
            long size = Files.size(file);
            if (size == mod.size()) {
                return mod.sha512();
            }
            differences.add(mod.slug() + ": " + mod.fileName() + " has " + size + " bytes, not " + mod.size());
            return sha512(file);
        } catch (IOException e) {
            differences.add(mod.slug() + ": " + mod.fileName() + " can't be read");
            return PackFingerprint.MISSING;
        }
    }

    static String sha512(Path file) throws IOException {
        try (InputStream in = new DigestInputStream(Files.newInputStream(file), MessageDigest.getInstance("SHA-512"))) {
            byte[] buffer = new byte[64 * 1024];
            while (in.read(buffer) >= 0) {
                // reading feeds the digest
            }
            return HexFormat.of().formatHex(((DigestInputStream) in).getMessageDigest().digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Java has no SHA-512", e);
        }
    }

    /**
     * The jar files the game loaded, by file name: the mod files, and the language providers and libraries that
     * NeoForge loads as plugins and leaves out of its mod list (Kotlin for Forge, for one). A jar that only wraps a mod
     * (MezzConfig's standalone file, a game library) is in neither list: it counts when the mod inside it loaded. Mods
     * from folders (in development) and nested jars are left out.
     */
    public static Map<String, Path> loadedModFiles() {
        Map<String, Path> files = new HashMap<>();
        List<IModFileInfo> infos = new ArrayList<>(ModList.get().getModFiles());
        try {
            infos.addAll(FMLLoader.getLoadingModList().getPlugins());
        } catch (RuntimeException e) {
            LOGGER.debug("CosmioCraft: can't list NeoForge's plugin files", e);
        }
        for (IModFileInfo info : infos) {
            try {
                for (IModFile file = info.getFile(); file != null; file = file.getDiscoveryAttributes().parent()) {
                    Path path = file.getFilePath();
                    if (path.getFileSystem() == java.nio.file.FileSystems.getDefault() && Files.isRegularFile(path)) {
                        files.putIfAbsent(path.getFileName().toString(), path);
                    }
                }
            } catch (RuntimeException e) {
                LOGGER.debug("CosmioCraft: can't tell where a mod file is", e);
            }
        }
        return files;
    }
}
