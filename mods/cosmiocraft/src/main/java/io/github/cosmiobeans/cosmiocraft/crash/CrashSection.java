package io.github.cosmiobeans.cosmiocraft.crash;

import io.github.cosmiobeans.cosmiocraft.pack.InstallerRecord;
import io.github.cosmiobeans.cosmiocraft.pack.PackIdentity;
import io.github.cosmiobeans.cosmiocraft.pack.PackRelease;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Supplier;

/**
 * The "CosmioCraft" lines of a crash report's system details: the pack version the app recorded, mod files that differ
 * from its record by name and size, the extras, whether shaders were on, and where the game was.
 */
public final class CrashSection {
    /** Mod files listed by name at most; the rest are counted. */
    private static final int LISTED = 12;

    private CrashSection() {
    }

    /**
     * @param gameFolder  the game folder
     * @param modsFolder  the mods folder
     * @param loadedFiles the jar files the game loaded, by file name
     * @param identity    this game's pack identity
     * @param shaders     whether a shader pack is on: true, false or null for unknown
     * @param phase       the breadcrumb's phase and place, such as "in world: CosmioCraft"
     */
    public static String text(Path gameFolder, Path modsFolder, Map<String, Path> loadedFiles, PackIdentity identity,
            Supplier<Boolean> shaders, String phase) {
        List<String> lines = new ArrayList<>();
        Optional<InstallerRecord> record = InstallerRecord.read(gameFolder);
        lines.add("pack " + record.flatMap(InstallerRecord::version).orElse("unknown") + " (the app's record), "
                + identity.version().orElse("unknown") + " (" + identity.versionSource() + "); fingerprint " + identity.fingerprint());
        Set<String> loaded = new TreeSet<>();
        for (Map.Entry<String, Path> file : loadedFiles.entrySet()) {
            Path parent = file.getValue().getParent();
            if (parent != null && parent.toAbsolutePath().normalize().equals(modsFolder.toAbsolutePath().normalize())) {
                loaded.add(file.getKey());
            }
        }
        if (record.isPresent() && !record.get().installed().isEmpty()) {
            Set<String> installed = new TreeSet<>(record.get().installed());
            Set<String> notLoaded = new TreeSet<>(installed);
            notLoaded.removeAll(loaded);
            Set<String> notInRecord = new TreeSet<>(loaded);
            notInRecord.removeAll(installed);
            lines.add("in the app's record but not loaded: " + list(notLoaded));
            lines.add("loaded but not in the app's record: " + list(notInRecord));
            Map<String, Long> pinned = PackRelease.read(gameFolder.resolve(PackRelease.FOLDER))
                    .map(PackRelease::fileSizes).orElse(Map.of());
            List<String> sizes = new ArrayList<>();
            for (String name : installed) {
                Long size = pinned.get(name);
                Path path = loadedFiles.get(name);
                if (size != null && path != null) {
                    try {
                        long actual = Files.size(path);
                        if (actual != size) {
                            sizes.add(name + " (" + actual + " bytes, the pack pins " + size + ")");
                        }
                    } catch (IOException e) {
                        sizes.add(name + " (can't be read)");
                    }
                }
            }
            lines.add(pinned.isEmpty() ? "sizes: not checked, the app keeps no copy of mods.json"
                    : "size differs from the pack: " + list(sizes));
            lines.add("extras: " + (record.get().extras().isEmpty() ? "none" : String.join(", ", record.get().extras())));
        } else {
            lines.add("no record from the CosmioCraft app; " + loaded.size() + " mod files loaded from the mods folder");
        }
        if (!identity.differences().isEmpty()) {
            lines.add("mods both sides need that differ from the release data: " + list(identity.differences()));
        }
        Boolean shadersOn = shaders.get();
        lines.add("shaders: " + (shadersOn == null ? "unknown (Iris not loaded)" : shadersOn ? "on" : "off"));
        lines.add("phase: " + phase);
        return String.join("\n\t\t", lines);
    }

    private static String list(java.util.Collection<String> names) {
        if (names.isEmpty()) {
            return "none";
        }
        List<String> all = new ArrayList<>(names);
        if (all.size() <= LISTED) {
            return String.join(", ", all);
        }
        return String.join(", ", all.subList(0, LISTED)) + " and " + (all.size() - LISTED) + " more";
    }
}
