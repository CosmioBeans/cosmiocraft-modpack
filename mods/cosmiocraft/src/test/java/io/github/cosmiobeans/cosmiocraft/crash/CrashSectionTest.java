package io.github.cosmiobeans.cosmiocraft.crash;

import static org.junit.jupiter.api.Assertions.assertTrue;

import io.github.cosmiobeans.cosmiocraft.pack.InstallerRecord;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.pack.PackRelease;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * The pack's section of a crash report: what differs from the record the CosmioCraft app left of its install, and what
 * it says without that record.
 */
class CrashSectionTest {
    @TempDir
    Path game;

    @Test
    void namesWhatDiffersFromTheAppsRecord() throws IOException {
        Path mods = Files.createDirectories(game.resolve("mods"));
        Path alpha = Files.writeString(mods.resolve("alpha-1.0.jar"), "abcd");
        Path stray = Files.writeString(mods.resolve("stray.jar"), "x");
        Files.writeString(game.resolve(InstallerRecord.FILE),
                "{\"version\": \"1.2.1\", \"installed\": [\"alpha-1.0.jar\", \"beta-2.0.jar\"], \"extras\": [\"iris\"]}");
        Path release = Files.createDirectories(game.resolve(PackRelease.FOLDER));
        Files.writeString(release.resolve("mods.json"), "{\"mods\": [{\"slug\": \"alpha\", \"filename\": \"alpha-1.0.jar\", \"sha512\": \""
                + "a".repeat(128) + "\", \"size\": 3, \"side\": \"both\", \"status\": \"included\"}]}");
        PackIdentity identity = new PackIdentity(Optional.of("1.2.1"), "release", "r1-0123456789abcdef",
                List.of("alpha: alpha-1.0.jar has 4 bytes, not 3"));

        String text = CrashSection.text(game, mods, Map.of("alpha-1.0.jar", alpha, "stray.jar", stray), identity,
                () -> Boolean.TRUE, "in world: CosmioCraft");
        assertTrue(text.contains("pack 1.2.1 (the app's record), 1.2.1 (release); fingerprint r1-0123456789abcdef"), text);
        assertTrue(text.contains("in the app's record but not loaded: beta-2.0.jar"), text);
        assertTrue(text.contains("loaded but not in the app's record: stray.jar"), text);
        assertTrue(text.contains("size differs from the pack: alpha-1.0.jar (4 bytes, the pack pins 3)"), text);
        assertTrue(text.contains("extras: iris"), text);
        assertTrue(text.contains("shaders: on"), text);
        assertTrue(text.contains("phase: in world: CosmioCraft"), text);
    }

    @Test
    void withoutTheAppsRecord() {
        PackIdentity identity = new PackIdentity(Optional.empty(), "none", "c1-0123456789abcdef", List.of());
        String text = CrashSection.text(game, game.resolve("mods"), Map.of(), identity, () -> null, "loading");
        assertTrue(text.contains("no record from the CosmioCraft app; 0 mod files loaded"), text);
        assertTrue(text.contains("shaders: unknown (Iris not loaded)"), text);
    }
}
