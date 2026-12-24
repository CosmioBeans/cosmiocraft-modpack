package io.github.cosmiobeans.cosmiocraft.pack;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * The fingerprints a game and a server compare: their fixed format, that the order of files does not matter and their
 * content does, and the kinds and sources of files that count.
 */
class PackFingerprintTest {
    private static final String A = "a".repeat(128);
    private static final String B = "B".repeat(128);

    /** Pins the format, so the app and the server tools can compute the same string (docs/session-files.md). */
    @Test
    void releaseFingerprintHasAFixedFormat() {
        String fingerprint = PackFingerprint.ofRelease(List.of(new PackFingerprint.Entry("beta", B), new PackFingerprint.Entry("alpha", A)));
        // SHA-256 of "alpha aaa...\nbeta bbb...\n", first 16 hex digits
        assertEquals("r1-84aa20f3fd029708", fingerprint);
    }

    @Test
    void coreFingerprintHasAFixedFormat() {
        // SHA-256 of "minecraft 1.21.1\nneoforge 21.1.267\ncosmiocraft 0.1.0\n", first 16 hex digits
        assertEquals("c1-0a6e181725360e0e", PackFingerprint.ofCore("1.21.1", "21.1.267", "0.1.0"));
    }

    @Test
    void releaseFingerprintIgnoresOrderButNotContent() {
        PackFingerprint.Entry alpha = new PackFingerprint.Entry("alpha", A);
        PackFingerprint.Entry beta = new PackFingerprint.Entry("beta", B);
        assertEquals(PackFingerprint.ofRelease(List.of(alpha, beta)), PackFingerprint.ofRelease(List.of(beta, alpha)));
        assertNotEquals(PackFingerprint.ofRelease(List.of(alpha, beta)), PackFingerprint.ofRelease(List.of(alpha)));
        assertNotEquals(PackFingerprint.ofRelease(List.of(alpha, beta)),
                PackFingerprint.ofRelease(List.of(alpha, new PackFingerprint.Entry("beta", PackFingerprint.MISSING))));
        assertNotEquals(PackFingerprint.ofCore("1.21.1", "21.1.267", "0.1.0"), PackFingerprint.ofCore("1.21.1", "21.1.268", "0.1.0"));
    }

    @Test
    void kindsAndSources() {
        String release = PackFingerprint.ofRelease(List.of(new PackFingerprint.Entry("alpha", A)));
        String core = PackFingerprint.ofCore("1.21.1", "21.1.267", "0.1.0");
        assertEquals(PackFingerprint.Kind.RELEASE, PackFingerprint.kind(release));
        assertEquals(PackFingerprint.Kind.CORE, PackFingerprint.kind(core));
        assertEquals(PackFingerprint.Kind.OTHER, PackFingerprint.kind("r2-0123456789abcdef"));
        assertEquals(PackFingerprint.Kind.OTHER, PackFingerprint.kind("r1-short"));
        assertEquals(PackFingerprint.Kind.OTHER, PackFingerprint.kind(null));

        assertTrue(PackFingerprint.fromDifferentSources(release, core));
        assertTrue(PackFingerprint.fromDifferentSources(core, release));
        assertFalse(PackFingerprint.fromDifferentSources(release, PackFingerprint.ofRelease(List.of())));
        assertFalse(PackFingerprint.fromDifferentSources(core, core));
        assertFalse(PackFingerprint.fromDifferentSources(release, "r2-0123456789abcdef"));
        assertFalse(PackFingerprint.fromDifferentSources("1", core));
    }
}
