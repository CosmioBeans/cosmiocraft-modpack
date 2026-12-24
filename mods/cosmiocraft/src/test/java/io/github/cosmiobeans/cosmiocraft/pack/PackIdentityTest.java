package io.github.cosmiobeans.cosmiocraft.pack;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * What an install says it is: the release data it reads, the fingerprint of matching, changed and missing files, and
 * the version it gives without release data or without a version in it.
 */
class PackIdentityTest {
    private static final String SHA_A = "a".repeat(128);
    private static final String SHA_B = "b".repeat(128);

    @TempDir
    Path game;

    private Path releaseFolder() throws IOException {
        return Files.createDirectories(game.resolve(PackRelease.FOLDER));
    }

    private void writeRelease(String version) throws IOException {
        Path folder = releaseFolder();
        // A byte order mark, as Windows PowerShell 5.1 writes UTF-8
        Files.writeString(folder.resolve("release.json"), "﻿{\"version\": \"" + version + "\"}", StandardCharsets.UTF_8);
        Files.writeString(folder.resolve("mods.json"), """
                {"mods": [
                  {"slug": "alpha", "filename": "alpha-1.0.jar", "sha512": "%s", "size": 3, "side": "both", "status": "included"},
                  {"slug": "beta", "filename": "beta-2.0.jar", "sha512": "%s", "size": 5, "side": "both", "status": "included"},
                  {"slug": "gamma", "filename": "gamma.jar", "sha512": "%s", "size": 1, "side": "client", "status": "included"},
                  {"slug": "delta", "filename": "delta.jar", "sha512": "%s", "size": 1, "side": "both", "status": "proposed"},
                  {"slug": "guns", "type": "gunpack", "filename": "guns.jar", "sha512": "%s", "size": 1, "side": "both", "status": "included"},
                  {"slug": "broken", "filename": "../broken.jar", "sha512": "%s", "size": 1, "side": "both", "status": "included"},
                  {"slug": "short", "filename": "short.jar", "sha512": "abc", "size": 1, "side": "both", "status": "included"}
                ]}
                """.formatted(SHA_A, SHA_B, SHA_A, SHA_A, SHA_A, SHA_A), StandardCharsets.UTF_8);
    }

    private Path jar(String name, String content) throws IOException {
        Path mods = Files.createDirectories(game.resolve("mods"));
        return Files.writeString(mods.resolve(name), content, StandardCharsets.UTF_8);
    }

    @Test
    void readsOnlyValidBothEntries() throws IOException {
        writeRelease("1.2.1");
        PackRelease release = PackRelease.read(game.resolve(PackRelease.FOLDER)).orElseThrow();
        assertEquals(Optional.of("1.2.1"), release.version());
        assertEquals(List.of("alpha", "beta"), release.bothMods().stream().map(PackRelease.PackMod::slug).toList());
        assertEquals(5L, release.fileSizes().get("beta-2.0.jar"));
    }

    @Test
    void matchingFilesGiveThePinnedFingerprint() throws IOException {
        writeRelease("1.2.1");
        Map<String, Path> loaded = Map.of("alpha-1.0.jar", jar("alpha-1.0.jar", "abc"), "beta-2.0.jar", jar("beta-2.0.jar", "12345"));
        PackIdentity identity = PackIdentity.resolve(game, loaded, true, "1.21.1", "21.1.267", "0.1.0");
        assertEquals(Optional.of("1.2.1"), identity.version());
        assertEquals("release", identity.versionSource());
        assertEquals(PackFingerprint.ofRelease(List.of(new PackFingerprint.Entry("alpha", SHA_A), new PackFingerprint.Entry("beta", SHA_B))),
                identity.fingerprint());
        assertEquals(List.of(), identity.differences());
    }

    @Test
    void changedOrMissingFilesChangeTheFingerprint() throws IOException {
        writeRelease("1.2.1");
        Path changed = jar("alpha-1.0.jar", "abcd");
        PackIdentity identity = PackIdentity.resolve(game, Map.of("alpha-1.0.jar", changed), true, "1.21.1", "21.1.267", "0.1.0");
        String expected = PackFingerprint.ofRelease(List.of(new PackFingerprint.Entry("alpha", PackIdentity.sha512(changed)),
                new PackFingerprint.Entry("beta", PackFingerprint.MISSING)));
        assertEquals(expected, identity.fingerprint());
        assertEquals(2, identity.differences().size());
        assertTrue(identity.differences().get(0).startsWith("alpha: alpha-1.0.jar has 4 bytes"), identity.differences().get(0));
        assertTrue(identity.differences().get(1).startsWith("beta: beta-2.0.jar is not loaded"), identity.differences().get(1));
    }

    @Test
    void sha512OfAFile() throws IOException {
        // SHA-512 of "abc"
        assertEquals("ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd"
                + "454d4423643ce80e2a9ac94fa54ca49f", PackIdentity.sha512(jar("x.jar", "abc")));
    }

    @Test
    void withoutReleaseDataTheCoreFingerprintAndTheAppsVersion() throws IOException {
        Files.writeString(game.resolve(InstallerRecord.FILE), "{\"version\": \"1.2.0\", \"installed\": \"alpha-1.0.jar\", \"extras\": []}");
        PackIdentity identity = PackIdentity.resolve(game, Map.of(), true, "1.21.1", "21.1.267", "0.1.0");
        assertEquals(PackFingerprint.ofCore("1.21.1", "21.1.267", "0.1.0"), identity.fingerprint());
        assertEquals(Optional.of("1.2.0"), identity.version());
        assertEquals("installer", identity.versionSource());
        assertEquals(List.of("alpha-1.0.jar"), InstallerRecord.read(game).orElseThrow().installed());

        PackIdentity server = PackIdentity.resolve(game, Map.of(), false, "1.21.1", "21.1.267", "0.1.0");
        assertEquals(Optional.empty(), server.version());
        assertEquals("none", server.versionSource());
    }

    @Test
    void releaseDataWithoutAVersionUsesTheAppsVersion() throws IOException {
        writeRelease("1.2.1");
        Files.delete(game.resolve(PackRelease.FOLDER).resolve("release.json"));
        Files.writeString(game.resolve(InstallerRecord.FILE), "{\"version\": \"1.2.1\"}");
        PackIdentity identity = PackIdentity.resolve(game, Map.of(), true, "1.21.1", "21.1.267", "0.1.0");
        assertEquals(PackFingerprint.Kind.RELEASE, identity.fingerprintKind());
        assertEquals("installer", identity.versionSource());
    }
}
