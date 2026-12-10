package io.github.cosmiobeans.cosmiocraft;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A CosmioCraft pack version such as {@code 1.2.1}, as the pack's release files write it. */
public record PackVersion(int major, int minor, int patch) implements Comparable<PackVersion> {
    private static final Pattern FORMAT = Pattern.compile("(\\d{1,6})\\.(\\d{1,6})\\.(\\d{1,6})");

    public PackVersion {
        if (major < 0 || minor < 0 || patch < 0) {
            throw new IllegalArgumentException("Version numbers cannot be negative");
        }
    }

    /** Reads {@code major.minor.patch}; anything else, including a leading {@code v}, gives an empty result. */
    public static Optional<PackVersion> parse(String text) {
        if (text == null) {
            return Optional.empty();
        }
        Matcher matcher = FORMAT.matcher(text.trim());
        if (!matcher.matches()) {
            return Optional.empty();
        }
        return Optional.of(new PackVersion(Integer.parseInt(matcher.group(1)), Integer.parseInt(matcher.group(2)),
                Integer.parseInt(matcher.group(3))));
    }

    @Override
    public int compareTo(PackVersion other) {
        int result = Integer.compare(major, other.major);
        if (result == 0) {
            result = Integer.compare(minor, other.minor);
        }
        return result == 0 ? Integer.compare(patch, other.patch) : result;
    }

    public boolean isNewerThan(PackVersion other) {
        return compareTo(other) > 0;
    }

    @Override
    public String toString() {
        return major + "." + minor + "." + patch;
    }
}
