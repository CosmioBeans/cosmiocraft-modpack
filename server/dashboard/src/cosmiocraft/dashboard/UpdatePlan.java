package cosmiocraft.dashboard;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Compares the server with the release this updater came with, and says what an apply would change. */
final class UpdatePlan extends UpdatePart {
    UpdatePlan(Update run) {
        super(run);
    }

    /** What an apply changes; see {@link #plan}. */
    static final class Plan {
        final List<UpdateRelease.Mod> get = new ArrayList<>();
        final List<String> remove = new ArrayList<>();
        final List<String> theirs = new ArrayList<>();
        int keep;
        long bytes;
        final List<UpdateRelease.PackFile> getPacks = new ArrayList<>();
        final List<String> removePacks = new ArrayList<>();
        int packKeep;
        long packBytes;
        final List<String> mirrors = new ArrayList<>();
        final List<UpdateRelease.Setting> settings = new ArrayList<>();
        /** state lines for every setting of this release: setting=id TAB value, in ConfigEdit's form */
        final List<String> settingState = new ArrayList<>();
        boolean neoforge;
        List<String> modNames = List.of();
        List<String> packPaths = List.of();

        boolean nothing() {
            return get.isEmpty() && remove.isEmpty() && getPacks.isEmpty() && removePacks.isEmpty() && mirrors.isEmpty()
                && settings.isEmpty() && !neoforge;
        }
    }

    /** Compares the server with the release. Notes what it keeps of the owner's own; changes nothing. */
    Plan plan(UpdateState state) throws IOException {
        Plan p = new Plan();
        Path modsDir = server.resolve("mods");
        List<UpdateRelease.Mod> mods = release.mods();
        p.modNames = mods.stream().map(UpdateRelease.Mod::file).toList();
        for (UpdateRelease.Mod m : mods) {
            Path live = modsDir.resolve(m.file());
            if (Files.isRegularFile(live) && m.sha512().equals(hash(live, "SHA-512"))) {
                p.keep++;
            } else {
                p.get.add(m);
                p.bytes += m.size();
                if (Files.exists(live)) p.remove.add(m.file());   // same name, different file
            }
        }
        Set<String> wanted = new HashSet<>(p.modNames);
        Set<String> old = new HashSet<>(state.mods());
        if (Files.isDirectory(modsDir)) {
            List<String> present = new ArrayList<>();
            try (DirectoryStream<Path> s = Files.newDirectoryStream(modsDir, "*.jar")) {
                for (Path f : s) {
                    if (Files.isRegularFile(f)) present.add(f.getFileName().toString());
                }
            }
            present.sort(null);
            for (String f : present) {
                if (wanted.contains(f)) continue;
                if (old.contains(f)) p.remove.add(f);
                else p.theirs.add(f);
            }
        }

        // The pack's files in other folders (gun packs, which Timeless and Classics Zero reads from tacz/). Only a file
        // the pack put there itself (a packfile= line in cosmiocraft/state) is ever taken out; the files TaCZ writes
        // there and the server owner's own gun packs stay.
        List<UpdateRelease.PackFile> packs = release.packs();
        p.packPaths = packs.stream().map(UpdateRelease.PackFile::path).toList();
        for (UpdateRelease.PackFile f : packs) {
            Path live = server.resolve(f.folder()).resolve(f.file());
            if (Files.isRegularFile(live) && f.sha512().equals(hash(live, "SHA-512"))) {
                p.packKeep++;
            } else {
                p.getPacks.add(f);
                p.packBytes += f.size();
                if (Files.exists(live)) p.removePacks.add(f.path());
            }
        }
        for (String path : state.packFiles()) {
            if (!UpdateRelease.plainPackPath(path) || p.packPaths.contains(path)) continue;
            if (Files.isRegularFile(server.resolve(path))) p.removePacks.add(path);
        }

        // Folders the pack owns outright (the quest book): replaced as a whole when this release's copy differs from
        // the one the server last got, or the folder is missing. The live copy isn't compared: FTB Quests saves the
        // book back in its own layout.
        for (String path : release.mirrors()) {
            Path last = tool.resolve("release").resolve("pack").resolve("server-files").resolve(path);
            if (Files.exists(server.resolve(path)) && Files.exists(last)
                && UpdateBackup.sameTree(release.dir.resolve("pack").resolve("server-files").resolve(path), last)) {
                continue;
            }
            p.mirrors.add(path);
        }

        // Settings the pack sets in mods' config files. A value the server's owner changed is kept: only a value that
        // is missing, or still what the pack last set (remembered in cosmiocraft/state), is changed.
        Map<String, String> files = new LinkedHashMap<>();
        for (UpdateRelease.Setting s : release.settings()) {
            p.settingState.add("setting=" + s.id() + "\t" + s.value());
            String text = files.computeIfAbsent(s.file(), f -> {
                try {
                    return ConfigEdit.read(server.resolve(ConfigEdit.shown(f)));
                } catch (IOException e) {
                    return null;
                }
            });
            String now;
            try {
                now = switch (s.kind()) {
                    case "toml" -> ConfigEdit.tomlGet(text, s.section(), s.key());
                    case "json" -> ConfigEdit.jsonGet(text, s.path());
                    default -> ConfigEdit.lineGet(text, s.key());
                };
            } catch (ConfigEdit.JsonException e) {
                warn("Left " + ConfigEdit.shown(s.file()) + " as it is: " + e.getMessage() + ", so "
                    + ConfigEdit.shown(s.name()) + " can't be set.");
                continue;
            }
            if (now != null) {
                if (same(s.kind(), now, s.value())) continue;
                String last = state.settings().get(s.id());
                if (last != null && !last.isEmpty() && !same(s.kind(), now, last)) {
                    note("Kept the server's own setting: " + ConfigEdit.shown(s.name()) + " = " + ConfigEdit.shown(now) + " in "
                        + ConfigEdit.shown(s.file()));
                    continue;
                }
            }
            p.settings.add(s);
        }

        // NeoForge: installed when its start files are missing, or when the server last got another version (going
        // back to an older release leaves the newer one's files in place, and run.sh would still start that one).
        p.neoforge = !Files.isRegularFile(neoforgeArgs())
            || (state.neoforge() != null && !state.neoforge().isEmpty() && !state.neoforge().equals(release.neoforge));
        return p;
    }

    /** TOML values compare exactly, JSON values as JSON, and plain values ignoring case (as the mods read them). */
    private static boolean same(String kind, String a, String b) {
        return switch (kind) {
            case "toml" -> a.equals(b);
            case "json" -> ConfigEdit.sameJson(a, b);
            default -> a.equalsIgnoreCase(b);
        };
    }

    static String hash(Path file, String algorithm) throws IOException {
        MessageDigest md;
        try {
            md = MessageDigest.getInstance(algorithm);
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
        try (InputStream i = new DigestInputStream(Files.newInputStream(file), md)) {
            i.transferTo(OutputStream.nullOutputStream());
        }
        return HexFormat.of().formatHex(md.digest());
    }
}
