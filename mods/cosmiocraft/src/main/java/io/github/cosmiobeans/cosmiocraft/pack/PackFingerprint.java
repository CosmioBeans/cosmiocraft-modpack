package io.github.cosmiobeans.cosmiocraft.pack;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collection;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.Locale;

/**
 * The version string of the {@code cosmiocraft:pack} channel: a short hash of the mods both sides need. NeoForge
 * refuses a join when the two sides' strings differ, so a release that changes only quests or client-only mods keeps
 * the same string and locks nobody out.
 * <ul>
 * <li>{@code r1-} and 16 hex digits: from the pack's release data, over every "both" mod's slug and SHA-512, sorted by
 * slug. This is the normal case on the server and in a game the CosmioCraft app installed.</li>
 * <li>{@code c1-} and 16 hex digits: without release data, over the Minecraft, NeoForge and CosmioCraft versions, the
 * only mods both sides are sure to share. NeoForge's own channel and registry checks cover the rest.</li>
 * </ul>
 * When the two sides' strings come from different sources, the server accepts the join without comparing them (see
 * {@code NetworkComponentNegotiatorMixin}): one side lacks the release data, so a difference would say nothing.
 */
public final class PackFingerprint {
    public static final String RELEASE_PREFIX = "r1-";
    public static final String CORE_PREFIX = "c1-";
    /** The SHA-512 placeholder for a "both" mod whose file the game did not load. */
    public static final String MISSING = "missing";
    private static final int HEX_DIGITS = 16;

    private PackFingerprint() {
    }

    /** Where a fingerprint came from. */
    public enum Kind {
        RELEASE, CORE, OTHER
    }

    /** One mod in a release fingerprint: its slug in mods.json, and the SHA-512 of its file (or {@link #MISSING}). */
    public record Entry(String slug, String sha512) {
    }

    /** The fingerprint of a release's "both" mods. The order of {@code entries} does not matter. */
    public static String ofRelease(Collection<Entry> entries) {
        StringBuilder text = new StringBuilder();
        entries.stream()
                .sorted(Comparator.comparing(Entry::slug).thenComparing(Entry::sha512))
                .forEach(e -> text.append(e.slug()).append(' ').append(e.sha512().toLowerCase(Locale.ROOT)).append('\n'));
        return RELEASE_PREFIX + hash(text.toString());
    }

    /** The fallback fingerprint, from the versions every CosmioCraft game and server share. */
    public static String ofCore(String minecraft, String neoForge, String cosmioCraft) {
        return CORE_PREFIX + hash("minecraft " + minecraft + "\nneoforge " + neoForge + "\ncosmiocraft " + cosmioCraft + "\n");
    }

    public static Kind kind(String version) {
        if (version == null) {
            return Kind.OTHER;
        }
        if (version.startsWith(RELEASE_PREFIX) && version.length() == RELEASE_PREFIX.length() + HEX_DIGITS) {
            return Kind.RELEASE;
        }
        if (version.startsWith(CORE_PREFIX) && version.length() == CORE_PREFIX.length() + HEX_DIGITS) {
            return Kind.CORE;
        }
        return Kind.OTHER;
    }

    /**
     * Whether two sides' fingerprints come from different known sources, so comparing them says nothing. A string of
     * an unknown format (a later version of this mod) is never accepted this way: NeoForge compares it as it is.
     */
    public static boolean fromDifferentSources(String a, String b) {
        Kind ka = kind(a);
        Kind kb = kind(b);
        return ka != Kind.OTHER && kb != Kind.OTHER && ka != kb;
    }

    static String hash(String text) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest).substring(0, HEX_DIGITS);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Java has no SHA-256", e);
        }
    }
}
