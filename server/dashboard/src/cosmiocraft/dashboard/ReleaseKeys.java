package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The keys that pack releases are signed with, as this release pins them: release-keys.json in the jar, a copy of
 * pack/release-keys.json. A release's SHA256SUMS lists its files' checksums, and SHA256SUMS.sig beside it is an
 * Ed25519 signature of that file, in base64, by a key that GitHub never holds. So a release that someone published
 * with the GitHub account alone is not installed: its checksums match, and its signature doesn't.
 *
 * <pre>
 *   { "keys": ["&lt;base64 of the 32 bytes of an Ed25519 public key&gt;", ...],
 *     "unsigned": { "1.6.4": "&lt;SHA-256 of that release's SHA256SUMS, in hex&gt;", ... } }
 * </pre>
 *
 * Any one of the keys may sign, so a second key can stand by for the day the first is lost. "unsigned" lists the
 * releases from before signing, each by the checksum of its SHA256SUMS; they stay installable, for going back to
 * one. With no key at all, nothing is checked: the pack is not signed yet.
 *
 * <p>The keys are those of the release that is installed, never those of the one that is downloaded.
 */
final class ReleaseKeys {
    /** The signature's file in a release, beside SHA256SUMS. */
    static final String SIGNATURE_FILE = "SHA256SUMS.sig";
    private static final String RESOURCE = "/release-keys.json";
    /** What comes before the 32 bytes of an Ed25519 public key in the form Java reads (SubjectPublicKeyInfo). */
    private static final byte[] KEY_HEAD = HexFormat.of().parseHex("302a300506032b6570032100");

    private final List<PublicKey> keys;
    private final Map<String, String> unsigned;
    /** A key list that can't be read trusts nothing: a signed pack never falls back to unsigned releases. */
    private final boolean unreadable;

    private ReleaseKeys(List<PublicKey> keys, Map<String, String> unsigned, boolean unreadable) {
        this.keys = keys;
        this.unsigned = unsigned;
        this.unreadable = unreadable;
    }

    /** No keys: nothing is checked. */
    static ReleaseKeys none() {
        return new ReleaseKeys(List.of(), Map.of(), false);
    }

    /** The keys in this jar; none when the dashboard runs from its classes, without the file. */
    static ReleaseKeys bundled() {
        try (InputStream in = ReleaseKeys.class.getResourceAsStream(RESOURCE)) {
            if (in == null) return none();
            return parse(new String(in.readAllBytes(), StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException e) {
            return new ReleaseKeys(List.of(), Map.of(), true);
        }
    }

    /** Reads release-keys.json; a file that isn't in its form throws. */
    static ReleaseKeys parse(String json) {
        Map<String, Object> file = Json.object(Json.parse(json));
        List<PublicKey> keys = new ArrayList<>();
        for (Object k : Json.array(file.get("keys"))) keys.add(key(Json.string(k)));
        Map<String, String> unsigned = new HashMap<>();
        for (Map.Entry<String, Object> e : Json.object(file.get("unsigned")).entrySet()) {
            String sum = Json.string(e.getValue());
            if (sum == null || !sum.matches("[0-9a-fA-F]{64}")) throw new IllegalArgumentException("unsigned." + e.getKey());
            unsigned.put(e.getKey(), sum.toLowerCase(Locale.ROOT));
        }
        return new ReleaseKeys(List.copyOf(keys), Map.copyOf(unsigned), false);
    }

    private static PublicKey key(String base64) {
        try {
            byte[] raw = Base64.getDecoder().decode(base64);
            if (raw.length != 32) throw new IllegalArgumentException("a key is " + raw.length + " bytes, not 32");
            byte[] encoded = new byte[KEY_HEAD.length + raw.length];
            System.arraycopy(KEY_HEAD, 0, encoded, 0, KEY_HEAD.length);
            System.arraycopy(raw, 0, encoded, KEY_HEAD.length, raw.length);
            return KeyFactory.getInstance("Ed25519").generatePublic(new X509EncodedKeySpec(encoded));
        } catch (GeneralSecurityException e) {
            throw new IllegalArgumentException(e);
        }
    }

    /** Whether the pack isn't signed yet: releases are checked against their SHA256SUMS alone. */
    boolean open() {
        return keys.isEmpty() && !unreadable;
    }

    /** Whether this is one of the releases from before signing, with the SHA256SUMS it was published with. */
    boolean listed(String version, String sums) {
        String want = unsigned.get(version);
        if (want == null) return false;
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(sums.getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(HexFormat.of().parseHex(want), hash);
        } catch (GeneralSecurityException e) {
            return false;
        }
    }

    /** Whether one of the keys signed this SHA256SUMS; signature: the text of SHA256SUMS.sig. */
    boolean signed(String sums, String signature) {
        byte[] sig;
        try {
            sig = Base64.getDecoder().decode(signature.strip());
        } catch (IllegalArgumentException e) {
            return false;
        }
        byte[] text = sums.getBytes(StandardCharsets.UTF_8);
        for (PublicKey key : keys) {
            try {
                Signature s = Signature.getInstance("Ed25519");
                s.initVerify(key);
                s.update(text);
                if (s.verify(sig)) return true;
            } catch (GeneralSecurityException e) {
                // not by this key
            }
        }
        return false;
    }
}
